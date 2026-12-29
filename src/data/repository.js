import * as tenant from "../integrations/firebase/tenants.js";

const DB_NAME="seichin-dojo",DB_VERSION=4;
export const TABLES=["students","attendance","events","registrations","debts","payments","schedules","graduations","settings","meta"];
const QUEUE="syncQueue";
let dbPromise,activeDojo=null,activeRole=null;
const uuid=()=>crypto.randomUUID();
const key=id=>activeDojo?activeDojo+"::"+id:id;
const unkey=id=>activeDojo&&String(id).startsWith(activeDojo+"::")?String(id).slice(activeDojo.length+2):id;
function changed(){window.dispatchEvent(new CustomEvent("seichin:data-changed"));}
export function openDatabase(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const d=request.result;for(const name of [...TABLES,QUEUE])if(!d.objectStoreNames.contains(name))d.createObjectStore(name,{keyPath:"id"});};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 return dbPromise;
}
function requestStore(table,mode,operation){return openDatabase().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(table,mode),req=operation(tx.objectStore(table));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error);}));}
async function localAll(table){const rows=await requestStore(table,"readonly",s=>s.getAll());return (rows||[]).filter(r=>table==="meta"||(activeDojo?String(r.id).startsWith(activeDojo+"::"):!String(r.id).includes("::"))).map(r=>({...r,id:table==="meta"?r.id:unkey(r.id)}));}
async function localGet(table,id){const r=await requestStore(table,"readonly",s=>s.get(table==="meta"?id:key(id)));return r?{...r,id:table==="meta"?r.id:unkey(r.id)}:null;}
async function localPut(table,record){const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).put({...record,id:table==="meta"?record.id:key(record.id)});tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(tx.error);});}
async function localDelete(table,id){const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).delete(table==="meta"?id:key(id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function reconcileDojoCache(table,dojoId,remoteRows){
 const db=await openDatabase(),pending=await pendingChanges(),pendingIds=new Set(pending.filter(p=>p.table===table).map(p=>p.recordId)),remoteIds=new Set(remoteRows.map(r=>r.id));
 return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite"),store=tx.objectStore(table),req=store.openCursor();req.onsuccess=()=>{const cursor=req.result;if(cursor){const raw=String(cursor.key);if(raw.startsWith(dojoId+"::")){const id=raw.slice(dojoId.length+2);if(!remoteIds.has(id)&&!pendingIds.has(id))cursor.delete();}cursor.continue();}};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
function queueChange(table,recordId,operation,payload){return requestStore(QUEUE,"readwrite",s=>s.put({id:key(table+":"+recordId),dojoId:activeDojo,changeId:uuid(),table,recordId,operation,updatedAt:new Date().toISOString(),payload}));}
export function getActiveDojo(){return activeDojo?{id:activeDojo,role:activeRole}:null;}
export async function activateDojo(dojoId,role){
 if(!dojoId)throw new Error("Seleciona um dojo.");
 activeDojo=dojoId;activeRole=role;
 if(navigator.onLine){try{await syncPending();}catch(error){console.warn("Pending Firestore changes will retry:",error);}}
 for(const table of TABLES.filter(t=>t!=="meta")){
  const rows=await tenant.listRecords(dojoId,table);
  if(navigator.onLine)await reconcileDojoCache(table,dojoId,rows);
  for(const row of rows)await localPut(table,row);
 }
 await localPut("meta",{id:"active-dojo",dojoId,role});
 changed();
}
export async function all(table){if(!TABLES.includes(table)&&table!==QUEUE)throw new Error("Tabela inválida.");return localAll(table);}
export async function get(table,id){return localGet(table,id);}
export async function put(table,value){
 if(!TABLES.includes(table))throw new Error("Tabela inválida.");
 if(table!=="meta"&&activeDojo&&activeRole==="reader")throw new Error("Tens acesso apenas de leitura.");
 const now=new Date().toISOString(),record={...value,id:value.id||uuid(),updatedAt:now};
 if(table!=="meta"&&activeDojo){
  try{await tenant.saveRecord(activeDojo,table,record);}
  catch(error){if(!navigator.onLine||/offline|network|unavailable/i.test(error.message))await queueChange(table,record.id,"put",record);else throw error;}
 }
 await localPut(table,record);changed();return record;
}
export async function remove(table,id){
 if(!TABLES.includes(table))throw new Error("Tabela inválida.");
 if(table!=="meta"&&activeDojo&&activeRole==="reader")throw new Error("Tens acesso apenas de leitura.");
 if(table!=="meta"&&activeDojo){
  try{await tenant.deleteRecord(activeDojo,table,id);}
  catch(error){if(!navigator.onLine||/offline|network|unavailable/i.test(error.message))await queueChange(table,id,"delete",null);else throw error;}
 }
 await localDelete(table,id);changed();
}
export async function pendingChanges(){const rows=await requestStore(QUEUE,"readonly",s=>s.getAll());return (rows||[]).filter(r=>!activeDojo||r.dojoId===activeDojo);}
export async function clearPendingChanges(snapshot=[]){const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction(QUEUE,"readwrite"),s=tx.objectStore(QUEUE);for(const item of snapshot)s.delete(item.id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
export async function syncPending(){if(!activeDojo||!navigator.onLine||activeRole==="reader")return;const pending=await pendingChanges();for(const item of pending){if(item.operation==="put")await tenant.saveRecord(activeDojo,item.table,item.payload);else await tenant.deleteRecord(activeDojo,item.table,item.recordId);await clearPendingChanges([item]);}}
export async function applySyncedRecord(table,record){await localPut(table,record);}
export async function applySyncedDelete(table,id){await localDelete(table,id);}
export async function exportAll(){const result={version:2,dojoId:activeDojo,exportedAt:new Date().toISOString(),data:{}};for(const table of TABLES)result.data[table]=await all(table);return result;}
export async function importAll(payload){if(!payload?.data)throw new Error("Ficheiro de cópia inválido.");for(const table of TABLES)for(const row of payload.data[table]||[])await put(table,row);}
export async function countLegacyRecords(){let total=0;for(const table of TABLES.filter(t=>t!=="meta")){const rows=await requestStore(table,"readonly",s=>s.getAll());total+=(rows||[]).filter(r=>!String(r.id).includes("::")).length;}return total;}
export async function migrateLegacyRecords(dojoId){for(const table of TABLES.filter(t=>t!=="meta")){const rows=await requestStore(table,"readonly",s=>s.getAll());for(const row of (rows||[]).filter(r=>!String(r.id).includes("::"))){const {id,...data}=row;await tenant.saveRecord(dojoId,table,{...data,id});}}}
export {uuid};
