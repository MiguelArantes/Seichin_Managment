export const DEMO_MODE=new URLSearchParams(location.search).get("demo")==="1";
const DB_NAME=DEMO_MODE?"seichin-dojo-demo":"seichin-dojo";
const DB_VERSION=5;
export const TABLES=["students","studentEnrollments","attendance","events","registrations","debts","payments","schedules","graduations","settings","meta"];
export const QUEUE="syncQueue";
let dbPromise;
const uuid=()=>crypto.randomUUID();
export function changed(){window.dispatchEvent(new CustomEvent("seichin:data-changed"));}
export function openDatabase(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const db=request.result;for(const name of [...TABLES,QUEUE,"backups"])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:"id"});};
  request.onsuccess=()=>{const database=request.result;database.onversionchange=()=>{database.close();dbPromise=null;};resolve(database);};request.onerror=()=>{dbPromise=null;reject(request.error);};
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
 if(table!=="meta"&&access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura. Não podes alterar os dados partilhados.");
 const now=new Date().toISOString(),record={...value,id:value.id||uuid(),updatedAt:now};
 return new Promise((resolve,reject)=>{
  const localOnly=table==="meta";
  const tx=db.transaction(localOnly?[table]:[table,QUEUE],"readwrite");
  tx.objectStore(table).put(record);
  if(!localOnly)tx.objectStore(QUEUE).put({id:table+":"+record.id,changeId:uuid(),table,recordId:record.id,operation:"put",updatedAt:now,payload:record});
  tx.oncomplete=()=>{changed();resolve(record);};tx.onerror=()=>reject(tx.error);
 });
}

export async function putMany(entries){
 if(!Array.isArray(entries)||!entries.length)return [];
 const db=await openDatabase();
 const access=await new Promise((resolve,reject)=>{
  const tx=db.transaction("meta","readonly"),req=tx.objectStore("meta").get("google");
  req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
 });
 if(entries.some(entry=>entry.table!=="meta")&&access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura. Não podes alterar os dados partilhados.");
 const now=new Date().toISOString();
 const records=entries.map(({table,value})=>({table,record:{...value,id:value.id||uuid(),updatedAt:now}}));
 const stores=[...new Set(records.map(item=>item.table))];
 if(records.some(item=>item.table!=="meta"))stores.push(QUEUE);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,"readwrite");
  for(const {table,record} of records){
   tx.objectStore(table).put(record);
   if(table!=="meta")tx.objectStore(QUEUE).put({id:table+":"+record.id,changeId:uuid(),table,recordId:record.id,operation:"put",updatedAt:now,payload:record});
  }
  tx.oncomplete=()=>{changed();resolve(records.map(item=>item.record));};
  tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}

export async function remove(table,id){
 if(!globalThis.confirm("Deseja mesmo apagar?"))return false;
 const db=await openDatabase();
 const access=await new Promise((resolve,reject)=>{const tx=db.transaction("meta","readonly"),req=tx.objectStore("meta").get("google");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
 if(table!=="meta"&&access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura. Não podes eliminar este registo.");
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
export async function discardPendingChange(table,id){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(QUEUE,"readwrite");
  tx.objectStore(QUEUE).delete(table+":"+id);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
export async function applyResolvedRemote(table,id,record,deleted,expectedChangeId){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction([table,QUEUE],"readwrite"),queue=tx.objectStore(QUEUE),request=queue.get(table+":"+id);
  let conflict=false;
  request.onsuccess=()=>{
   const current=request.result;
   if(current&&current.changeId!==expectedChangeId){conflict=true;tx.abort();return;}
   if(current)queue.delete(current.id);
   if(deleted)tx.objectStore(table).delete(id);
   else tx.objectStore(table).put(record);
  };
  tx.oncomplete=()=>{changed();resolve(true);};
  tx.onerror=()=>reject(tx.error);
  tx.onabort=()=>reject(conflict?new Error("Este registo voltou a ser alterado desde que o conflito foi apresentado. Atualiza a página e resolve o conflito mais recente."):tx.error);
 });
}
export async function requeuePendingChange(item){
 if(!item?.table||!item?.recordId)throw new Error("Alteração inválida para sincronização.");
 const db=await openDatabase();
 const access=await new Promise((resolve,reject)=>{
  const tx=db.transaction("meta","readonly"),req=tx.objectStore("meta").get("google");
  req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
 });
 if(access?.accessRole==="reader")throw new Error("A tua conta tem acesso só de leitura.");
 const now=new Date().toISOString();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction([item.table,QUEUE],"readwrite");
  const change={...item,id:item.table+":"+item.recordId,changeId:uuid(),updatedAt:now};
  if(change.operation!=="delete"&&change.payload){change.payload={...change.payload,updatedAt:now};tx.objectStore(item.table).put(change.payload);}
  tx.objectStore(QUEUE).put(change);
  tx.oncomplete=()=>{changed();resolve(change);};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
export async function deleteLocalMeta(id){
 const db=await openDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction("meta","readwrite");
  tx.objectStore("meta").delete(id);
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
export {uuid};
