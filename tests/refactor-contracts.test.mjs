import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = async path => readFile(new URL(path, import.meta.url), "utf8");

test("extracted management handlers receive backup actions explicitly", async () => {
  const [shell, handlers] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/views/bind-management-handlers.js")
  ]);
  assert.match(shell, /alignSpreadsheetAccess,exportBackup,importBackup\}\);/);
  assert.match(handlers, /alignSpreadsheetAccess,exportBackup,importBackup\}=api/);
});

test("extracted student and schedule handlers receive their navigation dependencies", async () => {
  const [shell, students, schedules] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/views/bind-student-handlers.js"),
    source("../src/app/views/bind-schedules.js")
  ]);
  assert.match(shell, /bindStudentHandlers\(root,\{[^}]*setCurrent:value=>\{current=value;\}/);
  assert.match(students, /bindStudentHandlers\(root,\{[^}]*setCurrent\}/);
  assert.doesNotMatch(students, /\bcurrent\s*=/);
  assert.match(shell, /bindScheduleHandlers\(root,\{render\}\)/);
  assert.match(schedules, /bindScheduleHandlers\(root,\{render\}\)/);
});

test("finance debt filters use canonical status values", async () => {
  const [view, filters] = await Promise.all([
    source("../src/app/views/finance.js"),
    source("../src/app/views/bind-finance.js")
  ]);
  assert.match(view, /data-status="\x27\+esc\(d\.status\)\+\x27"/);
  assert.match(filters, /\["open","partial"\]\.includes\(row\.dataset\.status\)/);
});

test("finance form and domain share the same debt-period validator", async () => {
  const [domain, handlers, rules] = await Promise.all([
    source("../src/domain/dojo.js"),
    source("../src/app/views/bind-finance-handlers.js"),
    source("../src/domain/financial-rules.js")
  ]);
  assert.match(domain, /isValidDebtPeriod\(kind,period\)/);
  assert.match(handlers, /isValidDebtPeriod\(data\.kind,data\.period\)/);
  assert.match(rules, /export function isValidDebtPeriod\(/);
});
