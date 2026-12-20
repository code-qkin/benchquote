import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { extractPdfText } from "./pdf-reader.mjs";
import { extractRfq } from "./extractor.mjs";
import { buildPricingCsv } from "./pricing-sheet.mjs";
import { buildWeeklySummary, evaluateQuoteFollowUps } from "./followup.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

export const DEFAULT_REFERENCE_NOW = "2026-12-20T16:00:00Z";
export const DEFAULT_THRESHOLD_HOURS = 48;

export async function runPipelineFromDir(
  inputDir,
  referenceNow = DEFAULT_REFERENCE_NOW,
  thresholdHours = DEFAULT_THRESHOLD_HOURS
) {
  const entries = readdirSync(inputDir).sort();
  const rfqs = [];

  for (const name of entries) {
    const lower = name.toLowerCase();
    const fullPath = join(inputDir, name);
    if (lower.endsWith(".pdf")) {
      const text = await extractPdfText(readFileSync(fullPath));
      rfqs.push(extractRfq(text, name, "pdf"));
    } else if (lower.endsWith(".txt") || lower.endsWith(".eml")) {
      const text = readFileSync(fullPath, "utf8");
      rfqs.push(extractRfq(text, name, "email"));
    }
  }

  const quotesPath = join(inputDir, "open-quotes.json");
  const quotes = existsSync(quotesPath) ? JSON.parse(readFileSync(quotesPath, "utf8")) : [];
  const { evaluated, queue } = evaluateQuoteFollowUps(quotes, referenceNow, thresholdHours);
  const pricingCsv = buildPricingCsv(rfqs);
  const summaryMd = buildWeeklySummary(rfqs, evaluated, queue, referenceNow);

  return { rfqs, pricingCsv, evaluatedQuotes: evaluated, followUpQueue: queue, summaryMd };
}

async function main() {
  const args = process.argv.slice(2);
  let inputDir = join(ROOT, "samples");
  let outputDir = join(ROOT, "output");

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dir" && args[i + 1]) inputDir = resolve(args[++i]);
    if (args[i] === "--out" && args[i + 1]) outputDir = resolve(args[++i]);
  }

  const referenceNow = process.env.REFERENCE_NOW || DEFAULT_REFERENCE_NOW;
  const thresholdHours = Number(process.env.FOLLOWUP_THRESHOLD_HOURS || DEFAULT_THRESHOLD_HOURS);
  const result = await runPipelineFromDir(inputDir, referenceNow, thresholdHours);

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "ready-to-price.csv"), result.pricingCsv, "utf8");
  writeFileSync(join(outputDir, "extracted-rfqs.json"), JSON.stringify(result.rfqs, null, 2) + "\n", "utf8");
  writeFileSync(join(outputDir, "followup-queue.json"), JSON.stringify(result.followUpQueue, null, 2) + "\n", "utf8");
  writeFileSync(join(outputDir, "weekly-quote-summary.md"), result.summaryMd, "utf8");

  const totalLines = result.rfqs.reduce((s, r) => s + r.lineItems.length, 0);
  const flaggedLines = result.rfqs.reduce((s, r) => s + r.missingSpecCount, 0);
  console.log(`Processed ${result.rfqs.length} RFQ(s) and extracted ${totalLines} line item(s) (${flaggedLines} flagged for missing info).`);
  console.log(`48-hour follow-ups queued: ${result.followUpQueue.length}`);
  console.log(`Outputs saved to: ${outputDir}`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
