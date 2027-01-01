import {ensureDataTabs} from "./workbook-schema.js";
import {api} from "./api.js";
import {getFileAccess,getFolderAccess,googleUser} from "./drive-permissions.js";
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

