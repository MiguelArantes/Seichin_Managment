import {SHEET_HEADERS} from "./schema.js";
import {ensureDataTabs} from "./workbook-schema.js";
import {api} from "./api.js";
export function extractFolderId(value){
 const input=String(value||"").trim();
 // Aceita o link normal de uma pasta, um link com o parâmetro id ou o ID isolado.
 const match=input.match(/\/folders\/([a-zA-Z0-9_-]+)/)||input.match(/[?&]id=([a-zA-Z0-9_-]+)/)||input.match(/^([a-zA-Z0-9_-]+)$/);
 if(!match)throw new Error("Cola o link de uma pasta válida do Google Drive.");
 return match[1];
}
export async function findWorkbookInFolder(folderLink){
 const folderId=extractFolderId(folderLink);
 const folder=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"?fields=id,name,mimeType&supportsAllDrives=true");
 if(folder.mimeType!=="application/vnd.google-apps.folder")throw new Error("O link não corresponde a uma pasta do Google Drive.");
 const q=encodeURIComponent("'"+folderId+"' in parents and name='Seichin Dojo - Dados' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
 const result=await api("https://www.googleapis.com/drive/v3/files?q="+q+"&pageSize=20&fields=files(id,name,mimeType,parents)&supportsAllDrives=true&includeItemsFromAllDrives=true");
 const files=result.files||[];
 if(files.length===0)throw new Error("Não encontrei a folha de dados dentro desta pasta. Confirma que escolheste a pasta certa.");
 if(files.length>1)throw new Error("Esta pasta tem mais do que uma folha de dados. É necessário corrigir a pasta antes de a associar.");
 const [info,folderAccess]=await Promise.all([getFileAccess(files[0].id),getFolderAccess(folderId)]);
 const user=await googleUser();
 const canEdit=info.canEdit||folderAccess.canEdit;
 return {spreadsheetId:info.id,folderId,name:folder.name,ownerEmail:info.ownerEmail||folderAccess.ownerEmail,accessRole:(info.ownerEmail||folderAccess.ownerEmail)&&(info.ownerEmail||folderAccess.ownerEmail).toLowerCase()===user.email.toLowerCase()?"owner":canEdit?"writer":"reader",url:"https://docs.google.com/spreadsheets/d/"+info.id+"/edit"};
}
export async function googleUser(){
 const data=await api("https://www.googleapis.com/oauth2/v3/userinfo");
 if(!data.email)throw new Error("A Google não devolveu o email da conta.");
 return {email:data.email,name:data.name||""};
}
export async function getFolderOwnerEmail(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"?fields=owners(emailAddress)&supportsAllDrives=true");
 return data.owners?.[0]?.emailAddress||"";
}
export async function getFileAccess(fileId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(fileId)+"?fields=id,name,mimeType,parents,capabilities(canEdit),owners(emailAddress)&supportsAllDrives=true");
 if(data.mimeType!=="application/vnd.google-apps.spreadsheet")throw new Error("Seleciona a folha Google Sheets do Seichin Dojo.");
 return {id:data.id,name:data.name,parents:data.parents||[],folderId:data.parents?.[0]||"",canEdit:Boolean(data.capabilities?.canEdit),ownerEmail:data.owners?.[0]?.emailAddress||""};
}
export async function getFolderAccess(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"?fields=id,name,capabilities(canEdit),owners(emailAddress)&supportsAllDrives=true");
 return {canEdit:Boolean(data.capabilities?.canEdit),ownerEmail:data.owners?.[0]?.emailAddress||""};
}
export async function listFolderPermissions(folderId){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions?fields=permissions(id,emailAddress,role,type,displayName)&supportsAllDrives=true");
 return data.permissions||[];
}
export async function grantFolderAccess(folderId,email,role){
 if(!["reader","writer"].includes(role))throw new Error("Permissão inválida.");
 const data=await listFolderPermissions(folderId);
 const existing=(data||[]).find(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());
 if(existing){
  if(existing.role!==role)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions/"+encodeURIComponent(existing.id)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({role})});
  return {...existing,role};
 }
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function revokeFolderAccess(folderId,permissionId){
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions/"+encodeURIComponent(permissionId)+"?supportsAllDrives=true",{method:"DELETE"});
}
export async function alignSpreadsheetAccess(spreadsheetId,email,role){
 if(!["reader","writer"].includes(role))throw new Error("Permissão inválida.");
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,role,type,permissionDetails)&supportsAllDrives=true");
 const matches=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());
 const direct=matches.find(p=>!(p.permissionDetails||[]).some(d=>d.inherited));
 if(direct){
  if(direct.role!==role)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(direct.id)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({role})});
  return;
 }
 // Folder access is inherited by the spreadsheet; do not create a duplicate permission.
 if(matches.length)return;
 await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function removeSpreadsheetDirectAccess(spreadsheetId,email){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,type,permissionDetails)&supportsAllDrives=true");
 const direct=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase()&&!(p.permissionDetails||[]).some(d=>d.inherited));
 for(const permission of direct)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(permission.id)+"?supportsAllDrives=true",{method:"DELETE"});
}
const driveQueryValue=value=>String(value||"").replace(/\\/g,"\\\\").replace(/'/g,"\\'");
async function findUniqueDriveFile(query,label){
 const result=await api("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent(query)+"&pageSize=100&fields=files(id,name,mimeType,parents)&supportsAllDrives=true&includeItemsFromAllDrives=true");
 const files=result.files||[];
 if(files.length>1)throw new Error("Encontrei mais do que "+(label==="pasta"?"uma pasta":"uma folha")+" com este nome. Corrige os duplicados no Google Drive antes de continuar.");
 return files[0]||null;
}
async function ensureDojoOverview(spreadsheetId,dojoName){
 const meta=await api("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(spreadsheetId)+"?fields=sheets.properties");
 const sheets=meta.sheets||[];
 let overview=sheets.find(sheet=>sheet.properties.title==="Dojo");
 if(!overview){
  const defaultTab=sheets.find(sheet=>["Sheet1","Página1","Folha1"].includes(sheet.properties.title));
  if(defaultTab){
   await api("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(spreadsheetId)+":batchUpdate",{method:"POST",body:JSON.stringify({requests:[{updateSheetProperties:{properties:{sheetId:defaultTab.properties.sheetId,title:"Dojo"},fields:"title"}}]})});
  }else{
   await api("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(spreadsheetId)+":batchUpdate",{method:"POST",body:JSON.stringify({requests:[{addSheet:{properties:{title:"Dojo",index:0}}}]})});
  }
 }
 const access=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(emailAddress,role,type)");
 const permissions=(access.permissions||[]).filter(p=>p.type==="user"&&p.emailAddress);
 const rows=[["SEICHIN DOJO",""],["Nome do dojo",dojoName],["Proprietário",permissions.find(p=>p.role==="owner")?.emailAddress||""],["",""],["UTILIZADORES COM ACESSO",""],["Email","Nível de acesso"],...permissions.map(p=>[p.emailAddress,p.role==="owner"?"Proprietário":p.role==="writer"?"Pode editar":p.role==="reader"?"Consulta":p.role])];
 await api("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(spreadsheetId)+"/values/Dojo!A1:B"+rows.length+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:rows})});
}
export async function findOrCreateDojoWorkbook(folderName="Seichin Dojo"){
 const cleanName=String(folderName||"").trim();
 if(!cleanName)throw new Error("Indica o nome do dojo.");
 const safeName=driveQueryValue(cleanName);
 let folder=await findUniqueDriveFile("name='"+safeName+"' and mimeType='application/vnd.google-apps.folder' and trashed=false","pasta");
 if(!folder)folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:cleanName,mimeType:"application/vnd.google-apps.folder"})});
 const folderId=folder.id;
 const bookQuery="'"+driveQueryValue(folderId)+"' in parents and name='Seichin Dojo - Dados' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
 let book=await findUniqueDriveFile(bookQuery,"folha");
 if(!book)book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folderId]})});
 if(!book?.id)throw new Error("O Google Drive não confirmou a criação da folha de dados.");
 await ensureDataTabs(book.id);
 await ensureDojoOverview(book.id,cleanName);
 return {folderId,folderName:cleanName,folderUrl:"https://drive.google.com/drive/folders/"+folderId,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}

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
function colLetter(n){let s="";while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
