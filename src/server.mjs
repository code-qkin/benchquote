import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_REFERENCE_NOW, DEFAULT_THRESHOLD_HOURS, runPipelineFromDir } from "./cli.mjs";
import { extractPdfText } from "./pdf-reader.mjs";
import { extractRfq } from "./extractor.mjs";
import { buildPricingCsv } from "./pricing-sheet.mjs";
import { buildWeeklySummary, evaluateQuoteFollowUps } from "./followup.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SAMPLES_DIR = join(ROOT, "samples");
const INDEX_HTML = readFileSync(join(ROOT, "public", "index.html"), "utf8");

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readJsonBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        rejectBody(new Error("Payload too large (max 15 MB)."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolveBody(text ? JSON.parse(text) : {});
      } catch (err) {
        rejectBody(err);
      }
    });
    req.on("error", rejectBody);
  });
}

export function createServer() {
  const referenceNow = process.env.REFERENCE_NOW || DEFAULT_REFERENCE_NOW;
  const thresholdHours = Number(process.env.FOLLOWUP_THRESHOLD_HOURS || DEFAULT_THRESHOLD_HOURS);

  const quotesPath = join(SAMPLES_DIR, "open-quotes.json");
  let liveQuotes = existsSync(quotesPath) ? JSON.parse(readFileSync(quotesPath, "utf8")) : [];
  let cachedRfqs = null;

  async function ensureRfqs() {
    if (!cachedRfqs) {
      const demo = await runPipelineFromDir(SAMPLES_DIR, referenceNow, thresholdHours);
      cachedRfqs = demo.rfqs;
    }
    return cachedRfqs;
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");

      if (req.method === "GET" && url.pathname === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(INDEX_HTML);
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/demo") {
        const rfqs = await ensureRfqs();
        const { evaluated, queue } = evaluateQuoteFollowUps(liveQuotes, referenceNow, thresholdHours);
        const pricingCsv = buildPricingCsv(rfqs);
        const summaryMd = buildWeeklySummary(rfqs, evaluated, queue, referenceNow);
        sendJson(res, 200, {
          mode: "sample",
          referenceNow,
          thresholdHours,
          rfqs,
          pricingCsv,
          evaluatedQuotes: evaluated,
          followUpQueue: queue,
          summaryMd,
        });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/extract") {
        const body = await readJsonBody(req);
        const extracted = [];

        if (body.rawText && String(body.rawText).trim()) {
          extracted.push(extractRfq(String(body.rawText), String(body.name || "pasted-rfq.txt"), "email"));
        } else if (Array.isArray(body.files) && body.files.length > 0) {
          for (const f of body.files) {
            const name = String(f.name || "upload.pdf");
            const buf = Buffer.from(String(f.contentBase64 || ""), "base64");
            if (name.toLowerCase().endsWith(".pdf")) {
              const text = await extractPdfText(buf);
              extracted.push(extractRfq(text, name, "pdf"));
            } else {
              extracted.push(extractRfq(buf.toString("utf8"), name, "email"));
            }
          }
        } else {
          sendJson(res, 400, { error: "Provide rawText or files[] to extract." });
          return;
        }

        const pricingCsv = buildPricingCsv(extracted);
        sendJson(res, 200, { mode: "extract", rfqs: extracted, pricingCsv });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/evaluate-quotes") {
        const body = await readJsonBody(req);
        const quotes = Array.isArray(body.quotes) ? body.quotes : [];
        const rfqs = Array.isArray(body.rfqs) ? body.rfqs : [];
        const ref = body.referenceNow || referenceNow;
        const th = Number(body.thresholdHours || thresholdHours);
        const { evaluated, queue } = evaluateQuoteFollowUps(quotes, ref, th);
        const summaryMd = buildWeeklySummary(rfqs, evaluated, queue, ref);
        sendJson(res, 200, { evaluatedQuotes: evaluated, followUpQueue: queue, summaryMd });
        return;
      }

      const toggleMatch = url.pathname.match(/^\/api\/quotes\/([^/]+)\/toggle-replied$/);
      if (req.method === "POST" && toggleMatch) {
        const quoteId = decodeURIComponent(toggleMatch[1]);
        const target = liveQuotes.find((q) => q.quoteId === quoteId);
        if (!target) {
          sendJson(res, 404, { error: `Quote not found: ${quoteId}` });
          return;
        }
        target.buyerReplied = !target.buyerReplied;
        const rfqs = await ensureRfqs();
        const { evaluated, queue } = evaluateQuoteFollowUps(liveQuotes, referenceNow, thresholdHours);
        const summaryMd = buildWeeklySummary(rfqs, evaluated, queue, referenceNow);
        sendJson(res, 200, { evaluatedQuotes: evaluated, followUpQueue: queue, summaryMd });
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 500, { error: err.message || "Internal server error" });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const port = Number(process.env.PORT || 3102);
  const server = createServer();
  server.listen(port, () => {
    console.log(`BenchQuote demo running at http://localhost:${port}`);
  });
}
