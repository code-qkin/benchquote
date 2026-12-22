# BenchQuote: Quote Request Reader and Follow-Up Tracker

**Live Demo:** https://benchquote.qkin-alabi.workers.dev

BenchQuote turns messy incoming quote request emails and document files into a clean ready-to-price spreadsheet, highlights missing finish or material details before you quote, and prepares plain-English 48-hour follow-up messages that stop automatically once a buyer replies.

Built for independent wholesale distributors, machine shops, and custom metal fabrication shops.

## How to Use BenchQuote

1. Drop a customer quote request document file into the upload box, paste a raw customer email, or click **Load Sample Quote Requests**.
2. Review pulled part numbers, descriptions, materials, quantities, and any **Missing detail** alerts before pricing.
3. Type your unit prices directly into the table to calculate totals live, then click **Download Pricing Spreadsheet**.
4. Track sent quotes inside the **Open Quotes and 48-Hour Follow-Up Tracker**. Copy ready follow-up messages for quiet quotes, and click **Mark Buyer Replied** to stop reminders immediately.

Your workspace saves automatically in your browser so edits persist when you refresh the page.

## Run Locally

```bash
npm install
npm run generate-samples
npm run process
npm test
npm start
```

Open `http://localhost:3102` in your browser.

## Deploy to Vercel

This folder includes `vercel.json` and serverless endpoints inside `api/`:

- `api/demo.mjs` loads sample quote requests and open quotes
- `api/extract.mjs` reads real uploaded files or pasted email text
- `api/evaluate-quotes.mjs` updates 48-hour follow-up statuses and drafts

Deploy directly with the Vercel plugin or by running:

```bash
npx vercel --prod
```

## License

MIT. All buyer names, part numbers, and emails inside `samples/` are fictional sample records.
