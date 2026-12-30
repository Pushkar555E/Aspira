import { table } from "./imports";
// Read only worksheet 1 and shared strings from small, text-cell OOXML workbooks.
export async function workbook(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer()),
    view = new DataView(bytes.buffer);
  const u16 = (i: number) => view.getUint16(i, true),
    u32 = (i: number) => view.getUint32(i, true);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const reject = (): never => {
    throw Error(
      "Use a single text-only worksheet without formulas, or save as CSV.",
    );
  };
  const end = bytes.length - 22;
  if (end < 0 || u32(end) !== 0x06054b50 || u16(end + 10) > 256)
    return reject();
  let p = u32(end + 16),
    budget = 3000000;
  const docs = new Map<string, Document>();
  for (let n = 0; n < u16(end + 10); n++) {
    if (u32(p) !== 0x02014b50) return reject();
    const len = u16(p + 28),
      name = decoder.decode(bytes.slice(p + 46, p + 46 + len)),
      local = u32(p + 42),
      size = u32(p + 20),
      method = u16(p + 10);
    p += 46 + len + u16(p + 30) + u16(p + 32);
    if (
      /^xl\/worksheets\/[^/]+\.xml$/.test(name) &&
      name !== "xl/worksheets/sheet1.xml"
    )
      return reject();
    if (!["xl/worksheets/sheet1.xml", "xl/sharedStrings.xml"].includes(name))
      continue;
    if (docs.has(name) || u32(local) !== 0x04034b50 || ![0, 8].includes(method))
      return reject();
    const offset = local + 30 + u16(local + 26) + u16(local + 28);
    if (offset + size > bytes.length) return reject();
    const stream = file.slice(offset, offset + size).stream();
    const reader = (
      method === 8
        ? stream.pipeThrough(new DecompressionStream("deflate-raw"))
        : stream
    ).getReader();
    let xml = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      budget -= value.length;
      if (budget < 0) {
        await reader.cancel();
        return reject();
      }
      xml += decoder.decode(value, { stream: true });
    }
    xml += decoder.decode();
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) return reject();
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror, f")) return reject();
    docs.set(name, doc);
  }
  const sheet = docs.get("xl/worksheets/sheet1.xml");
  if (!sheet) return reject();
  const strings = Array.from(
    docs.get("xl/sharedStrings.xml")?.querySelectorAll("si") ?? [],
    (x) => x.textContent ?? "",
  );
  const rows = sheet.querySelectorAll("row");
  if (rows.length > 1001) return reject();
  const grid = Array.from(rows, (row) => {
    const cells: string[] = [];
    for (const c of Array.from(row.querySelectorAll("c"))) {
      const ref = c.getAttribute("r") ?? "",
        type = c.getAttribute("t"),
        v = c.querySelector("v")?.textContent ?? "";
      if (!/^[A-Z]\d+$/.test(ref)) return reject();
      const value =
        type === "s"
          ? strings[Number(v)]
          : type === "inlineStr"
            ? c.querySelector("is")?.textContent
            : v;
      if (
        value == null ||
        value.length > 1024 ||
        (value && type !== "s" && type !== "inlineStr" && type !== "str")
      )
        return reject();
      cells[ref.charCodeAt(0) - 65] = value;
    }
    return cells;
  });
  return table(grid);
}
