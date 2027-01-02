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
 assert.match(sync,/if\(remoteStamp>stamp\)/);
 assert.match(sync,/A versão partilhada é mais recente e contém dados diferentes/);
 assert.match(sync,/remoteStamp===stamp/);
 assert.match(sync,/Conflito de sincronização/);
 assert.match(sync,/const verified=await readSheet\(spreadsheetId,name\)/);
 assert.match(sync,/matches\.length!==1/);
 assert.match(sync,/A alteração local continua pendente/);
});


test("payment allocation applies only the requested debt and preserves any remainder", async()=>{
 const {allocatePayment}=await import("../src/domain/financial-rules.js");
 const debts=[
  {id:"old",studentId:"s1",kind:"monthly",period:"2026-11",amount:40,paid:10,status:"partial"},
  {id:"current",studentId:"s1",kind:"monthly",period:"2026-12",amount:50,paid:0,status:"open"},
  {id:"other-student",studentId:"s2",kind:"monthly",period:"2026-12",amount:30,paid:0,status:"open"}
 ];
 const result=allocatePayment(debts,{studentId:"s1",kind:"monthly",period:"2026-12",amount:60,todayKey:"2026-12-20"});
 assert.deepEqual(result.updatedDebts.map(row=>[row.id,row.paid,row.status]),[["current",50,"paid"]]);
 assert.equal(result.remaining,10);
 assert.equal(debts[1].paid,0,"allocation must not mutate source records");
});

test("credit allocation does not consume future debts or another student's debt", async()=>{
 const {allocatePayment}=await import("../src/domain/financial-rules.js");
 const debts=[
  {id:"due",studentId:"s1",kind:"monthly",period:"2026-11",amount:20,paid:0,status:"open"},
  {id:"future",studentId:"s1",kind:"monthly",period:"2027-01",amount:30,paid:0,status:"open"},
  {id:"other",studentId:"s2",kind:"annual",period:"2026",amount:40,paid:0,status:"open"}
 ];
 const result=allocatePayment(debts,{studentId:"s1",kind:"credit",amount:35,todayKey:"2026-12-20"});
 assert.deepEqual(result.updatedDebts.map(row=>[row.id,row.paid]),[["due",20]]);
 assert.equal(result.remaining,15);
});

test("payment allocation skips settled debts and caps applied amounts", async()=>{
 const {allocatePayment}=await import("../src/domain/financial-rules.js");
 const debts=[
  {id:"settled",studentId:"s1",kind:"monthly",period:"2026-10",amount:25,paid:25,status:"paid"},
  {id:"annulled",studentId:"s1",kind:"monthly",period:"2026-11",amount:25,paid:0,status:"annulled"},
  {id:"open",studentId:"s1",kind:"monthly",period:"2026-12",amount:25,paid:5,status:"partial"}
 ];
 const result=allocatePayment(debts,{studentId:"s1",kind:"monthly",amount:40,todayKey:"2026-12-20"});
 assert.deepEqual(result.updatedDebts.map(row=>[row.id,row.paid,row.status]),[["open",25,"paid"]]);
 assert.equal(result.remaining,20);
});


test("payment retries reuse a stable id and return an existing payment without reallocating",async()=>{
 const finance=await source("../src/domain/finance-service.js");
 const handler=await source("../src/app/views/bind-finance-handlers.js");
 assert.match(finance,/const id=paymentId\|\|crypto\.randomUUID\(\)/);
 assert.match(finance,/const previous=await get\("payments",id\)/);
 assert.match(finance,/if\(previous\)return previous/);
 assert.match(finance,/const payment=\{id,studentId,kind,period,amount/);
 assert.match(handler,/form\.dataset\.pendingPaymentId \|\|= db\.uuid\(\)/);
 assert.match(handler,/paymentId:form\.dataset\.pendingPaymentId/);
});


test("sync conflicts retain local and remote snapshots in local metadata",async()=>{
 const sync=await source("../src/integrations/google/sync.js");
 assert.match(sync,/error\.code="SYNC_CONFLICT"/);
 assert.match(sync,/details=\{table,recordId:item\.recordId,local:item,remote\}/);
 assert.match(sync,/id:"sync-conflict:"\+details\.table\+":"\+details\.recordId/);
 assert.match(sync,/type:"sync-conflict"/);
 assert.match(sync,/await repository\.put\("meta"/);
});


test("sync conflict resolution offers local and shared versions and preserves the chosen one",async()=>{
 const sync=await source("../src/integrations/google/sync.js");
 const core=await source("../src/data/repository-core.js");
 const management=await source("../src/app/views/management.js");
 const handlers=await source("../src/app/views/bind-management-sync.js");
 assert.match(sync,/export async function resolveSyncConflict\(/);
 assert.match(sync,/choice==="local"/);
 assert.match(sync,/repository\.requeuePendingChange\(local\)/);
 assert.match(sync,/choice==="remote"/);
 assert.match(sync,/repository\.applyResolvedRemote\(table,recordId,record,isDeleted\(remote\),local\.changeId\)/);
 assert.match(sync,/repository\.deleteLocalMeta\(conflictId\)/);
 assert.match(core,/export async function requeuePendingChange\(/);
 assert.match(core,/export async function discardPendingChange\(/);\n assert.match(core,/export async function applyResolvedRemote\(/);\n assert.match(core,/current\.changeId!==expectedChangeId/);
 assert.match(core,/export async function deleteLocalMeta\(/);
 assert.match(management,/data-resolve-sync-conflict="local"/);
 assert.match(management,/data-resolve-sync-conflict="remote"/);
 assert.match(handlers,/resolveSyncConflict\(db,conflictId,choice\)/);
});

test("requeueing a local conflict updates local record and queue in one transaction",async()=>{
 const core=await source("../src/data/repository-core.js");
 assert.match(core,/db\.transaction\(\[item\.table,QUEUE\],"readwrite"\)/);
 assert.match(core,/tx\.objectStore\(item\.table\)\.put\(change\.payload\)/);
 assert.match(core,/tx\.objectStore\(QUEUE\)\.put\(change\)/);
});
