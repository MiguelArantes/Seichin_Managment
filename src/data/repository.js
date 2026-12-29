const DB_NAME="seichin-dojo";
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
 if(table!=="meta"&&access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura. Não podes alterar os dados do dojo.");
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
 if(table!=="meta"&&access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura. Não podes eliminar dados do dojo.");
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
export async function importAll(payload){if(!payload?.data)throw new Error("Ficheiro de cópia inválido.");for(const table of TABLES)for(const row of payload.data[table]||[])await put(table,row);}
export {uuid};
