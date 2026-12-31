import { linesFromScan } from "./syllabus";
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
async function openPDF(file: File) {
  const { data, digest } = await read(file);
  const pdf = await (library ??= engine().catch((error) => {
    library = undefined;
    throw error;
  }));
  const loading = pdf.getDocument({
    data,
    maxImageSize: 24000000,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
  });
  return { loading, digest };
}
export async function extract(file: File) {
  const { loading, digest } = await openPDF(file);
  try {
    const doc = await loading.promise;
    if (doc.numPages > 100)
      throw Error("Use up to 100 pages or enter topics manually.");
    const topics: Topic[] = [];
    const blank: number[] = [];
    let truncated = false;
    for (let page = 1; page <= doc.numPages; page++) {
      const p = await doc.getPage(page);
      const content = await p.getTextContent().catch(() => ({ items: [] }));
      const before = topics.length;
      let line = "";
      const finish = () => {
        const title = line.replace(/\s+/g, " ").trim();
        line = "";
        for (const part of linesFromScan(title)) {
          if (topics.length >= 200) {
            truncated = true;
            return;
          }
          topics.push({
            title: part,
            minutes: 45,
            source: { name: file.name, page, digest },
          });
        }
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
    return { topics, blank, truncated, count: doc.numPages };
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

export type ScanTopic = Topic & { confidence: number };
export async function scanPages(
  file: File,
  pages: number[],
  signal: AbortSignal,
  progress: (page: number) => void,
) {
  const { recognizer } = await import("./ocr");
  const { loading, digest } = await openPDF(file);
  let reader: ReturnType<typeof recognizer> | undefined;
  const rows: ScanTopic[] = [];
  const empty: number[] = [];
  let truncated = false;
  try {
    const doc = await loading.promise;
    signal.throwIfAborted();
    if (doc.numPages > 100 || pages.length > 5) throw Error("Limit exceeded");
    reader = recognizer(signal);
    for (const page of pages) {
      signal.throwIfAborted();
      progress(page);
      const p = await doc.getPage(page);
      const canvas = document.createElement("canvas");
      try {
        const { width, height } = p.getViewport({ scale: 1 });
        const scale = Math.min(
          3,
          3000 / Math.max(width, height),
          Math.sqrt(4000000 / (width * height)),
        );
        const viewport = p.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx || !canvas.width || !canvas.height)
          throw Error("Canvas unavailable");
        signal.throwIfAborted();
        const render = p.render({ canvas, viewport, background: "white" });
        const cancel = () => render.cancel();
        signal.addEventListener("abort", cancel, { once: true });
        try {
          await render.promise;
        } finally {
          signal.removeEventListener("abort", cancel);
        }
        const { text, confidence } = await reader.read(
          ctx.getImageData(0, 0, canvas.width, canvas.height),
        );
        const lines = linesFromScan(text);
        if (!lines.length) empty.push(page);
        for (const title of lines) {
          if (rows.length === 200) {
            truncated = true;
            break;
          }
          rows.push({
            title,
            minutes: 45,
            confidence,
            source: { name: file.name, page, digest },
          });
        }
      } finally {
        canvas.width = canvas.height = 0;
        p.cleanup();
      }
      if (truncated) break;
    }
    return { rows, empty, truncated };
  } finally {
    reader?.close();
    await loading.destroy();
  }
}
