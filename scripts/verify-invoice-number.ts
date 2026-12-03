/**
 * Short checks for invoice_number column order and form parsing.
 * Run: npx tsx scripts/verify-invoice-number.ts
 */
import { normalizeMortgageColumnOrder } from "../src/lib/mortgage-column-order";
import { parseMortgageFormData } from "../src/lib/mortgage-validation";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const normalized = normalizeMortgageColumnOrder([
  "customer_name",
  "advisor",
  "lender",
  "principal_amount",
  "fee",
  "phase",
]);

assert(normalized.includes("invoice_number"), "invoice_number inserted");
const customerIdx = normalized.indexOf("customer_name");
const invoiceIdx = normalized.indexOf("invoice_number");
assert(invoiceIdx === customerIdx + 1, "invoice_number after customer_name");

const alreadyHas = normalizeMortgageColumnOrder([
  "customer_name",
  "invoice_number",
  "advisor",
]);
assert(
  alreadyHas.filter((key) => key === "invoice_number").length === 1,
  "no duplicate invoice_number",
);

const form = new FormData();
form.set("customer1LastName", "Testdossier");
form.set("phase", "prospect");
form.set("invoiceNumber", "  DBA-TEST-2026-001  ");
const parsed = parseMortgageFormData(form);
assert(
  parsed.ok && parsed.data.invoiceNumber === "DBA-TEST-2026-001",
  "invoice number is trimmed",
);

console.log("verify-invoice-number: OK");
