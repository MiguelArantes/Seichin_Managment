import {api} from "./client.js";

import {SHEET_HEADERS} from "./schema.js";
import {ensureDataTabs} from "./workbook-schema.js";
import {MODALITIES,CLASS_TYPES,modalityId,classTypeId,modalityRows,serialize,deserialize} from "./record-codec.js";
const col=n=>{let s="";while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;};
const enc=s=>encodeURIComponent(s);
const sheetUrl=(id,name,range)=>`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${enc(name+"!"+range)}`;
const readSheet=async(id,name)=>api(sheetUrl(id,name,"A1:ZZ"));
const isDeleted=row=>String(row.at(-2)||"").toLowerCase()==="true";
const updatedAt=row=>row.at(-1)||"";
const idIndex=(rows,id)=>rows.findIndex((r,i)=>i>0&&r[0]===id);

const LOCAL_ONLY_META_IDS=new Set(["google","backup-settings"]);
const shouldSyncRecord=(table,record)=>table!=="meta"||!LOCAL_ONLY_META_IDS.has(record?.id);
const SHEET_FOR={students:"Alunos",studentEnrollments:"InscricoesAlunos",attendance:"Presencas",events:"Eventos",registrations:"Inscricoes",graduations:"Graduacoes",debts:"Dividas",payments:"Pagamentos",schedules:"Horarios",settings:"Configuracoes",meta:"Metadados"};
async function writeRecord(spreadsheetId,table,item){
 const name=SHEET_FOR[table];if(!name)throw new Error(`Tabela sem folha de destino: ${table}`);
 const headers=SHEET_HEADERS[name],rows=await readSheet(spreadsheetId,name),index=idIndex(rows.values||[],item.recordId);
 const stamp=item.updatedAt||new Date().toISOString();
 const base=item.operation==="delete"?[item.recordId]:serialize(table,item.payload||{});
 const row=[...base,...Array(Math.max(0,headers.length-2-base.length)).fill(""),item.operation==="delete"?"true":"false",stamp];
 if(index>=0){
  const line=index+1,end=col(headers.length),remote=rows.values[index]||[],remoteStamp=remote.at(-1)||"";
  // A different device may already have written a newer version. Never overwrite it.
  if(remoteStamp>=stamp)return false;
  await api(sheetUrl(spreadsheetId,name,`A${line}:${end}${line}`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[row]})});
 }else{
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${enc(name+"!A:ZZ")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:[row]})});
 }
}
async function seedInitial(spreadsheetId,repository){
 const students=await repository.all("students");
 const seed={Modalidades:MODALITIES.map(m=>[modalityId(m),m,"false",""]),TiposAula:CLASS_TYPES.map(t=>[classTypeId(t),t,"false",""]),AlunoModalidade:modalityRows(students)};
 for(const [name,rows] of Object.entries(seed)){
  const current=await readSheet(spreadsheetId,name);
  if(name==="AlunoModalidade"){
   // This is a derived link table; rebuild it from the owner's student records.
   const last=(current.values||[]).length;
   if(last>1)await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${enc(name+"!A2:ZZ")}:clear`,{method:"POST",body:JSON.stringify({})});
   if(rows.length)await api(sheetUrl(spreadsheetId,name,"A2")+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:rows})});
  }else if((current.values||[]).length<=1&&rows.length){
   await api(sheetUrl(spreadsheetId,name,"A2")+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:rows})});
  }
 }
}
async function initializeTable(spreadsheetId,table,records){
 const name=SHEET_FOR[table],headers=SHEET_HEADERS[name],current=await readSheet(spreadsheetId,name),values=current.values||[];
 const positions=new Map();
 for(let i=1;i<values.length;i++)if(values[i]?.[0])positions.set(values[i][0],i+1);
 const updates=[],newRows=[];
 for(const record of records){
  const base=serialize(table,record),stamp=record.updatedAt||record.createdAt||new Date().toISOString();
  const row=[...base,...Array(Math.max(0,headers.length-2-base.length)).fill(""),"false",stamp];
  const line=positions.get(record.id);
  if(line){
   const remote=values[line-1]||[];
   const remoteDeleted=String(remote.at(-2)||"").toLowerCase()==="true";
   const remoteStamp=remote.at(-1)||"";
   if(remoteStamp>stamp||(remoteDeleted&&remoteStamp===stamp))continue;
   updates.push({range:`${name}!A${line}:${col(headers.length)}${line}`,values:[row]});
  }else newRows.push(row);
 }
 if(newRows.length){
  const start=Math.max(2,values.length+1),end=start+newRows.length-1;
  updates.push({range:`${name}!A${start}:${col(headers.length)}${end}`,values:newRows});
 }
 if(updates.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,{method:"POST",body:JSON.stringify({valueInputOption:"RAW",data:updates})});
}
export async function initializeWorkbookData(spreadsheetId,repository){
 await ensureDataTabs(spreadsheetId);
 const tables=["students","studentEnrollments","attendance","events","registrations","graduations","debts","payments","schedules","meta","settings"];
 const snapshots=await Promise.all(tables.map(async t=>(await repository.all(t)).filter(record=>shouldSyncRecord(t,record))));
 let count=0;
 for(let i=0;i<tables.length;i++){count+=snapshots[i].length;await initializeTable(spreadsheetId,tables[i],snapshots[i]);}
 await seedInitial(spreadsheetId,repository);
 return {sheets:Object.keys(SHEET_HEADERS).length,records:count+MODALITIES.length+CLASS_TYPES.length};
}
async function migrateLegacyLog(spreadsheetId){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 if(!(book.sheets||[]).some(s=>s.properties.title==="Registos"))return 0;
 const result=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${enc("Registos!A1:F")}`);
 const latest=new Map();
 for(const row of (result.values||[]).slice(1)){
  const [table,id,stamp,deleted,payload]=row;
  if(!id||!SHEET_FOR[table])continue;
  let parsed=null;
  try{parsed=payload?JSON.parse(payload):null;}catch{continue;}
  latest.set(table+":"+id,{table,recordId:id,updatedAt:stamp||"",operation:String(deleted).toLowerCase()==="true"?"delete":"put",payload:parsed});
 }
 let migrated=0;
 for(const item of latest.values()){
  if(!shouldSyncRecord(item.table,item.payload||{id:item.recordId}))continue;
  if(item.operation==="delete"||item.payload){await writeRecord(spreadsheetId,item.table,item);migrated++;}
 }
 return migrated;
}
export async function syncWorkbook(spreadsheetId,repository,{readOnly=false,incremental=false}={}){
 if(!incremental)await ensureDataTabs(spreadsheetId,{readOnly});
 if(!readOnly&&!incremental)await migrateLegacyLog(spreadsheetId);
 const pending=readOnly?[]:await repository.pendingChanges();
 for(const item of pending)if(shouldSyncRecord(item.table,item.payload||{id:item.recordId}))await writeRecord(spreadsheetId,item.table,item);
 const remoteByTable={};
 for(const [table,name] of Object.entries(SHEET_FOR)){
  const result=await readSheet(spreadsheetId,name),rows=result.values||[];
  remoteByTable[table]=rows.slice(1).filter(row=>row[0]).map(row=>({row,record:deserialize(table,row),deleted:isDeleted(row),updatedAt:updatedAt(row)})).filter(item=>shouldSyncRecord(table,item.record));
 }
 if(!readOnly){
  for(const [table,name] of Object.entries(SHEET_FOR)){
   const local=(await repository.all(table)).filter(record=>shouldSyncRecord(table,record)),localById=new Map(local.map(r=>[r.id,r]));
   const remoteById=new Map(remoteByTable[table].map(item=>[item.record.id,item]));
   for(const remote of remoteByTable[table]){
    const current=localById.get(remote.record.id);
    if(remote.deleted){
     if(current&&(remote.updatedAt||"")>=(current.updatedAt||current.createdAt||""))await repository.applySyncedDelete(table,remote.record.id);
     continue;
    }
    if(!current||remote.updatedAt>=(current.updatedAt||current.createdAt||""))await repository.applySyncedRecord(table,remote.record);
   }
   // A sincronização inicial recupera registos locais antigos. Nas seguintes,
   // apenas a fila de alterações locais é enviada para a folha.
   if(!incremental)for(const record of local){
    const remote=remoteById.get(record.id);
    const localStamp=record.updatedAt||record.createdAt||"";
    if(!remote||(remote.updatedAt||"")<localStamp){
     await writeRecord(spreadsheetId,table,{table,recordId:record.id,operation:"put",updatedAt:localStamp,payload:record});
    }
   }
  }
  // Only the initial/full sync prepares derived lookup tabs. Rebuilding
  // AlunoModalidade on every polling cycle would create needless writes and
  // could race with another device.
  if(!incremental)await seedInitial(spreadsheetId,repository);
  // Remove only the exact queue snapshot that was successfully reconciled.
  await repository.clearPendingChanges(pending);
 }else{
  for(const [table] of Object.entries(SHEET_FOR))for(const remote of remoteByTable[table]){
   if(remote.deleted)await repository.applySyncedDelete(table,remote.record.id);
   else await repository.applySyncedRecord(table,remote.record);
  }
 }
 return {count:Object.values(remoteByTable).reduce((n,rows)=>n+rows.length,0),url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}
