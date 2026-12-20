import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/**
 * Extracts text from a binary PDF buffer, grouping text items by their Y-coordinate
 * so table rows and key-value lines stay intact in reading order.
 */
export async function extractPdfLines(buffer) {
  const data = new Uint8Array(buffer instanceof Uint8Array ? buffer : Buffer.from(buffer));
  const loadingTask = getDocument({
    data,
    isEvalSupported: false,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdf = await loadingTask.promise;
  const allLines = [];

  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const rows = new Map();

      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 3) * 3;
        const x = item.transform[4];
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push({ x, str: item.str });
      }

      const sortedYs = [...rows.keys()].sort((a, b) => b - a);
      for (const y of sortedYs) {
        const items = rows.get(y).sort((a, b) => a.x - b.x);
        const line = items
          .map((it) => it.str.trim())
          .filter(Boolean)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (line) allLines.push(line);
      }
    }
  } finally {
    await pdf.destroy();
  }

  return allLines;
}

export async function extractPdfText(buffer) {
  const lines = await extractPdfLines(buffer);
  return lines.join("\n");
}
