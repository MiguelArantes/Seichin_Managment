import {TABLES,QUEUE,openDatabase,all,changed,uuid} from "./repository-core.js";

export async function exportAll(){const result={version:1,exportedAt:new Date().toISOString(),data:{}};for(const table of TABLES)result.data[table]=await all(table);return result;}
export async function createAutomaticBackup(id){const snapshot=await exportAll();const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction("backups","readwrite");tx.objectStore("backups").put({id,createdAt:new Date().toISOString(),snapshot});tx.oncomplete=()=>resolve({id,createdAt:snapshot.exportedAt});tx.onerror=()=>reject(tx.error);});}
export async function getAutomaticBackup(id){const db=await openDatabase();return new Promise((resolve,reject)=>{const req=db.transaction("backups","readonly").objectStore("backups").get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
export async function replaceWithSyncedData(remoteByTable){
 const database=await openDatabase();
 const localMeta=await all("meta");
 const preservedMeta=localMeta.filter(row=>["google","backup-settings"].includes(row.id));
 return new Promise((resolve,reject)=>{
  const tx=database.transaction([...TABLES,QUEUE],"readwrite");
  for(const table of TABLES){
   const store=tx.objectStore(table);
   store.clear();
   const records=(remoteByTable[table]||[]).filter(item=>!item.deleted).map(item=>item.record);
   const rows=table==="meta"?[...preservedMeta,...records.filter(row=>!preservedMeta.some(saved=>saved.id===row.id))]:records;
   for(const row of rows)store.put(row);
  }
  tx.objectStore(QUEUE).clear();
  tx.oncomplete=()=>{changed();resolve({records:Object.values(remoteByTable).reduce((total,rows)=>total+rows.filter(item=>!item.deleted).length,0)});};
  tx.onerror=()=>reject(tx.error);
  tx.onabort=()=>reject(tx.error);
 });
}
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
