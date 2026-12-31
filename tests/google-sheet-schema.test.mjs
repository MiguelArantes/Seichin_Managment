import test from "node:test";
import assert from "node:assert/strict";
import {validateSheetHeaders} from "../src/integrations/google/schema-validation.js";
import {BASE_HEADERS,SHEET_HEADERS} from "../src/integrations/google/schema.js";

test("new workbook schema has unique business columns and technical columns last",()=>{
 assert.equal(Object.keys(BASE_HEADERS).length,Object.keys(SHEET_HEADERS).length);
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  assert.deepEqual(headers.slice(0,-2),BASE_HEADERS[name],name+" business column order");
  assert.deepEqual(headers.slice(-2),["apagado","sync_atualizado_em"],name+" technical columns");
  assert.equal(new Set(headers).size,headers.length,name+" duplicate columns");
 }
});

test("empty new sheet is recognized and can be initialized",()=>{
 assert.deepEqual(validateSheetHeaders("Alunos",[],SHEET_HEADERS.Alunos),{valid:false,empty:true});
});

test("exact current headers are accepted",()=>{
 for(const [name,headers] of Object.entries(SHEET_HEADERS))
  assert.deepEqual(validateSheetHeaders(name,[...headers],headers),{valid:true,empty:false});
});

test("missing, reordered, extra or legacy headers fail without migration guesses",()=>{
 const expected=SHEET_HEADERS.Alunos;
 for(const actual of [
  expected.slice(0,-1),
  [...expected.slice(1),expected[0]],
  [...expected,"campo_antigo"],
  ["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","apagado","sync_atualizado_em"]
 ]){
  assert.throws(()=>validateSheetHeaders("Alunos",actual,expected),/não corresponde à estrutura esperada/);
 }
});

test("schema includes every persisted record table destination",()=>{
 const expected={students:"Alunos",studentEnrollments:"InscricoesAlunos",attendance:"Presencas",events:"Eventos",registrations:"Inscricoes",graduations:"Graduacoes",debts:"Dividas",payments:"Pagamentos",schedules:"Horarios",settings:"Configuracoes",meta:"Metadados"};
 for(const [table,sheet] of Object.entries(expected))assert.ok(SHEET_HEADERS[sheet],table+" destination missing");
});
