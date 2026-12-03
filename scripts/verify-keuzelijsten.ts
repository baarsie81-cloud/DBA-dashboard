/**
 * Short formatter / normalization checks (no DB).
 * Run: npx tsx scripts/verify-keuzelijsten.ts
 */
import {
  formatFeeProcessingMonth,
  parseFeeProcessingMonthInput,
  toMonthStartIso,
} from "../src/lib/fee-processing-month";
import {
  isKnownMortgageType,
  mortgageTypeSelectOptions,
} from "../src/lib/mortgage-type-options";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(toMonthStartIso("2026-09-15") === "2026-09-01", "day → month start");
assert(
  parseFeeProcessingMonthInput("2026-02-01").ok &&
    (parseFeeProcessingMonthInput("2026-02-01") as { value: string }).value ===
      "2026-02-01",
  "month select parse",
);
assert(formatFeeProcessingMonth("2026-03-15") === "maart 2026", "table format");

assert(!isKnownMortgageType("Annuïteit"), "legacy type not known");
const typeOpts = mortgageTypeSelectOptions("Annuïteit");
assert(
  typeOpts.some((o) => o.value === "Annuïteit"),
  "legacy mortgage type kept in select",
);

console.log("OK: keuzelijsten / vergoeding normalization checks passed");
