import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BASE_HEADERS, SHEET_HEADERS } from "../src/integrations/google/schema.js";
import { serialize, modalityRows, MODALITIES, CLASS_TYPES } from "../src/integrations/google/record-codec.js";

const drive = await readFile(new URL("../src/integrations/google/drive.js", import.meta.url), "utf8");
const sync = await readFile(new URL("../src/integrations/google/sync.js", import.meta.url), "utf8");
const workbook = await readFile(new URL("../src/integrations/google/workbook-schema.js", import.meta.url), "utf8");
assert.match(drive, /import \{SHEET_HEADERS\} from "\.\/schema\.js"/);
assert.match(drive, /const tabs=SHEET_HEADERS/);
assert.match(drive, /Object\.entries\(tabs\).*map\(\(\[title,headers\]\)/s);
assert.match(drive, /values:batchUpdate/);
assert.match(sync, /import \{SHEET_HEADERS\} from "\.\/schema\.js"/);
assert.match(workbook, /import \{SHEET_HEADERS\} from "\.\/schema\.js"/);
assert.match(workbook, /const expectedBusiness=headers\.slice\(0,-2\)/);
assert.match(workbook, /insertDimension/);
assert.match(workbook, /const missing=expectedBusiness\.slice\(actualBusiness\.length\)/);

assert.equal(Object.keys(BASE_HEADERS).length, Object.keys(SHEET_HEADERS).length);
for (const [sheet, headers] of Object.entries(SHEET_HEADERS)) {
  assert.ok(headers.length >= 4, `Too few columns in ${sheet}`);
  assert.equal(new Set(headers).size, headers.length, `Duplicate column in ${sheet}`);
  assert.deepEqual(headers.slice(-2), ["apagado", "sync_atualizado_em"], `Sync columns must remain last in ${sheet}`);
  assert.deepEqual(headers.slice(0, -2), BASE_HEADERS[sheet], `Sheet header mismatch for ${sheet}`);
}

const examples = {
  students: { id:"s1", name:"Ana", modalities:["Karate","Jiu-Jitsu"], classIds:["c1","c2"] },
  studentEnrollments: { id:"en1", studentId:"s1", eventType:"renewal", eventDate:"2026-09-01", effectiveDate:"2026-09-01", enrollmentYear:"2026", notes:"" },
  attendance: { id:"a1", studentId:"s1", modality:"Karate", group:"9–12", date:"2026-12-31", scheduleId:"c1" },
  events: { id:"e1", name:"Estágio", type:"stage", modality:"Karate", date:"2026-12-31", location:"Porto", notes:"" },
  registrations: { id:"r1", eventId:"e1", studentId:"s1", present:true, weightKg:42 },
  graduations: { id:"g1", studentId:"s1", modality:"Jiu-Jitsu", catalogueGraduationId:"belt-1", belt:"Amarela", date:"2026-12-31", notes:"" },
  debts: { id:"d1", studentId:"s1", kind:"monthly", period:"2026-12", amount:35, paid:10, status:"partial", createdAt:"2026-12-01" },
  payments: { id:"p1", studentId:"s1", kind:"monthly", period:"2026-12", amount:10, note:"", date:"2026-12-31", method:"MB Way", invoiceIssued:true, invoiceNumber:"FT1" },
  schedules: { id:"c1", day:"Segunda-feira", time:"18:00", modality:"Karate", group:"9–12", name:"Infantis", teacher:"Sensei" },
  settings: { id:"credit:s1", credit:12 },
  meta: { id:"dojo", currentUserEmail:"sensei@example.com" }
};
const sheetFor = {
  students:"Alunos", studentEnrollments:"InscricoesAlunos", attendance:"Presencas",
  events:"Eventos", registrations:"Inscricoes", graduations:"Graduacoes",
  debts:"Dividas", payments:"Pagamentos", schedules:"Horarios",
  settings:"Configuracoes", meta:"Metadados"
};
for (const [table, record] of Object.entries(examples)) {
  const sheet = sheetFor[table];
  assert.ok(sheet, `No Google Sheets destination declared for ${table}`);
  assert.ok(SHEET_HEADERS[sheet], `Missing generated sheet for ${table}: ${sheet}`);
  const row = serialize(table, record);
  assert.equal(row.length, BASE_HEADERS[sheet].length, `${table} serializes ${row.length} values but ${sheet} declares ${BASE_HEADERS[sheet].length} business columns`);
  assert.equal(row.length + 2, SHEET_HEADERS[sheet].length, `${table} does not leave exactly the two sync columns`);
}
for (const [table, sheet] of Object.entries(sheetFor)) {
  assert.ok(SHEET_HEADERS[sheet], `Missing sheet tab ${sheet} for ${table}`);
}
assert.ok(SHEET_HEADERS.Modalidades && SHEET_HEADERS.TiposAula && SHEET_HEADERS.AlunoModalidade, "All lookup and relation tabs must be generated");
assert.equal(serialize("students", examples.students).length, 21, "Student serializer must include every current student field");
assert.equal(serialize("payments", examples.payments).length, 10, "Payment serializer must include invoice and payment fields");
assert.equal(serialize("attendance", examples.attendance).length, 6, "Attendance serializer must include the selected schedule ID");
assert.ok(SHEET_HEADERS.InscricoesAlunos.includes("data_efetiva"), "Enrollment effective date must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("data_inscricao"), "Student enrollment date must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("numero_associado_karate"), "Karate association number must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("numero_associado_jiu_jitsu"), "Jiu-Jitsu association number must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("turmas_ids"), "Habitual student schedule assignments must be generated");
assert.ok(SHEET_HEADERS.Pagamentos.includes("metodo"), "Payment method must be generated");
assert.ok(SHEET_HEADERS.Pagamentos.includes("fatura_emitida") && SHEET_HEADERS.Pagamentos.includes("numero_fatura"), "Invoice fields must be generated");
assert.ok(SHEET_HEADERS.Presencas.includes("horario_id"), "Attendance schedule foreign key must be generated");
assert.equal(MODALITIES.length > 0, true);
assert.equal(CLASS_TYPES.length > 0, true);
assert.equal(modalityRows([{id:"s1",modalities:["Karate"],updatedAt:"2026-12-31"}])[0].length, SHEET_HEADERS.AlunoModalidade.length, "Student-modality relation row must match generated columns");
assert.equal(MODALITIES.map((name)=>[name]).length > 0, true);
assert.equal(CLASS_TYPES.map((name)=>[name]).length > 0, true);
console.log("Canonical Sheets schema and serializer coverage OK:", Object.keys(SHEET_HEADERS).length, "tabs and", Object.keys(examples).length, "record tables.");
