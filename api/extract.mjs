import { extractPdfText } from "../src/pdf-reader.mjs";
import { extractRfq } from "../src/extractor.mjs";
import { buildPricingCsv } from "../src/pricing-sheet.mjs";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "15mb",
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const extracted = [];

    if (body.rawText && String(body.rawText).trim()) {
      extracted.push(extractRfq(String(body.rawText), String(body.name || "pasted-quote-request.txt"), "email"));
    } else if (Array.isArray(body.files) && body.files.length > 0) {
      for (const f of body.files) {
        const name = String(f.name || "quote-request.pdf");
        const buf = Buffer.from(String(f.contentBase64 || ""), "base64");
        if (name.toLowerCase().endsWith(".pdf")) {
          const text = await extractPdfText(buf);
          extracted.push(extractRfq(text, name, "pdf"));
        } else {
          extracted.push(extractRfq(buf.toString("utf8"), name, "email"));
        }
      }
    } else {
      res.status(400).json({ error: "Please paste a quote request email or upload a document file." });
      return;
    }

    const pricingCsv = buildPricingCsv(extracted);
    res.status(200).json({ mode: "extract", rfqs: extracted, pricingCsv });
  } catch (err) {
    res.status(500).json({ error: err.message || "Could not read quote request." });
  }
}
