import { DEFAULT_REFERENCE_NOW, DEFAULT_THRESHOLD_HOURS } from "../src/cli.mjs";
import { buildWeeklySummary, evaluateQuoteFollowUps } from "../src/followup.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const quotes = Array.isArray(body.quotes) ? body.quotes : [];
    const rfqs = Array.isArray(body.rfqs) ? body.rfqs : [];
    const referenceNow = body.referenceNow || process.env.REFERENCE_NOW || DEFAULT_REFERENCE_NOW;
    const thresholdHours = Number(body.thresholdHours || process.env.FOLLOWUP_THRESHOLD_HOURS || DEFAULT_THRESHOLD_HOURS);

    const { evaluated, queue } = evaluateQuoteFollowUps(quotes, referenceNow, thresholdHours);
    const summaryMd = buildWeeklySummary(rfqs, evaluated, queue, referenceNow);
    res.status(200).json({ evaluatedQuotes: evaluated, followUpQueue: queue, summaryMd });
  } catch (err) {
    res.status(500).json({ error: err.message || "Could not evaluate quotes." });
  }
}
