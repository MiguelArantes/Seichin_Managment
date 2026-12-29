import {api} from "./client.js";

const HEADERS=["tabela","id","atualizado_em","apagado","dados","event_id"];
const RANGE=encodeURIComponent("Registos!A1:F");
const rowKey=row=>row.table+":"+row.id;
const eventId=item=>item.id+":"+item.updatedAt+":"+item.operation;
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
  const key=rowKey(item),previous=latest.get(key);
  if(!previous||item.updatedAt>previous.updatedAt||(item.updatedAt===previous.updatedAt&&item.eventId>previous.eventId))latest.set(key,item);
 }
 return latest;
}

async function ensureLog(spreadsheetId){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 if(!(book.sheets||[]).some(sheet=>sheet.properties.title==="Registos")){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{addSheet:{properties:{title:"Registos"}}}]})});
 }
 const result=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:F1`);
 if(!result.values?.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[HEADERS]})});
 }
}

export async function syncWorkbook(spreadsheetId,repository){
 await ensureLog(spreadsheetId);
 const queue=await repository.pendingChanges();
 if(queue.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:queue.map(toRow)})});
 }
 const remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${RANGE}`);
 const remoteMap=parseRows(remote.values);
 const localMap=new Map();
 for(const table of repository.TABLES){
  for(const record of await repository.all(table)){
   localMap.set(table+":"+record.id,{table,id:record.id,updatedAt:record.updatedAt||record.createdAt||"",deleted:false,payload:record,eventId:""});
  }
 }
 for(const [key,remoteRow] of remoteMap){
  const local=localMap.get(key);
  if(!local||remoteRow.updatedAt>local.updatedAt||(remoteRow.updatedAt===local.updatedAt&&remoteRow.eventId>(local.eventId||""))){
   if(remoteRow.deleted)await repository.applySyncedDelete(remoteRow.table,remoteRow.id);
   else if(remoteRow.payload)await repository.applySyncedRecord(remoteRow.table,remoteRow.payload);
  }
 }
 await repository.clearPendingChanges(queue);
 return {count:remoteMap.size,url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}
