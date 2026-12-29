import {api} from "./client.js";
export async function syncWorkbook(spreadsheetId,repository){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 if(!(book.sheets||[]).some(sheet=>sheet.properties.title==="Registos")){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{addSheet:{properties:{title:"Registos"}}}]})});
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[["tabela","id","atualizado_em","apagado","dados"]]})});
 }
 const range=encodeURIComponent("Registos!A1:E");
 const remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`);
 const remoteMap=new Map();
 for(const row of (remote.values||[]).slice(1)){if(row.length<4)continue;const [table,id,updatedAt,deleted,payload]=row;let parsed=null;try{parsed=payload?JSON.parse(payload):null;}catch{continue;}remoteMap.set(table+":"+id,{table,id,updatedAt,deleted:deleted==="true",payload:parsed});}
 const localMap=new Map();for(const table of repository.TABLES)for(const record of await repository.all(table))localMap.set(table+":"+record.id,{table,id:record.id,updatedAt:record.updatedAt||record.createdAt||"",deleted:false,payload:record});
 const queue=await repository.pendingChanges(),queueMap=new Map(queue.map(item=>[item.table+":"+item.recordId,item]));const merged=new Map(remoteMap),keys=new Set([...remoteMap.keys(),...localMap.keys(),...queueMap.keys()]);
 for(const key of keys){const local=localMap.get(key),remoteRow=remoteMap.get(key),pending=queueMap.get(key);if(pending&&(!remoteRow||pending.updatedAt>=remoteRow.updatedAt)){merged.set(key,{table:pending.table,id:pending.recordId,updatedAt:pending.updatedAt,deleted:pending.operation==="delete",payload:pending.payload||null});continue;}if(!remoteRow&&local){merged.set(key,local);continue;}if(remoteRow&&(!local||remoteRow.updatedAt>local.updatedAt)){if(remoteRow.deleted)await repository.applySyncedDelete(remoteRow.table,remoteRow.id);else if(remoteRow.payload)await repository.applySyncedRecord(remoteRow.table,remoteRow.payload);continue;}if(local&&(!remoteRow||local.updatedAt>remoteRow.updatedAt))merged.set(key,local);}
 const output=[["tabela","id","atualizado_em","apagado","dados"],...Array.from(merged.values()).sort((a,b)=>a.table.localeCompare(b.table)||a.id.localeCompare(b.id)).map(row=>[row.table,row.id,row.updatedAt,row.deleted?"true":"false",row.payload?JSON.stringify(row.payload):""])];
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A:E:clear`,{method:"POST",body:"{}"});
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:output})});await repository.clearPendingChanges(queue);return {count:output.length-1,url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}