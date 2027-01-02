import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = async path => readFile(new URL(path, import.meta.url), "utf8");

test("management handler composition delegates to focused modules with explicit dependencies", async () => {
  const [shell, handlers, sync, setup, access, backups] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/views/bind-management-handlers.js"),
    source("../src/app/views/bind-management-sync.js"),
    source("../src/app/views/bind-dojo-setup.js"),
    source("../src/app/views/bind-management-access.js"),
    source("../src/app/views/bind-management-backups.js")
  ]);
  assert.ok(shell.includes("alignSpreadsheetAccess,exportBackup,importBackup,listSpreadsheetBackups,deleteSpreadsheetBackup,promoteSpreadsheetBackup});"));
  assert.ok(handlers.includes("bindManagementSync(root,api)"));
  assert.ok(handlers.includes("bindDojoSetup(root,api)"));
  assert.ok(handlers.includes("bindManagementAccess(root,api)"));
  assert.ok(handlers.includes("bindManagementBackups(root,api)"));
  for (const module of [sync, setup, access, backups]) assert.ok(module.includes("}=api"));
  assert.match(access, /alignSpreadsheetAccess/);
  assert.match(backups, /deleteSpreadsheetBackup/);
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
    source("../src/domain/finance-service.js"),
    source("../src/app/views/bind-finance-handlers.js"),
    source("../src/domain/financial-rules.js")
  ]);
  assert.match(domain, /isValidDebtPeriod\(kind,period\)/);
  assert.match(handlers, /isValidDebtPeriod\(data\.kind,data\.period\)/);
  assert.match(rules, /export function isValidDebtPeriod\(/);
});

test("dashboard and attendance views are extracted from the application shell", async () => {
  const [shell, dashboard, attendance] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/views/dashboard.js"),
    source("../src/app/views/attendance.js")
  ]);
  assert.match(shell, /import \{dashboardView\} from "\.\/views\/dashboard\.js"/);
  assert.match(shell, /import \{attendanceView,attendanceStudentOptions\} from "\.\/views\/attendance\.js"/);
  assert.doesNotMatch(shell, /async function dashboardView\s*\(/);
  assert.doesNotMatch(shell, /async function attendanceView\s*\(/);
  assert.doesNotMatch(shell, /function attendanceStudentOptions\s*\(/);
  assert.match(dashboard, /export async function dashboardView\s*\(/);
  assert.match(attendance, /export async function attendanceView\s*\(/);
  assert.match(attendance, /export function attendanceStudentOptions\s*\(/);
});

test("student profile and editor workflows are extracted from the shell", async () => {
  const [shell, profile] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/views/student-profile.js")
  ]);
  assert.match(shell, /import \{openStudent,openStudentProfile\} from "\.\/views\/student-profile\.js"/);
  assert.doesNotMatch(shell, /async function openStudentProfile\s*\(/);
  assert.doesNotMatch(shell, /async function openStudent\s*\(/);
  assert.match(profile, /export async function openStudentProfile\s*\(/);
  assert.match(profile, /export async function openStudent\s*\(/);
});

test("Google sync orchestration and browser backup actions live outside the shell", async () => {
  const [shell, sync, backup, browser] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/services/sync-controller.js"),
    source("../src/app/services/backup-service.js"),
    source("../src/app/services/browser-actions.js")
  ]);
  assert.match(shell, /createSyncController\(/);
  assert.match(shell, /createBrowserActions\(/);
  assert.doesNotMatch(shell, /async function runSync\s*\(/);
  assert.doesNotMatch(shell, /async function exportBackup\s*\(/);
  assert.doesNotMatch(shell, /async function importBackup\s*\(/);
  assert.match(sync, /export function createSyncController\(/);
  assert.match(backup, /export async function maybeCreateScheduledBackup\(/);
  assert.match(browser, /export function createBrowserActions\(/);
});

test("session restoration and background tasks are managed by dedicated services", async () => {
  const [shell, session, background] = await Promise.all([
    source("../src/app/shell.js"),
    source("../src/app/services/google-session.js"),
    source("../src/app/services/background-tasks.js")
  ]);
  assert.match(shell, /restoreGoogleSession\(/);
  assert.match(shell, /startBackgroundTasks\(/);
  assert.doesNotMatch(shell, /async function restoreGoogleSession\s*\(/);
  assert.doesNotMatch(shell, /window\.setInterval\(/);
  assert.match(session, /export async function restoreGoogleSession\(/);
  assert.match(background, /export function startBackgroundTasks\(/);
});

test("Google workbook creation validates the canonical schema and applies declared additive migrations", async () => {
  const [sync, schema, validator] = await Promise.all([
    source("../src/integrations/google/sync.js"),
    source("../src/integrations/google/workbook-schema.js"),
    source("../src/integrations/google/schema-validation.js")
  ]);
  assert.match(sync, /import \{ensureDataTabs\} from "\.\/workbook-schema\.js"/);
  assert.doesNotMatch(sync, /migrateLegacyLog/);
  assert.match(schema, /export async function ensureDataTabs\s*\(/);
  assert.match(schema, /validateSheetHeaders/);
  assert.match(schema, /SHEET_HEADER_ADDITIONS/);
  assert.match(schema, /insertDimension/);
  assert.match(schema, /Only explicitly declared additive migrations/);
  assert.match(validator, /não corresponde à estrutura esperada/);
});

test("dojo domain entrypoint delegates to focused application services", async () => {
  const [facade, insights, finance, enrollment, training, constants] = await Promise.all([
    source("../src/domain/dojo.js"),
    source("../src/domain/dojo-insights.js"),
    source("../src/domain/finance-service.js"),
    source("../src/domain/enrollment-service.js"),
    source("../src/domain/training-service.js"),
    source("../src/domain/dojo-constants.js")
  ]);
  assert.match(facade, /from "\.\/dojo-insights\.js"/);
  assert.match(facade, /from "\.\/finance-service\.js"/);
  assert.match(facade, /from "\.\/enrollment-service\.js"/);
  assert.match(facade, /from "\.\/training-service\.js"/);
  assert.match(insights, /export async function dashboardData\(/);
  assert.match(finance, /export async function applyPayment\(/);
  assert.match(enrollment, /export async function registerEnrollmentEvent\(/);
  assert.match(training, /export async function saveSchedule\(/);
  assert.match(constants, /export const MODALITIES=/);
  assert.match(constants, /export const AGE_GROUPS=/);
});

test("Google integration separates OAuth, API transport and Drive operations", async () => {
  const [facade, oauth, api, drive, permissions, workbook, backups] = await Promise.all([
    source("../src/integrations/google/client.js"),
    source("../src/integrations/google/oauth.js"),
    source("../src/integrations/google/api.js"),
    source("../src/integrations/google/drive.js"),
    source("../src/integrations/google/drive-permissions.js"),
    source("../src/integrations/google/drive-workbook.js"),
    source("../src/integrations/google/drive-backups.js")
  ]);
  assert.ok(facade.includes('export * from "./oauth.js"'));
  assert.ok(facade.includes('export * from "./api.js"'));
  assert.ok(drive.includes('export * from "./drive-workbook.js"'));
  assert.ok(drive.includes('export * from "./drive-permissions.js"'));
  assert.ok(drive.includes('export * from "./drive-backups.js"'));
  assert.ok(oauth.includes("export function signInGoogle("));
  assert.ok(oauth.includes("export function token("));
  assert.ok(api.includes("import {signInGoogle,token}"));
  assert.ok(permissions.includes("export async function grantFolderAccess("));
  assert.ok(workbook.includes("export async function findWorkbookInFolder("));
  assert.ok(backups.includes("export async function promoteSpreadsheetBackup("));
});

test("dojo setup asks whether to copy local data or keep the Google Sheet as source", async () => {
  const [setup, sync, controller, repository] = await Promise.all([
    source("../src/app/views/bind-dojo-setup.js"),
    source("../src/integrations/google/sync.js"),
    source("../src/app/services/sync-controller.js"),
    source("../src/data/repository-backups.js")
  ]);
  assert.match(setup, /Queres copiar os dados atuais desta aplicação para a folha associada/);
  assert.match(setup, /Queres criar a pasta e a folha já com os dados atuais desta aplicação/);
  assert.match(setup, /runSync\(\{remoteAuthoritative:!includeLocalData,force:true\}\)/);
  assert.match(controller, /remoteAuthoritative/);
  assert.match(sync, /remoteAuthoritative\?\[\]:await repository\.pendingChanges\(\)/);
  assert.match(sync, /repository\.replaceWithSyncedData\(remoteByTable\)/);
  assert.match(repository, /export async function replaceWithSyncedData\(/);
});

test("Google Sheets sync operations are serialized without dropping explicit setup", async () => {
  const controller = await source("../src/app/services/sync-controller.js");
  assert.match(controller, /let activeRun=null/);
  assert.match(controller, /if\(!remoteAuthoritative&&!force\)return activeRun/);
  assert.match(controller, /const previous=activeRun/);
  assert.match(controller, /previous\.catch\(\(\)=>null\)\.then\(\(\)=>executeSync/);
  assert.match(controller, /activeRun=queued/);
  assert.match(controller, /if\(activeRun===queued\)activeRun=null/);
  assert.match(controller, /if\(remoteAuthoritative\|\|force\)throw error/);
  assert.match(controller, /if\(remoteAuthoritative\|\|force\)throw new Error\("É necessária uma ligação/);
});

test("remote-authoritative setup clears local dojo records and pending changes", async () => {
  const repository = await source("../src/data/repository-backups.js");
  assert.match(repository, /export async function replaceWithSyncedData\(remoteByTable\)/);
  assert.match(repository, /const tx=database\.transaction\(\[\.\.\.TABLES,QUEUE\],"readwrite"\)/);
  assert.match(repository, /const store=tx\.objectStore\(table\);\s*store\.clear\(\)/);
  assert.match(repository, /tx\.objectStore\(QUEUE\)\.clear\(\)/);
  assert.match(repository, /\["google","backup-settings"\]/);
});


test("queued setup syncs reserve their place before awaiting the previous operation", async () => {
  const controller = await source("../src/app/services/sync-controller.js");
  const reserve = controller.indexOf("const queued=previous.catch");
  const assign = controller.indexOf("activeRun=queued", reserve);
  const returnQueued = controller.indexOf("return queued.finally", assign);
  assert.ok(reserve >= 0 && assign > reserve && returnQueued > assign);
  assert.doesNotMatch(controller, /await activeRun;\s*const operation=/);
});

test("Google session restoration reports failures without hiding them",async()=>{
 const [session,shell]=await Promise.all([
  source("../src/app/services/google-session.js"),
  source("../src/app/shell.js")
 ]);
 assert.match(session,/onError=\(\)=>\{\}/);
 assert.match(session,/catch\(error\)\{onError\(error\);return false;\}/);
 assert.match(session,/return true/);
 assert.match(shell,/onError:error=>\{console\.warn\(/);
});

test("sync controller serializes real explicit sync operations",async()=>{
 const {createSyncController}=await import("../src/app/services/sync-controller.js");
 const previousNavigator=Object.getOwnPropertyDescriptor(globalThis,"navigator");
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{onLine:true}});
 let running=0,maxRunning=0,sequence=0;
 const db={
  get:async()=>({spreadsheetId:"test-sheet"}),
  put:async()=>{},
  pendingChanges:async()=>[]
 };
 const root={querySelector:()=>null};
 const runSync=createSyncController({
  db,googleUser:async()=>({email:"sensei@example.com"}),
  getFileAccess:async()=>({canEdit:true,ownerEmail:"sensei@example.com"}),
  getFolderAccess:async()=>({canEdit:true,ownerEmail:"sensei@example.com"}),
  syncWorkbook:async()=>{running++;maxRunning=Math.max(maxRunning,running);const current=++sequence;await new Promise(resolve=>setTimeout(resolve,15));running--;return {url:"https://example.com/"+current};},
  getToken:()=>"active",maybeCreateScheduledBackup:async()=>null,render:async()=>{},getRoot:()=>root
 });
 try{
  const first=runSync({force:true}),second=runSync({force:true});
  await Promise.all([first,second]);
  assert.equal(sequence,2);
  assert.equal(maxRunning,1);
 }finally{
  if(previousNavigator)Object.defineProperty(globalThis,"navigator",previousNavigator);
  else delete globalThis.navigator;
 }
});

test("forced setup sync rejects when the workbook operation fails",async()=>{
 const {createSyncController}=await import("../src/app/services/sync-controller.js");
 const previousNavigator=Object.getOwnPropertyDescriptor(globalThis,"navigator");
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{onLine:true}});
 const failure=new Error("Google Sheets indisponível");
 const runSync=createSyncController({
  db:{get:async()=>({spreadsheetId:"test-sheet"}),put:async()=>{},pendingChanges:async()=>[]},
  googleUser:async()=>({email:"sensei@example.com"}),
  getFileAccess:async()=>({canEdit:true,ownerEmail:"sensei@example.com"}),
  getFolderAccess:async()=>({canEdit:true,ownerEmail:"sensei@example.com"}),
  syncWorkbook:async()=>{throw failure;},
  getToken:()=>"active",maybeCreateScheduledBackup:async()=>null,render:async()=>{},getRoot:()=>({querySelector:()=>null})
 });
 try{
  await assert.rejects(runSync({force:true}),error=>error===failure);
 }finally{
  if(previousNavigator)Object.defineProperty(globalThis,"navigator",previousNavigator);
  else delete globalThis.navigator;
 }
});

test("finance service and payment editor both use strict calendar date validation",async()=>{
 const {readFile}=await import("node:fs/promises");
 const service=await readFile(new URL("../src/domain/finance-service.js",import.meta.url),"utf8");
 const handlers=await readFile(new URL("../src/app/views/bind-finance-handlers.js",import.meta.url),"utf8");
 assert.match(service,/if\(!isValidISODate\(date\)\)/);
 assert.match(handlers,/if\(!isValidISODate\(date\)\)/);
});

test("payment creation and editing persist payment, debt and credit together",async()=>{
 const [service,handlers,facade]=await Promise.all([
  source("../src/domain/finance-service.js"),
  source("../src/app/views/bind-finance-handlers.js"),
  source("../src/data/repository.js")
 ]);
 assert.match(service,/import \{all,put,get,putMany\}/);
 assert.match(service,/records=await putMany\(writes\)/);
 assert.match(handlers,/await db\.putMany\(writes\)/);
 assert.match(facade,/putMany/);
});

test("enrollment event, student status and annual debt are persisted atomically",async()=>{
 const service=await source("../src/domain/enrollment-service.js");
 assert.match(service,/isValidISODate\(effectiveDate\)/);
 assert.match(service,/isValidISODate\(eventDate\)/);
 assert.match(service,/records=await putMany\(writes\)/);
 assert.match(service,/table:"studentEnrollments"/);
 assert.match(service,/table:"students"/);
 assert.match(service,/table:"debts"/);
});
test("new student and initial enrollment are created in one repository transaction",async()=>{
 const [handlers,rules]=await Promise.all([
  source("../src/app/views/bind-student-handlers.js"),
  source("../src/domain/student-rules.js")
 ]);
 assert.match(handlers,/putMany\(buildNewStudentWrites\(data\)\)/);
 assert.match(handlers,/function buildNewStudentWrites\(student\)/);
 assert.match(rules,/export function filterStudentsForRoster\(/);
 assert.match(rules,/student.status!=="deleted"/);
});


test("finance handlers delegate to focused payment and debt operations",async()=>{
 const handlers=await source("../src/app/views/bind-finance-handlers.js");
 assert.match(handlers,/function bindPaymentEditing\(/);
 assert.match(handlers,/function bindDebtActions\(/);
 assert.match(handlers,/function bindNewPaymentForm\(/);
 assert.match(handlers,/async function buildPaymentEditWrites\(/);
 assert.match(handlers,/await db\.putMany\(writes\)/);
 assert.match(handlers,/export function bindFinanceHandlers\(/);
});

test("attendance handler builds a batch and persists it atomically",async()=>{
 const [handler,rules]=await Promise.all([
  source("../src/app/views/bind-attendance.js"),
  source("../src/domain/attendance-rules.js")
 ]);
 assert.match(handler,/newAttendanceEntries\(studentIds,existing/);
 assert.match(handler,/await api\.db\.putMany\(writes\)/);
 assert.match(rules,/export function newAttendanceEntries\(/);
});

test("event handlers separate event, registration, attendance toggle and printing actions",async()=>{
 const handlers=await source("../src/app/views/bind-events.js");
 assert.match(handlers,/async function saveEventForm\(/);
 assert.match(handlers,/function bindEventFiltering\(/);
 assert.match(handlers,/function bindRegistrationDialogs\(/);
 assert.match(handlers,/function bindEventPrinting\(/);
 assert.match(handlers,/function bindRegistrationActions\(/);
 assert.match(handlers,/async function submitRegistration\(/);
 assert.match(handlers,/await render\(root\)/);
});

test("schedule handlers separate editing, reset, history checks and deletion",async()=>{
 const handlers=await source("../src/app/views/bind-schedules.js");
 assert.match(handlers,/function openScheduleEditor\(/);
 assert.match(handlers,/function resetScheduleEditor\(/);
 assert.match(handlers,/async function scheduleHasHistory\(/);
 assert.match(handlers,/async function scheduleHasStudents\(/);
 assert.match(handlers,/async function deleteSchedule\(/);
 assert.match(handlers,/await saveSchedule\(/);
 assert.match(handlers,/await render\(root\)/);
});

test("dojo association waits for any active sync before synchronizing the selected sheet", async () => {
  const [handlers, controller] = await Promise.all([
    source("../src/app/views/bind-dojo-setup.js"),
    source("../src/app/services/sync-controller.js")
  ]);
  assert.equal((handlers.match(/runSync\(\{remoteAuthoritative:!includeLocalData,force:true\}\)/g)||[]).length, 2);
  assert.match(controller, /async function executeSync\(\{incremental=false,remoteAuthoritative=false,force=false\}=\{\}\)/);
  assert.match(controller, /return function runSync\(options=\{\}\)/);
  assert.match(controller, /if\(!remoteAuthoritative&&!force\)return activeRun;/);
  assert.match(controller, /const queued=previous\.catch\(\(\)=>null\)\.then\(\(\)=>executeSync\(\{incremental,remoteAuthoritative,force\}\)\)/);
});


test("dojo workbook setup reuses an existing folder and workbook instead of duplicating them",async()=>{
 const drive=await source("../src/integrations/google/drive-workbook.js");
 assert.match(drive,/async function findUniqueDriveFile\(query,label\)/);
 assert.match(drive,/if\(files\.length>1\)throw new Error/);
 assert.match(drive,/safeName.*google-apps\.folder/);
 assert.match(drive,/let folder=await findUniqueDriveFile/);
 assert.match(drive,/if\(!folder\)folder=await api/);
 assert.match(drive,/let book=await findUniqueDriveFile/);
 assert.match(drive,/if\(!book\)book=await api/);
 assert.match(drive,/await ensureDataTabs\(book\.id\)/);
});

test("partially created dojo workbooks can be resumed and their overview is refreshed",async()=>{
 const drive=await source("../src/integrations/google/drive-workbook.js");
 assert.match(drive,/async function ensureDojoOverview\(spreadsheetId,dojoName\)/);
 assert.match(drive,/sheets\.find\(sheet=>sheet\.properties\.title==="Dojo"\)/);
 assert.match(drive,/\["Sheet1","Página1","Folha1"\]/);
 assert.match(drive,/updateSheetProperties/);
 assert.match(drive,/addSheet:\{properties:\{title:"Dojo",index:0\}\}/);
 assert.match(drive,/await ensureDojoOverview\(book\.id,cleanName\)/);
});
