import core from "tesseract.js-core/tesseract-core-lstm.wasm.js?raw";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url&inline";

// Only bundled code runs here. Page pixels are sent separately as transferable data.
const bootstrap = `
let engine;
async function init(encoded) {
 const m=await TesseractCore({print:()=>{},printErr:()=>{}});
 const compressed=Uint8Array.from(atob(encoded.split(",")[1]), c=>c.charCodeAt(0));
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
 m.FS.writeFile("/eng.traineddata",new Uint8Array(await new Response(stream).arrayBuffer()));
 const api=new m.TessBaseAPI();
 if(api.Init("/","eng",1)!==0) throw Error();
 api.SetPageSegMode(m.PSM_AUTO);
 return {m,api};
}
self.onmessage=async ({data})=>{
 try{
  const {m,api}=await (engine??=init(data.model));
  const ptr=m._malloc(data.pixels.length);
  if(!ptr)throw Error();
  m.HEAPU8.set(data.pixels,ptr);
  api.SetImage(ptr,data.width,data.height,4,data.width*4);
  api.SetSourceResolution(180);
  const text=api.GetUTF8Text();
  const confidence=api.MeanTextConf();
  api.Clear();
  m._free(ptr);
  self.postMessage({text,confidence});
 }catch{self.postMessage(null)}
};
`;

export function recognizer(signal: AbortSignal) {
  signal.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([core, "\n", bootstrap], { type: "text/javascript" }),
  );
  let worker: Worker;
  try {
    worker = new Worker(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  let first = true;
  return {
    close: () => worker.terminate(),
    read(image: ImageData) {
      return new Promise<{ text: string; confidence: number }>(
        (resolve, reject) => {
          signal.throwIfAborted();
          const abort = () => {
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
            reject(Error("OCR failed"));
          };
          const timer = setTimeout(abort, 90000);
          signal.addEventListener("abort", abort, { once: true });
          worker.onerror = abort;
          worker.onmessage = ({ data }) => {
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
            if (data && typeof data.text === "string") resolve(data);
            else reject(Error("OCR failed"));
          };
          worker.postMessage(
            {
              pixels: image.data,
              width: image.width,
              height: image.height,
              model: first ? english : undefined,
            },
            [image.data.buffer],
          );
          first = false;
        },
      );
    },
  };
}
