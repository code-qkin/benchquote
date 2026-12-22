import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_REFERENCE_NOW, DEFAULT_THRESHOLD_HOURS, runPipelineFromDir } from "../src/cli.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SAMPLES_DIR = join(__dirname, "..", "samples");

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const referenceNow = process.env.REFERENCE_NOW || DEFAULT_REFERENCE_NOW;
    const thresholdHours = Number(process.env.FOLLOWUP_THRESHOLD_HOURS || DEFAULT_THRESHOLD_HOURS);
    const result = await runPipelineFromDir(SAMPLES_DIR, referenceNow, thresholdHours);
    res.status(200).json({ mode: "sample", referenceNow, thresholdHours, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Could not load sample quote requests." });
  }
}
