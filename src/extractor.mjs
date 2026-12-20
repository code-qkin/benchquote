function grabHeader(text, labels) {
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`^\\s*${escaped}\\s*[:#]?\\s*(.+)$`, "im");
    const match = text.match(re);
    if (match && match[1]) return match[1].trim();
  }
  return "";
}

function isMissingValue(value) {
  if (!value) return true;
  return /^(tbd|n\/a|none|unknown|pending|\?|-+)$/i.test(String(value).trim());
}

function buildMissingFlags(item) {
  const flags = [];
  if (isMissingValue(item.material)) flags.push("MISSING_MATERIAL");
  if (isMissingValue(item.specOrTolerance)) flags.push("MISSING_SPEC");
  if (isMissingValue(item.finish)) flags.push("MISSING_FINISH");
  if (isMissingValue(item.quantities)) flags.push("MISSING_QTY");
  return flags;
}

function parsePdfStyleItems(lines) {
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const head = line.match(/^ITEM\s+(\d+)\s*\|\s*PART:\s*([^|]+)\|\s*DESC:\s*(.+)$/i);
    if (!head) continue;

    const next = lines[i + 1] || "";
    const detail = next.match(/MAT:\s*([^|]*)\|\s*SPEC:\s*([^|]*)\|\s*FINISH:\s*([^|]*)\|\s*QTY:\s*(.+)$/i);

    const item = {
      lineNo: Number(head[1]),
      partNumber: head[2].trim(),
      description: head[3].trim(),
      material: detail ? detail[1].trim() : "",
      specOrTolerance: detail ? detail[2].trim() : "",
      finish: detail ? detail[3].trim() : "",
      quantities: detail ? detail[4].trim() : "",
    };
    item.missingFlags = buildMissingFlags(item);
    items.push(item);
  }
  return items;
}

function parsePipeListEmailItems(lines) {
  const items = [];
  for (const line of lines) {
    const numbered = line.match(/^(\d+)[.)]\s+(.+)$/);
    if (!numbered) continue;
    const parts = numbered[2].split("|").map((p) => p.trim());
    if (parts.length < 3) continue;

    const rawQty = parts.find((p) => /^qty\b/i.test(p)) || "";
    const quantities = rawQty.replace(/^qty\s*[:#]?\s*/i, "").trim();

    const item = {
      lineNo: Number(numbered[1]),
      partNumber: parts[0] || "",
      description: parts[1] || "",
      material: parts[2] || "",
      specOrTolerance: parts[3] || "",
      finish: parts[4] && !/^qty\b/i.test(parts[4]) ? parts[4] : "",
      quantities,
    };
    item.missingFlags = buildMissingFlags(item);
    items.push(item);
  }
  return items;
}

export function extractRfq(text, sourceFile = "rfq.txt", sourceType = "email") {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fromLine = grabHeader(text, ["From"]);
  let buyerName = grabHeader(text, ["Buyer Contact", "Contact"]);
  let buyerEmail = grabHeader(text, ["Buyer Email", "Email"]);

  if (fromLine) {
    const emailMatch = fromLine.match(/<([^>]+@[^>]+)>/) || fromLine.match(/\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/i);
    if (!buyerEmail && emailMatch) buyerEmail = emailMatch[1].trim();
    if (!buyerName) buyerName = fromLine.replace(/<[^>]+>/, "").trim();
  }

  let rfqNumber = grabHeader(text, ["RFQ Number", "RFQ No", "RFQ ID"]);
  if (!rfqNumber) {
    const rfqMatch = text.match(/\b(RFQ[-_ ]?\d{4}[-_ ]?\d{2,5})\b/i) || sourceFile.match(/(RFQ[-_ ]?\d{4}[-_ ]?\d{2,5})/i);
    rfqNumber = rfqMatch ? rfqMatch[1].toUpperCase().replace(/\s+/g, "-") : "RFQ-UNKNOWN";
  } else {
    rfqNumber = rfqNumber.toUpperCase();
  }

  const buyerCompany = grabHeader(text, ["Buyer Company", "Company"]) || "Unknown Buyer";
  const dueDate = grabHeader(text, ["Quote Due Date", "Due Date"]) || "";
  const shipTo = grabHeader(text, ["Ship To", "Shipping Destination"]) || "";

  let lineItems = parsePdfStyleItems(lines);
  if (lineItems.length === 0) {
    lineItems = parsePipeListEmailItems(lines);
  }

  const missingSpecCount = lineItems.filter((item) => item.missingFlags.length > 0).length;

  return {
    rfqNumber,
    buyerCompany,
    buyerName: buyerName || "Buyer",
    buyerEmail: buyerEmail || "",
    dueDate,
    shipTo,
    sourceFile,
    sourceType,
    lineItems,
    missingSpecCount,
  };
}
