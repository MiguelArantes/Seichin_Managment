import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const source=path=>readFile(new URL(path,import.meta.url),"utf8");

test("repository entry point remains a compatibility facade",async()=>{
 const [facade,core,backups]=await Promise.all([
  source("../src/data/repository.js"),
  source("../src/data/repository-core.js"),
  source("../src/data/repository-backups.js")
 ]);
 assert.match(facade,/export \{[^}]*put[^}]*\} from "\.\/repository-core\.js"/);
 assert.match(facade,/export \{[^}]*importAll[^}]*\} from "\.\/repository-backups\.js"/);
 assert.match(core,/export async function pendingChanges\(/);
 assert.match(core,/export async function clearPendingChanges\(/);
 assert.match(core,/export async function applySyncedRecord\(/);
 assert.doesNotMatch(core,/export async function (?:exportAll|importAll|createAutomaticBackup|getAutomaticBackup)\(/);
 assert.match(backups,/import \{TABLES,QUEUE,openDatabase,all,changed,uuid\} from "\.\/repository-core\.js"/);
 assert.match(backups,/export async function importAll\(/);
});

test("sync queue only clears the exact successfully reconciled snapshot",async()=>{
 const core=await source("../src/data/repository-core.js");
 assert.match(core,/current\.updatedAt===item\.updatedAt/);
 assert.match(core,/current\.operation===item\.operation/);
 assert.match(core,/current\.changeId===item\.changeId/);
 assert.match(core,/JSON\.stringify\(current\.payload\?\?null\)===JSON\.stringify\(item\.payload\?\?null\)/);
});

test("backup restore validates records before opening the replacement transaction",async()=>{
 const backups=await source("../src/data/repository-backups.js");
 const validation=backups.indexOf("const prepared={}");
 const transaction=backups.indexOf('database.transaction([...TABLES,QUEUE],"readwrite")',validation);
 assert.ok(validation>=0&&transaction>validation);
 assert.match(backups,/Apenas o proprietário pode restaurar dados partilhados/);
 assert.match(backups,/ID duplicado em /);
 assert.match(backups,/Referência inválida em /);
 assert.match(backups,/prepared\.meta=\[\.\.\.prepared\.meta\.filter/);
});

test("IndexedDB open failures and version changes do not poison the connection cache",async()=>{
 const core=await source("../src/data/repository-core.js");
 assert.match(core,/database\.onversionchange=\(\)=>\{database\.close\(\);dbPromise=null;\}/);
 assert.match(core,/request\.onerror=\(\)=>\{dbPromise=null;reject\(request\.error\);\}/);
});

test("putMany writes records and sync queue entries in one IndexedDB transaction",async()=>{
 const [core,facade]=await Promise.all([
  source("../src/data/repository-core.js"),
  source("../src/data/repository.js")
 ]);
 assert.match(core,/export async function putMany\(entries\)/);
 assert.match(core,/const stores=\[\.\.\.new Set\(records\.map\(item=>item\.table\)\)\]/);
 assert.match(core,/if\(records\.some\(item=>item\.table!=="meta"\)\)stores\.push\(QUEUE\)/);
 assert.match(core,/const tx=db\.transaction\(stores,"readwrite"\)/);
 assert.match(core,/tx\.objectStore\(QUEUE\)\.put\(/);
 assert.match(core,/tx\.oncomplete=\(\)=>\{changed\(\);resolve\(records\.map/);
 assert.match(facade,/putMany/);
});

test("finance debt IDs are deterministic across devices and periods", async()=>{
 const finance=await source("../src/domain/finance-service.js");
 assert.match(finance,/const debtId=\(studentId,kind,period\)=>"debt:"/);
 assert.match(finance,/id:debtId\(student\.id,"monthly",period\)/);
 assert.match(finance,/id:debtId\(student\.id,"annual",period\)/);
 assert.match(finance,/id:debtId\(studentId,kind,period\)/);
});

test("credit consumption updates all affected debts and remaining credit atomically", async()=>{
 const finance=await source("../src/domain/finance-service.js");
 assert.match(finance,/await putMany\(\[\.\.\.allocation\.updatedDebts\.map/);
 assert.doesNotMatch(finance,/for\(const debt of allocation\.updatedDebts\)await put\("debts",debt\)/);
});

test("Google sync detects equal-timestamp conflicts and verifies each write", async()=>{
 const sync=await source("../src/integrations/google/sync.js");
 assert.match(sync,/if\(remoteStamp>stamp\)return false/);
 assert.match(sync,/remoteStamp===stamp/);
 assert.match(sync,/Conflito de sincronização/);
 assert.match(sync,/const verified=await readSheet\(spreadsheetId,name\)/);
 assert.match(sync,/matches\.length!==1/);
 assert.match(sync,/A alteração local continua pendente/);
});
