import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_REFERENCE_NOW, DEFAULT_THRESHOLD_HOURS, runPipelineFromDir } from "../src/cli.mjs";
import { createServer } from "../src/server.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SAMPLES_DIR = join(__dirname, "..", "samples");

test("extracts all 4 sample RFQs (3 PDFs + 1 messy email) and flags missing finish", async () => {
  const result = await runPipelineFromDir(SAMPLES_DIR, DEFAULT_REFERENCE_NOW, DEFAULT_THRESHOLD_HOURS);
  assert.equal(result.rfqs.length, 4);

  const byId = Object.fromEntries(result.rfqs.map((r) => [r.rfqNumber, r]));
  assert.equal(byId["RFQ-2026-104"].lineItems.length, 3);
  assert.equal(byId["RFQ-2026-105"].lineItems.length, 3);
  assert.equal(byId["RFQ-2026-106"].lineItems.length, 4);
  assert.equal(byId["RFQ-2026-107"].lineItems.length, 4);
  assert.equal(byId["RFQ-2026-107"].buyerEmail, "gnovak@midwestconveyor-demo.com");

  const flagged = byId["RFQ-2026-105"].lineItems.find((i) => i.partNumber === "NPS-8821-P");
  assert.ok(flagged);
  assert.ok(flagged.missingFlags.includes("MISSING_FINISH"));

  const csvLines = result.pricingCsv.trim().split(/\r?\n/);
  assert.equal(csvLines.length, 15, "Header + 14 extracted line items");
  assert.ok(csvLines[0].includes("Missing Info Flags"));
});

test("enforces 48-hour follow-up trigger and auto-stops when buyer replies or quote wins", async () => {
  const result = await runPipelineFromDir(SAMPLES_DIR, DEFAULT_REFERENCE_NOW, 48);
  const byQuote = Object.fromEntries(result.evaluatedQuotes.map((q) => [q.quoteId, q]));

  assert.equal(byQuote["Q-2026-801"].action, "WAITING");
  assert.equal(byQuote["Q-2026-802"].action, "FOLLOW_UP_DUE");
  assert.equal(byQuote["Q-2026-803"].action, "STOPPED_REPLIED");
  assert.equal(byQuote["Q-2026-804"].action, "CLOSED_WON");

  assert.equal(result.followUpQueue.length, 1);
  assert.equal(result.followUpQueue[0].quoteId, "Q-2026-802");

  const q = result.followUpQueue[0];
  assert.equal(/[\u2013\u2014]/.test(q.subject + q.body), false);
  assert.equal(/[\u2013\u2014]/.test(result.summaryMd), false);
});

test("HTTP demo, live PDF extract, and toggle-replied endpoints work", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes("BenchQuote"));

    const demoRes = await fetch(`${baseUrl}/api/demo`);
    assert.equal(demoRes.status, 200);
    const demo = await demoRes.json();
    assert.equal(demo.rfqs.length, 4);
    assert.equal(demo.followUpQueue.length, 1);

    const pdfBase64 = readFileSync(join(SAMPLES_DIR, "RFQ-2026-104-CNC-Machining.pdf")).toString("base64");
    const exRes = await fetch(`${baseUrl}/api/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files: [{ name: "RFQ-2026-104-CNC-Machining.pdf", contentBase64: pdfBase64 }] }),
    });
    assert.equal(exRes.status, 200);
    const extracted = await exRes.json();
    assert.equal(extracted.rfqs[0].lineItems.length, 3);

    const toggleRes = await fetch(`${baseUrl}/api/quotes/Q-2026-802/toggle-replied`, { method: "POST" });
    assert.equal(toggleRes.status, 200);
    const toggled = await toggleRes.json();
    assert.equal(toggled.followUpQueue.length, 0, "Marking buyer replied should stop the 48-hour follow-up immediately");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
