function money(amount) {
  return `$${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function evaluateQuoteFollowUps(quotes, referenceNow = new Date(), thresholdHours = 48) {
  const refMs = referenceNow instanceof Date ? referenceNow.getTime() : new Date(referenceNow).getTime();
  const queue = [];
  const evaluated = [];

  for (const quote of quotes) {
    const sentMs = Date.parse(quote.sentAt);
    const ageHours = Number.isFinite(sentMs) ? Number(((refMs - sentMs) / (1000 * 60 * 60)).toFixed(1)) : 0;

    let action = "WAITING";
    let reason = `Sent ${ageHours}h ago (under ${thresholdHours}h threshold)`;

    if (quote.status === "won") {
      action = "CLOSED_WON";
      reason = "Quote already won; no follow-up needed";
    } else if (quote.status !== "open") {
      action = "CLOSED";
      reason = `Quote status is ${quote.status}`;
    } else if (quote.buyerReplied) {
      action = "STOPPED_REPLIED";
      reason = "Buyer replied; follow-up stopped automatically";
    } else if (ageHours >= thresholdHours) {
      action = "FOLLOW_UP_DUE";
      reason = `Open for ${ageHours}h with no reply (over ${thresholdHours}h threshold)`;

      queue.push({
        quoteId: quote.quoteId,
        rfqNumber: quote.rfqNumber,
        to: quote.buyerEmail,
        buyerCompany: quote.buyerCompany,
        buyerName: quote.buyerName,
        ageHours,
        estimatedValue: quote.estimatedValue,
        subject: `Quick check on Quote ${quote.quoteId} (${quote.rfqNumber})`,
        body: [
          `Hi ${quote.buyerName},`,
          "",
          `Checking in quickly on Quote ${quote.quoteId} for ${quote.summary} that we sent over on ${quote.sentAt.slice(0, 10)}.`,
          "",
          `Do you need any changes to quantities, lead time, or material specs before moving forward? Happy to adjust anything today.`,
          "",
          `Thank you,`,
          `Estimating Desk`,
        ].join("\n"),
      });
    }

    evaluated.push({ ...quote, ageHours, action, reason });
  }

  return { evaluated, queue };
}

export function buildWeeklySummary(rfqs, evaluatedQuotes, followUpQueue, generatedAt = new Date().toISOString()) {
  const openQuotes = evaluatedQuotes.filter((q) => q.status === "open");
  const wonQuotes = evaluatedQuotes.filter((q) => q.status === "won");
  const openValue = openQuotes.reduce((sum, q) => sum + Number(q.estimatedValue || 0), 0);
  const wonValue = wonQuotes.reduce((sum, q) => sum + Number(q.estimatedValue || 0), 0);
  const winRate = evaluatedQuotes.length ? Math.round((wonQuotes.length / evaluatedQuotes.length) * 100) : 0;

  const totalLineItems = rfqs.reduce((sum, r) => sum + r.lineItems.length, 0);
  const missingSpecs = rfqs.reduce((sum, r) => sum + r.missingSpecCount, 0);

  return [
    `# Weekly RFQ and Quote Follow-Up Summary`,
    "",
    `Generated: ${generatedAt}`,
    "",
    `## Intake Snapshot`,
    `- **Incoming RFQs parsed:** ${rfqs.length}`,
    `- **Ready-to-price line items extracted:** ${totalLineItems}`,
    `- **Lines flagged for missing info:** ${missingSpecs}`,
    "",
    `## Quote Pipeline Snapshot`,
    `- **Open quotes:** ${openQuotes.length} | **${money(openValue)}**`,
    `- **Won quotes:** ${wonQuotes.length} | **${money(wonValue)}**`,
    `- **Win rate (closed + open sample):** ${winRate}%`,
    `- **Quotes queued for 48-hour follow-up:** ${followUpQueue.length}`,
    "",
    `## Quote-by-Quote Status`,
    ...evaluatedQuotes.map(
      (q) =>
        `- \`${q.quoteId}\` (${q.buyerCompany}, ${money(q.estimatedValue)}): **${q.action}** - ${q.reason}`
    ),
    "",
    `## Notes`,
    `- Draft follow-ups are saved in \`output/followup-queue.json\`. Nothing is sent automatically without approval.`,
    "",
  ].join("\n");
}
