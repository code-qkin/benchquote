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
    let reason = `Sent ${ageHours} hours ago (under ${thresholdHours}-hour window)`;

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
      reason = `Open for ${ageHours} hours with no reply (past ${thresholdHours}-hour window)`;

      queue.push({
        quoteId: quote.quoteId,
        rfqNumber: quote.rfqNumber,
        to: quote.buyerEmail,
        buyerCompany: quote.buyerCompany,
        buyerName: quote.buyerName,
        ageHours,
        estimatedValue: quote.estimatedValue,
        subject: `Quick check on Quote ${quote.quoteId}`,
        body: [
          `Hi ${quote.buyerName},`,
          "",
          `Checking in quickly on Quote ${quote.quoteId} for ${quote.summary} that we sent over on ${quote.sentAt.slice(0, 10)}.`,
          "",
          `Do you need any changes to quantities, delivery timing, or material details before moving forward? Happy to adjust anything today.`,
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

  const totalLineItems = rfqs.reduce((sum, r) => sum + (r.lineItems || []).length, 0);
  const missingSpecs = rfqs.reduce((sum, r) => sum + (r.missingSpecCount || 0), 0);

  return [
    `# Weekly Quote Request and Follow-Up Summary`,
    "",
    `Generated: ${generatedAt}`,
    "",
    `## Intake Snapshot`,
    `- **Incoming quote requests read:** ${rfqs.length}`,
    `- **Ready-to-price line items pulled:** ${totalLineItems}`,
    `- **Lines flagged for missing details:** ${missingSpecs}`,
    "",
    `## Quote Pipeline Snapshot`,
    `- **Open quotes:** ${openQuotes.length} | **${money(openValue)}**`,
    `- **Won quotes:** ${wonQuotes.length} | **${money(wonValue)}**`,
    `- **Win rate (sample set):** ${winRate}%`,
    `- **Quotes waiting on 48-hour follow-up:** ${followUpQueue.length}`,
    "",
    `## Quote-by-Quote Status`,
    ...evaluatedQuotes.map(
      (q) =>
        `- \`${q.quoteId}\` (${q.buyerCompany}, ${money(q.estimatedValue)}): **${q.action}** - ${q.reason}`
    ),
    "",
    `## Notes`,
    `- Draft follow-ups are prepared inside the follow-up queue. Nothing is sent automatically without your approval.`,
    "",
  ].join("\n");
}
