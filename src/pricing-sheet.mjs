function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPricingCsv(rfqs) {
  const headers = [
    "RFQ Number",
    "Buyer Company",
    "Buyer Email",
    "Due Date",
    "Line",
    "Part/SKU",
    "Description",
    "Material",
    "Spec/Tolerance",
    "Finish",
    "Qty",
    "Missing Info Flags",
    "Unit Price",
    "Setup Cost",
    "Line Total",
    "Lead Time (Days)",
  ];

  const rows = [headers.join(",")];
  for (const rfq of rfqs) {
    for (const item of rfq.lineItems) {
      rows.push(
        [
          rfq.rfqNumber,
          rfq.buyerCompany,
          rfq.buyerEmail,
          rfq.dueDate,
          item.lineNo,
          item.partNumber,
          item.description,
          item.material,
          item.specOrTolerance,
          item.finish,
          item.quantities,
          item.missingFlags.join(" | "),
          "",
          "",
          "",
          "",
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  return rows.join("\r\n") + "\r\n";
}
