import pdfCode from "pdfjs-dist/build/pdf.min.mjs?raw";
import workerCode from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import type { Source, Topic } from "./semester";
const asModule = (code: string) =>
  URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
let library: Promise<typeof import("pdfjs-dist")> | undefined;
async function engine() {
  const src = asModule(pdfCode);
  try {
    const pdf = (await import(
      /* @vite-ignore */ src
    )) as typeof import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = asModule(workerCode);
    return pdf;
  } finally {
    URL.revokeObjectURL(src);
  }
}
async function read(file: File) {
  if (file.size > 15_000_000)
    throw Error("Choose a PDF under 15 MB or enter topics manually.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.slice(0, 1024)).includes("%PDF-"))
    throw Error("Select a PDF or enter topics manually.");
  const hash = await crypto.subtle.digest("SHA-256", data);
  const digest = Array.from(new Uint8Array(hash), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  return { data, digest };
}
export async function extract(file: File) {
  const { data, digest } = await read(file);
  const pdf = await (library ??= engine().catch((error) => {
    library = undefined;
    throw error;
  }));
  const loading = pdf.getDocument({
    data,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
  });
  try {
    const doc = await loading.promise;
    if (doc.numPages > 100)
      throw Error("Use up to 100 pages or enter topics manually.");
    const topics: Topic[] = [];
    const blank: number[] = [];
    let truncated = false;
    for (let page = 1; page <= doc.numPages; page++) {
      const p = await doc.getPage(page);
      const content = await p.getTextContent();
      const before = topics.length;
      let line = "";
      const finish = () => {
        const title = line.replace(/\s+/g, " ").trim();
        line = "";
        if (!title) return;
        if (topics.length >= 200) {
          truncated = true;
          return;
        }
        topics.push({
          title,
          minutes: 45,
          source: { name: file.name, page, digest },
        });
      };
      for (const item of content.items) {
        if (!("str" in item)) continue;
        line += item.str;
        if (item.hasEOL) finish();
      }
      finish();
      p.cleanup();
      if (truncated) break;
      if (before === topics.length) blank.push(page);
    }
    return { topics, blank, truncated };
  } finally {
    await loading.destroy();
  }
}
export async function matchSource(file: File, source: Source) {
  const { digest } = await read(file);
  if (digest !== source.digest)
    throw Error("That file does not match the original syllabus.");
  return (
    URL.createObjectURL(new Blob([file], { type: "application/pdf" })) +
    "#page=" +
    source.page
  );
}
