import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BASE_HEADERS, SHEET_HEADERS } from "../src/integrations/google/schema.js";

const client = await readFile(new URL("../src/integrations/google/client.js", import.meta.url), "utf8");
const sync = await readFile(new URL("../src/integrations/google/sync.js", import.meta.url), "utf8");
assert.match(client, /import \{SHEET_HEADERS\} from "\.\/schema\.js"/);
assert.match(client, /const tabs=SHEET_HEADERS/);
assert.match(sync, /import \{SHEET_HEADERS\} from "\.\/schema\.js"/);
assert.equal(Object.keys(BASE_HEADERS).length, Object.keys(SHEET_HEADERS).length);
for (const [sheet, headers] of Object.entries(SHEET_HEADERS)) {
  assert.ok(headers.length >= 4, `Too few columns in ${sheet}`);
  assert.equal(new Set(headers).size, headers.length, `Duplicate column in ${sheet}`);
  assert.deepEqual(headers.slice(-2), ["apagado", "sync_atualizado_em"], `Sync columns must remain last in ${sheet}`);
  assert.deepEqual(headers.slice(0, -2), BASE_HEADERS[sheet], `Sheet header mismatch for ${sheet}`);
}
assert.ok(SHEET_HEADERS.InscricoesAlunos, "Enrollment history tab must be created");
assert.ok(SHEET_HEADERS.Alunos.includes("data_inscricao"), "Student enrollment date must be in generated workbook");
assert.ok(SHEET_HEADERS.Alunos.includes("numero_associado_karate"), "Karate association number must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("numero_associado_jiu_jitsu"), "Jiu-Jitsu association number must be generated");
assert.ok(SHEET_HEADERS.Pagamentos.includes("metodo"), "Payment method must be generated");
assert.ok(SHEET_HEADERS.Alunos.includes("turmas_ids"), "Habitual student schedule assignments must be generated");
assert.ok(SHEET_HEADERS.Presencas.includes("horario_id"), "Attendance schedule foreign key must be generated");
assert.deepEqual(SHEET_HEADERS.Alunos.slice(-5), ["numero_associado_karate","numero_associado_jiu_jitsu","turmas_ids","apagado","sync_atualizado_em"], "Student additions must remain append-only before technical columns");
assert.deepEqual(SHEET_HEADERS.Presencas.slice(-3), ["horario_id","apagado","sync_atualizado_em"], "Attendance schedule ID must remain before technical columns");
console.log("Canonical Sheets schema OK:", Object.keys(SHEET_HEADERS).length, "tabs.");
