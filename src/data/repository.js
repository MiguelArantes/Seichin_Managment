const DB_NAME = "seichin-dojo";
const DB_VERSION = 2;
export const TABLES = ["students","attendance","events","registrations","debts","payments","schedules","graduations","settings","meta"];
let dbPromise;
const uuid = () => crypto.randomUUID();

export function openDatabase() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject) => {
    const request = indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of TABLES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name,{keyPath:"id"});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}
export async function all(table) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx=db.transaction(table,"readonly"), req=tx.objectStore(table).getAll();
    req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error);
  });
}
export async function get(table,id) {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{const r=db.transaction(table).objectStore(table).get(id);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});
}
export async function put(table,value) {
  const db=await openDatabase(), record={...value,id:value.id||uuid(),updatedAt:new Date().toISOString()};
  return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).put(record);tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(tx.error);});
}
export async function remove(table,id) {
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{const tx=db.transaction(table,"readwrite");tx.objectStore(table).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
export async function exportAll() {
  const result={version:1,exportedAt:new Date().toISOString(),data:{}};
  for(const t of TABLES) result.data[t]=await all(t);
  return result;
}
export async function importAll(payload) {
  if(!payload?.data) throw new Error("Ficheiro de cópia inválido.");
  for(const t of TABLES) for(const row of payload.data[t]||[]) await put(t,row);
}
export {uuid};
