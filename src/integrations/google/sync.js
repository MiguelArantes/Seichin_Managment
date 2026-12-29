import {api} from "./client.js";

const HEADERS=["tabela","id","atualizado_em","apagado","dados","event_id"];
const RANGE=encodeURIComponent("Registos!A1:F");
const rowKey=row=>row.table+":"+row.id;
const eventId=item=>item.changeId||item.id+":"+item.updatedAt+":"+item.operation;
const toRow=item=>[item.table,item.recordId,item.updatedAt,item.operation==="delete"?"true":"false",item.payload?JSON.stringify(item.payload):"",eventId(item)];

function parseRows(values){
 const latest=new Map();
 for(const row of (values||[]).slice(1)){
  if(row.length<4)continue;
  const [table,id,updatedAt,deleted,payload,sourceEventId]=row;
  if(!table||!id)continue;
  let parsed=null;
  try{parsed=payload?JSON.parse(payload):null;}catch{continue;}
  const item={table,id,updatedAt:updatedAt||"",deleted:deleted==="true",payload:parsed,eventId:sourceEventId||""};
  // The last appended event is the latest server-accepted change for this record.
  latest.set(rowKey(item),item);
 }
 return latest;
}

async function ensureLog(spreadsheetId,readOnly=false){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 if(!(book.sheets||[]).some(sheet=>sheet.properties.title==="Registos")){
  if(readOnly)throw new Error("A folha partilhada ainda não tem o registo de sincronização. Pede ao proprietário para concluir a configuração.");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{addSheet:{properties:{title:"Registos"}}}]})});
 }
 const result=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:F1`);
 if(!result.values?.length){
  if(readOnly)throw new Error("O registo de sincronização ainda não foi inicializado pelo proprietário.");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[HEADERS]})});
 }else if(!result.values[0][5]&&!readOnly){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!F1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[["event_id"]]})});
 }
}

export async function syncWorkbook(spreadsheetId,repository,{readOnly=false}={}){
 await ensureLog(spreadsheetId,readOnly);
 const queue=readOnly?[]:await repository.pendingChanges();
 if(queue.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:queue.map(toRow)})});
 }
 let remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${RANGE}`);
 let remoteMap=parseRows(remote.values);
 const localMap=new Map();
 for(const table of repository.TABLES){
  for(const record of await repository.all(table)){
   localMap.set(table+":"+record.id,{table,id:record.id,updatedAt:record.updatedAt||record.createdAt||"",deleted:false,payload:record,eventId:""});
  }
 }
 // Reconcile legacy/local records that exist without a pending queue entry.
 const recovery=[];
 if(!readOnly)for(const [key,local] of localMap){
  const remoteRow=remoteMap.get(key);
  if(!remoteRow||local.updatedAt>remoteRow.updatedAt){
   recovery.push({id:"recovery:"+key,changeId:"recovery:"+key+":"+local.updatedAt,table:local.table,recordId:local.id,updatedAt:local.updatedAt,operation:"put",payload:local.payload});
  }
 }
 if(recovery.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:recovery.map(toRow)})});
  remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${RANGE}`);
  remoteMap=parseRows(remote.values);
 }
 for(const [key,remoteRow] of remoteMap){
  const local=localMap.get(key);
  if(readOnly||!local||remoteRow.updatedAt>local.updatedAt||(remoteRow.updatedAt===local.updatedAt&&remoteRow.eventId>(local.eventId||""))){
   if(remoteRow.deleted)await repository.applySyncedDelete(remoteRow.table,remoteRow.id);
   else if(remoteRow.payload)await repository.applySyncedRecord(remoteRow.table,remoteRow.payload);
  }
 }
 if(!readOnly)await repository.clearPendingChanges(queue);
 return {count:remoteMap.size,url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}
