import {api} from "./api.js";
export async function createSpreadsheetBackup(spreadsheetId,folderId,date){
 if(!spreadsheetId||!folderId)throw new Error("Não foi possível identificar a folha ou a pasta do dojo para criar o backup.");
 const stamp=String(date||"").slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(stamp))throw new Error("A data do backup é inválida.");
 const month=stamp.slice(0,7);
 const prefix="Seichin Dojo - Backup - "+month;
 const query=encodeURIComponent("'"+folderId+"' in parents and name contains '"+prefix+"' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
 const existing=await api("https://www.googleapis.com/drive/v3/files?q="+query+"&pageSize=100&fields=files(id,name,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true");
 if((existing.files||[]).length)return {created:false,name:existing.files[0].name,id:existing.files[0].id};
 const name="Seichin Dojo - Backup - "+stamp;
 const copy=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/copy?supportsAllDrives=true&fields=id,name,webViewLink",{method:"POST",body:JSON.stringify({name,parents:[folderId]})});
 if(!copy.id)throw new Error("O Google Drive não confirmou a criação da cópia de segurança.");
 return {created:true,name:copy.name||name,id:copy.id,url:copy.webViewLink||("https://docs.google.com/spreadsheets/d/"+copy.id+"/edit")};
}

export async function listSpreadsheetBackups(folderId){
 if(!folderId)return [];
 const query=encodeURIComponent("'"+folderId+"' in parents and name contains 'Seichin Dojo - Backup -' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
 const result=await api("https://www.googleapis.com/drive/v3/files?q="+query+"&pageSize=100&orderBy=name desc&fields=files(id,name,mimeType,modifiedTime,webViewLink,parents)&supportsAllDrives=true&includeItemsFromAllDrives=true");
 return (result.files||[]).filter(file=>(file.parents||[]).includes(folderId));
}
export async function deleteSpreadsheetBackup(fileId,folderId){
 const file=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?fields=id,name,mimeType,parents&supportsAllDrives=true");
 if(file.mimeType!=="application/vnd.google-apps.spreadsheet"||!(file.parents||[]).includes(folderId)||!String(file.name||"").startsWith("Seichin Dojo - Backup - "))throw new Error("A cópia selecionada não é um backup válido desta pasta.");
 await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?supportsAllDrives=true",{method:"DELETE"});
}
export async function promoteSpreadsheetBackup(backupId,spreadsheetId,folderId,date){
 const [backup,original]=await Promise.all([
  api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(backupId)+"?fields=id,name,mimeType,parents&supportsAllDrives=true"),
  api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"?fields=id,name,mimeType,parents&supportsAllDrives=true")
 ]);
 const inFolder=file=>file.mimeType==="application/vnd.google-apps.spreadsheet"&&(file.parents||[]).includes(folderId);
 if(!inFolder(backup)||!String(backup.name||"").startsWith("Seichin Dojo - Backup - "))throw new Error("A cópia selecionada não é um backup válido desta pasta.");
 if(!inFolder(original)||original.name!=="Seichin Dojo - Dados")throw new Error("Não foi possível confirmar a folha principal atual.");
 const stamp=String(date||"").slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(stamp))throw new Error("A data da mudança é inválida.");
 const oldName="Seichin Dojo - Dados - OLD - "+stamp;
 await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({name:oldName})});
 try{
  await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(backupId)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({name:"Seichin Dojo - Dados"})});
 }catch(error){
  try{await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({name:"Seichin Dojo - Dados"})});}catch(rollback){console.error("Não foi possível repor o nome da folha principal",rollback);}
  throw error;
 }
 return {spreadsheetId:backupId,oldSpreadsheetId:spreadsheetId,oldName,url:"https://docs.google.com/spreadsheets/d/"+backupId+"/edit"};
}