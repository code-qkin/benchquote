# RFQ Quote Autopilot

Turns messy incoming RFQ emails and PDF part lists into a ready-to-price spreadsheet, flags missing tolerances or finishes before quoting, and prepares automatic 48-hour follow-ups on open quotes that stop the moment a buyer replies.

Built for independent wholesale distributors, CNC machine shops, and custom metal fabrication shops that lose estimating hours copying SKUs and chasing quiet quotes.

## How It Works

```text
Incoming RFQ Emails (.txt / .eml) and PDFs (.pdf)
   |
   v
src/pdf-reader.mjs      Reconstructs text lines from binary PDFs (pdfjs-dist)
   |
   v
src/extractor.mjs       Extracts buyer details, part numbers, materials, specs, finishes, qty
                        and flags missing info (for example MISSING_FINISH)
   |
   v
src/pricing-sheet.mjs   Exports estimator-ready rows to output/ready-to-price.csv
   |
   v
src/followup.mjs        Checks open quotes against 48-hour threshold:
                        - Unanswered >= 48h -> queued in output/followup-queue.json
                        - Buyer replied     -> stopped automatically
                        - Closed / won      -> excluded
                        -> Weekly rollup written to output/weekly-quote-summary.md
```

## Quickstart

```bash
npm install
npm run generate-samples
npm run process
npm test
```

To open the local interactive demo UI (supports drag-and-drop PDFs, pasting raw RFQ emails, live unit pricing, and toggling buyer replies):

```bash
npm start
# Open http://localhost:3102
```

## Sample Run Results

Running `npm run process` against the fictional samples in `samples/` produces:

- **4 RFQs parsed** (`3` binary PDFs for CNC, sheet metal, and industrial PVF + `1` raw fastener email)
- **14 ready-to-price line items** exported to `output/ready-to-price.csv`
- **1 missing-spec catch** (`NPS-8821-P` on `RFQ-2026-105` flagged with `MISSING_FINISH`)
- **4-quote follow-up evaluation**:
  - `Q-2026-801` (14h old): `WAITING`
  - `Q-2026-802` (52h old, no reply): `FOLLOW_UP_DUE` (draft queued)
  - `Q-2026-803` (96h old, buyer replied): `STOPPED_REPLIED`
  - `Q-2026-804`: `CLOSED_WON`

Draft follow-ups are saved to `output/followup-queue.json`. Nothing is emailed automatically without human approval.

## Adapting to a Real Estimating Desk

- Test with 2 or 3 redacted RFQ PDFs or pasted emails to match your buyer formats in `src/extractor.mjs`.
- Connect Gmail or Microsoft 365 inbox rules and optional SMTP sending using `.env.example`.
- Open `output/ready-to-price.csv` directly in Excel or Google Sheets with price, setup cost, and lead time columns already waiting.

## License

MIT. All buyer names, part numbers, and emails in `samples/` are fictional demo data.
