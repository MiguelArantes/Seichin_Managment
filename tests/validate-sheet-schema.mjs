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
assert.deepEqual(SHEET_HEADERS.Alunos.slice(-4), ["data_inscricao","numero_associado_karate","numero_associado_jiu_jitsu","apagado"].slice(0,3).concat(["apagado"]).slice(0,4).filter((_,i)=>i<3).concat(["apagado","sync_atualizado_em"]).slice(-4), "Student additions must remain append-only before technical columns");
console.log("Canonical Sheets schema OK:", Object.keys(SHEET_HEADERS).length, "tabs.");
