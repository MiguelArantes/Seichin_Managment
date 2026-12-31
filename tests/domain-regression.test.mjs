import test from "node:test";
import assert from "node:assert/strict";
import { ageOn, ageGroup, money, datePT } from "../src/domain/formatters.js";

test("ageOn calculates birthdays before, on and after the birthday", () => {
  assert.equal(ageOn("2026-11-19", "1983-11-20"), 42);
  assert.equal(ageOn("2026-11-20", "1983-11-20"), 43);
  assert.equal(ageOn("2026-11-21", "1983-11-20"), 43);
});

test("ageOn returns null when birth date is missing", () => {
  assert.equal(ageOn("2026-01-01", ""), null);
  assert.equal(ageOn("2026-01-01", null), null);
});

test("ageGroup preserves all current age-band boundaries", () => {
  assert.equal(ageGroup(null), "");
  assert.equal(ageGroup(3), "3–5");
  assert.equal(ageGroup(5), "3–5");
  assert.equal(ageGroup(6), "6–8");
  assert.equal(ageGroup(8), "6–8");
  assert.equal(ageGroup(9), "9–12");
  assert.equal(ageGroup(12), "9–12");
  assert.equal(ageGroup(13), "13–17");
  assert.equal(ageGroup(17), "13–17");
  assert.equal(ageGroup(18), "18+");
});

test("money formats amounts in euros using Portuguese locale", () => {
  assert.match(money(12.5), /12,50\s*€/);
  assert.match(money("0"), /0,00\s*€/);
});

test("datePT formats an ISO date and handles empty values", () => {
  assert.equal(datePT("2026-12-31"), "31/12/2026");
  assert.equal(datePT(""), "—");
});

test("activeOnDate evaluates enrollment history by effective date", async () => {
  const { activeOnDate } = await import("../src/domain/enrollment-rules.js");
  const events = [
    { studentId: "s1", eventType: "initial_enrollment", effectiveDate: "2026-01-10" },
    { studentId: "s1", eventType: "cancellation", effectiveDate: "2026-05-01" },
    { studentId: "s1", eventType: "renewal", effectiveDate: "2026-06-15" },
    { studentId: "s2", eventType: "initial_enrollment", effectiveDate: "2026-02-01" }
  ];
  assert.equal(activeOnDate(events, "s1", "2026-01-09"), false);
  assert.equal(activeOnDate(events, "s1", "2026-01-10"), true);
  assert.equal(activeOnDate(events, "s1", "2026-05-31"), false);
  assert.equal(activeOnDate(events, "s1", "2026-06-15"), true);
  assert.equal(activeOnDate(events, "s1", "2026-12-31"), true);
  assert.equal(activeOnDate(events, "s2", "2026-03-01"), true);
  assert.equal(activeOnDate(events, "missing", "2026-03-01"), false);
});
