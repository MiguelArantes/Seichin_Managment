import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const fixture = JSON.parse(await readFile(new URL("./fixtures/seichin-dojo-demo.json", import.meta.url), "utf8"));
const data = fixture.data;
const tables = ["students","studentEnrollments","attendance","events","registrations","graduations","debts","payments","schedules","settings","meta"];
for (const table of tables) {
  assert.ok(Array.isArray(data[table]), `Missing table array: ${table}`);
  const ids = data[table].map(row => row.id);
  assert.equal(new Set(ids).size, ids.length, `Duplicate IDs in ${table}`);
  assert.ok(ids.every(Boolean), `Missing ID in ${table}`);
}
const studentIds = new Set(data.students.map(row => row.id));
const eventIds = new Set(data.events.map(row => row.id));
for (const table of ["studentEnrollments","attendance","registrations","graduations","debts","payments"]) {
  for (const row of data[table]) assert.ok(studentIds.has(row.studentId), `Orphan student reference in ${table}: ${row.id}`);
}
for (const row of data.registrations) assert.ok(eventIds.has(row.eventId), `Orphan event reference: ${row.id}`);
for (const row of data.students) {
  assert.ok(Array.isArray(row.modalities));
  assert.ok(row.modalities.every(modality => ["Karate","Jiu-Jitsu","Defesa Pessoal"].includes(modality)));
}
for (const row of data.debts) {
  assert.ok(Number.isFinite(row.amount) && row.amount >= 0);
  assert.ok(Number.isFinite(row.paid) && row.paid >= 0 && row.paid <= row.amount);
  assert.equal(row.status, row.paid === row.amount ? "paid" : row.paid > 0 ? "partial" : "open");
}
assert.equal(data.students.length, 20);
assert.equal(data.attendance.length, 120);
assert.equal(data.events.length, 5);
assert.equal(data.schedules.length, 8);
assert.ok(data.students.every(row => "karateAssociationNumber" in row && "jiuJitsuAssociationNumber" in row));
assert.ok(data.payments.every(row => ["Dinheiro","Transferência","MB Way","Outro"].includes(row.method)));
assert.ok(data.students.every(row => Array.isArray(row.classIds)), "Every demo student must carry habitual schedule IDs");
const scheduleIds = new Set(data.schedules.map(row => row.id));
assert.ok(data.students.every(row => row.classIds.every(id => scheduleIds.has(id))), "Student class assignments must reference existing schedules");
assert.ok(data.attendance.every(row => !row.scheduleId || scheduleIds.has(row.scheduleId)), "Attendance schedule IDs must reference existing schedules");
console.log("Demo fixture OK:", data.students.length, "students,", data.attendance.length, "attendance records,", data.debts.length, "debts.");
