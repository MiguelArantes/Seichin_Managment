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
  if(remoteStamp>stamp){
   if(JSON.stringify(remote.slice(0,headers.length-1))===JSON.stringify(row.slice(0,headers.length-1)))return false;
   const error=new Error("Conflito de sincronização em "+name+" ("+item.recordId+"). A versão partilhada é mais recente e contém dados diferentes. Os dados locais foram mantidos para revisão.");
   error.code="SYNC_CONFLICT";
   error.details={table,recordId:item.recordId,local:item,remote};
   throw error;
  }
  if(remoteStamp===stamp){
   if(JSON.stringify(remote.slice(0,headers.length))===JSON.stringify(row))return false;
   const error=new Error("Conflito de sincronização em "+name+" ("+item.recordId+"). Existem alterações diferentes com a mesma data. Os dados locais foram mantidos para revisão.");
   error.code="SYNC_CONFLICT";
   error.details={table,recordId:item.recordId,local:item,remote};
   throw error;
  }
  await api(sheetUrl(spreadsheetId,name,`A${line}:${end}${line}`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[row]})});
 }else{
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${enc(name+"!A:ZZ")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:[row]})});
 }
 const verified=await readSheet(spreadsheetId,name);
 const matches=(verified.values||[]).slice(1).filter(candidate=>candidate[0]===item.recordId);
 if(matches.length!==1||JSON.stringify(matches[0].slice(0,headers.length))!==JSON.stringify(row)){
  throw new Error("Não foi possível confirmar a gravação de "+name+" ("+item.recordId+"). A alteração local continua pendente; sincroniza novamente depois de verificar os dados.");
 }
}
async function seedInitial(spreadsheetId,repository){
 const students=await repository.all("students");
 const seed={Modalidades:MODALITIES.map(m=>[modalityId(m),m,"false",""]),TiposAula:CLASS_TYPES.map(t=>[classTypeId(t),t,"false",""]),AlunoModalidade:modalityRows(students)};
 for(const [name,rows] of Object.entries(seed)){
  const current=await readSheet(spreadsheetId,name);
  if(name==="AlunoModalidade"){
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
export async function syncWorkbook(spreadsheetId,repository,{readOnly=false,incremental=false,remoteAuthoritative=false}={}){
 if(!incremental)await ensureDataTabs(spreadsheetId,{readOnly});
 const pending=readOnly||remoteAuthoritative?[]:await repository.pendingChanges();
 for(const item of pending){
  if(!shouldSyncRecord(item.table,item.payload||{id:item.recordId}))continue;
  try{
   await writeRecord(spreadsheetId,item.table,item);
  }catch(error){
   if(error?.code==="SYNC_CONFLICT"){
    const details=error.details||{};
    await repository.put("meta",{id:"sync-conflict:"+details.table+":"+details.recordId,type:"sync-conflict",createdAt:new Date().toISOString(),...details});
    error.message+=" O conflito ficou guardado neste dispositivo para revisão.";
   }
   throw error;
  }
 }
 const remoteByTable={};
 for(const [table,name] of Object.entries(SHEET_FOR)){
  const result=await readSheet(spreadsheetId,name),rows=result.values||[];
  remoteByTable[table]=rows.slice(1).filter(row=>row[0]).map(row=>({row,record:deserialize(table,row),deleted:isDeleted(row),updatedAt:updatedAt(row)})).filter(item=>shouldSyncRecord(table,item.record));
 }
 if(remoteAuthoritative){
  await repository.replaceWithSyncedData(remoteByTable);
  if(!readOnly)await seedInitial(spreadsheetId,repository);
  return {count:Object.values(remoteByTable).reduce((n,rows)=>n+rows.length,0),url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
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
   if(!incremental)for(const record of local){
    const remote=remoteById.get(record.id);
    const localStamp=record.updatedAt||record.createdAt||"";
    if(!remote||(remote.updatedAt||"")<localStamp){
     await writeRecord(spreadsheetId,table,{table,recordId:record.id,operation:"put",updatedAt:localStamp,payload:record});
    }
   }
  }
  if(!incremental)await seedInitial(spreadsheetId,repository);
  await repository.clearPendingChanges(pending);
 }else{
  for(const [table] of Object.entries(SHEET_FOR))for(const remote of remoteByTable[table]){
   if(remote.deleted)await repository.applySyncedDelete(table,remote.record.id);
   else await repository.applySyncedRecord(table,remote.record);
  }
 }
 return {count:Object.values(remoteByTable).reduce((n,rows)=>n+rows.length,0),url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}

export async function resolveSyncConflict(repository,conflictId,choice){
 const conflict=await repository.get("meta",conflictId);
 if(!conflict||conflict.type!=="sync-conflict")throw new Error("Este conflito já não está disponível.");
 const {table,recordId,local,remote}=conflict;
 if(!table||!recordId||!local||!Array.isArray(remote))throw new Error("Os dados do conflito estão incompletos.");
 if(choice==="local"){
  await repository.requeuePendingChange(local);
 }else if(choice==="remote"){
  if(isDeleted(remote))await repository.applySyncedDelete(table,recordId);
  else{
   const record=deserialize(table,remote);
   if(!record)throw new Error("Não foi possível ler a versão partilhada.");
   await repository.applySyncedRecord(table,record);
  }
  await repository.discardPendingChange(table,recordId);
 }else throw new Error("Escolhe a versão local ou a versão partilhada.");
 await repository.deleteLocalMeta(conflictId);
 return {table,recordId,choice};
}
