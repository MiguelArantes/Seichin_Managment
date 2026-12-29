export const DEMO_MODE=new URLSearchParams(location.search).get("demo")==="1";
const DB_NAME=DEMO_MODE?"seichin-dojo-demo":"seichin-dojo";
const DB_VERSION=5;
export const TABLES=["students","studentEnrollments","attendance","events","registrations","debts","payments","schedules","graduations","settings","meta"];
const QUEUE="syncQueue";
let dbPromise;
const uuid=()=>crypto.randomUUID();
function changed(){window.dispatchEvent(new CustomEvent("seichin:data-changed"));}
export function openDatabase(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const db=request.result;for(const name of [...TABLES,QUEUE,"backups"])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:"id"});};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 return dbPromise;
}
export async function all(table){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const req=db.transaction(table,"readonly").objectStore(table).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});
}
export async function get(table,id){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const req=db.transaction(table,"readonly").objectStore(table).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
}
export async function put(table,value){
 const db=await openDatabase();
 const access=await new Promise((resolve,reject)=>{const tx=db.transaction("meta","readonly"),req=tx.objectStore("meta").get("google");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
 if(table!=="meta"&&access?.accessRole&&access.accessRole!=="owner")throw new Error("Apenas o proprietário do dojo pode alterar os dados partilhados.");
 const now=new Date().toISOString(),record={...value,id:value.id||uuid(),updatedAt:now};
 return new Promise((resolve,reject)=>{
  const localOnly=table==="meta";
  const tx=db.transaction(localOnly?[table]:[table,QUEUE],"readwrite");
  tx.objectStore(table).put(record);
  if(!localOnly)tx.objectStore(QUEUE).put({id:table+":"+record.id,changeId:uuid(),table,recordId:record.id,operation:"put",updatedAt:now,payload:record});
  tx.oncomplete=()=>{changed();resolve(record);};tx.onerror=()=>reject(tx.error);
 });
}
export async function remove(table,id){
 if(!globalThis.confirm("Deseja mesmo apagar?"))return false;
 const db=await openDatabase();
 const access=await new Promise((resolve,reject)=>{const tx=db.transaction("meta","readonly"),req=tx.objectStore("meta").get("google");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
 if(table!=="meta"&&access?.accessRole&&access.accessRole!=="owner")throw new Error("Apenas o proprietário do dojo pode eliminar dados partilhados.");
 if(table==="students"){
  const related=await Promise.all(["studentEnrollments","attendance","registrations","graduations","debts","payments"].map(name=>all(name)));
  const hasHistory=related.some(rows=>rows.some(row=>row.studentId===id));
  if(hasHistory)throw new Error("Este aluno tem histórico associado. Regista um cancelamento na área Inscrições em vez de apagar a ficha.");
 }
 const now=new Date().toISOString(),localOnly=table==="meta";
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(localOnly?[table]:[table,QUEUE],"readwrite");
  tx.objectStore(table).delete(id);
  if(!localOnly)tx.objectStore(QUEUE).put({id:table+":"+id,changeId:uuid(),table,recordId:id,operation:"delete",updatedAt:now});
  tx.oncomplete=()=>{changed();resolve(true);};tx.onerror=()=>reject(tx.error);
 });
}
export async function pendingChanges(){return all(QUEUE);}
export async function clearPendingChanges(snapshot=[]){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(QUEUE,"readwrite"),store=tx.objectStore(QUEUE);
  for(const item of snapshot){
   const request=store.get(item.id);
   request.onsuccess=()=>{
    const current=request.result;
    if(current&&current.updatedAt===item.updatedAt&&current.operation===item.operation&&current.changeId===item.changeId&&JSON.stringify(current.payload??null)===JSON.stringify(item.payload??null))store.delete(item.id);
   };
  }
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
export async function applySyncedRecord(table,record){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
export async function applySyncedDelete(table,id){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
export async function exportAll(){const result={version:1,exportedAt:new Date().toISOString(),data:{}};for(const table of TABLES)result.data[table]=await all(table);return result;}
export async function createAutomaticBackup(id){const snapshot=await exportAll();const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction("backups","readwrite");tx.objectStore("backups").put({id,createdAt:new Date().toISOString(),snapshot});tx.oncomplete=()=>resolve({id,createdAt:snapshot.exportedAt});tx.onerror=()=>reject(tx.error);});}
export async function getAutomaticBackup(id){const db=await openDatabase();return new Promise((resolve,reject)=>{const req=db.transaction("backups","readonly").objectStore("backups").get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
export async function importAll(payload){
 if(!payload?.data||typeof payload.data!=="object")throw new Error("Ficheiro de cópia inválido.");
 const database=await openDatabase();
 const access=await new Promise((resolve,reject)=>{const req=database.transaction("meta","readonly").objectStore("meta").get("google");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
 if(access?.accessRole&&access.accessRole!=="owner")throw new Error("Apenas o proprietário pode restaurar dados partilhados.");
 const prepared={};
 for(const table of TABLES){
  const rows=payload.data[table];
  if(!Array.isArray(rows))throw new Error("A cópia não contém uma tabela válida: "+table+". Nenhum dado foi alterado.");
  const ids=new Set();
  prepared[table]=rows.map(row=>{
   if(!row||typeof row!=="object"||!row.id)throw new Error("Foi encontrado um registo sem ID em "+table+".");
   if(ids.has(row.id))throw new Error("ID duplicado em "+table+": "+row.id);
   ids.add(row.id);return row;
  });
 }
 const localMeta=await all("meta");
 const preservedMeta=localMeta.filter(row=>["google","backup-settings"].includes(row.id));
 prepared.meta=[...prepared.meta.filter(row=>!preservedMeta.some(saved=>saved.id===row.id)),...preservedMeta];
 const studentIds=new Set(prepared.students.map(row=>row.id));
 const eventIds=new Set(prepared.events.map(row=>row.id));
 for(const [table,field,valid] of [["studentEnrollments","studentId",studentIds],["attendance","studentId",studentIds],["registrations","studentId",studentIds],["graduations","studentId",studentIds],["debts","studentId",studentIds],["payments","studentId",studentIds],["registrations","eventId",eventIds]]){
  for(const row of prepared[table])if(!row[field]||!valid.has(row[field]))throw new Error("Referência inválida em "+table+": "+(row[field]||"(vazia)")+". A cópia não foi importada.");
 }
 return new Promise((resolve,reject)=>{
  const tx=database.transaction([...TABLES,QUEUE],"readwrite");
  for(const table of TABLES){const store=tx.objectStore(table);store.clear();for(const row of prepared[table])store.put(row);}
  const queue=tx.objectStore(QUEUE);queue.clear();
  for(const table of TABLES)if(table!=="meta")for(const row of prepared[table]){
   const stamp=row.updatedAt||row.createdAt||new Date().toISOString();
   queue.put({id:table+":"+row.id,changeId:uuid(),table,recordId:row.id,operation:"put",updatedAt:stamp,payload:row});
  }
  tx.oncomplete=()=>{changed();resolve({tables:TABLES.length,records:Object.values(prepared).reduce((n,rows)=>n+rows.length,0)});};
  tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
export {uuid};
