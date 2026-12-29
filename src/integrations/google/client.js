import {SHEET_HEADERS} from "./schema.js";
// Public OAuth client identifier for the Seichin Dojo web application.
export const GOOGLE_CLIENT_ID="808978476237-m9q8isea8vi0qbsa0lovd4njnlbstvou.apps.googleusercontent.com";
// Google Picker requires a browser API key and the numeric Cloud project number.
export const GOOGLE_API_KEY="AIzaSyD0hfYDIEV10PlOi4tl_vm6bTqyirg3W44";
export const GOOGLE_APP_ID="808978476237";
// drive.file limits Drive access to files created or explicitly opened by this app.
const SCOPES="openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";

export function googleConfigured(){return Boolean(GOOGLE_CLIENT_ID&&!GOOGLE_CLIENT_ID.startsWith("CONFIGURE_"));}
export function pickerConfigured(){return googleConfigured()&&GOOGLE_API_KEY&&!GOOGLE_API_KEY.startsWith("CONFIGURE_")&&GOOGLE_APP_ID&&!GOOGLE_APP_ID.startsWith("CONFIGURE_");}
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
async function loadPicker(){
 if(window.google?.picker)return;
 await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://apis.google.com/js/api.js";script.onload=()=>window.gapi.load("picker",{callback:resolve,onerror:()=>reject(new Error("Não foi possível carregar o seletor Google."))});script.onerror=()=>reject(new Error("Não foi possível carregar o seletor Google."));document.head.append(script);});
}
export function initGoogle(onToken){
 if(!googleConfigured())throw new Error("A ligação Google ainda não está preparada.");
 if(!window.google?.accounts?.oauth2)throw new Error("Não foi possível iniciar a ligação Google.");
 tokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPES,callback:response=>{
  if(response.error)throw new Error(response.error);
  accessToken=response.access_token;
  onToken?.(accessToken);
 }});
}
export function signInGoogle(prompt="consent"){
 return new Promise((resolve,reject)=>{
  if(!googleConfigured())return reject(new Error("A ligação Google ainda não está configurada."));
  if(!tokenClient)initGoogle();
  tokenClient.callback=response=>{
   if(response.error)return reject(new Error(response.error));
   accessToken=response.access_token;
   resolve(accessToken);
  };
  tokenClient.requestAccessToken({prompt});
 });
}
export function token(){return accessToken;}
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
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,role,type,permissionDetails,inheritedFrom)&supportsAllDrives=true");
 const matches=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());
 const direct=matches.find(p=>!(p.permissionDetails||[]).some(d=>d.inherited)||!p.inheritedFrom);
 if(direct){
  if(direct.role!==role)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(direct.id)+"?supportsAllDrives=true",{method:"PATCH",body:JSON.stringify({role})});
  return;
 }
 // Folder access is inherited by the spreadsheet; do not create a duplicate permission.
 if(matches.length)return;
 await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function removeSpreadsheetDirectAccess(spreadsheetId,email){
 const data=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions?fields=permissions(id,emailAddress,type,permissionDetails,inheritedFrom)&supportsAllDrives=true");
 const direct=(data.permissions||[]).filter(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase()&&!(p.permissionDetails||[]).some(d=>d.inherited)&&!p.inheritedFrom);
 for(const permission of direct)await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(spreadsheetId)+"/permissions/"+encodeURIComponent(permission.id)+"?supportsAllDrives=true",{method:"DELETE"});
}
export async function api(url,options={},retry=true){
 if(!accessToken)throw new Error("É necessário ligar a conta Google para sincronizar.");
 const response=await fetch(url,{...options,headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(response.status===401&&retry){await signInGoogle("");return api(url,options,false);}
 if(!response.ok)throw new Error(data.error?.message||"Não foi possível comunicar com o Google.");
 return data;
}
export async function findOrCreateDojoWorkbook(folderName="Seichin Dojo"){
 const cleanName=String(folderName||"").trim();
 if(!cleanName)throw new Error("Indica o nome do dojo.");
 const folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:cleanName,mimeType:"application/vnd.google-apps.folder"})});
 const book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folder.id]})});
 const tabs=SHEET_HEADERS;
 const meta=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 const titles=new Set((meta.sheets||[]).map(sheet=>sheet.properties.title));
 const requests=Object.keys(tabs).filter(title=>!titles.has(title)).map(title=>({addSheet:{properties:{title}}}));
 const overview=meta.sheets?.find(sheet=>sheet.properties.title==="Dojo");
 const defaultTab=meta.sheets?.find(sheet=>["Sheet1","Página1","Folha1"].includes(sheet.properties.title));
 if(!overview&&defaultTab)requests.push({updateSheetProperties:{properties:{sheetId:defaultTab.properties.sheetId,title:"Dojo"},fields:"title"}});
 else if(!overview)requests.push({addSheet:{properties:{title:"Dojo",index:0}}});
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 const values=Object.entries(tabs).filter(([title])=>!titles.has(title)).map(([title,headers])=>({range:title+"!A1:"+colLetter(headers.length)+"1",values:[headers]}));
 if(values.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values:batchUpdate`,{method:"POST",body:JSON.stringify({valueInputOption:"RAW",data:values})});
 const access=await api(`https://www.googleapis.com/drive/v3/files/${folder.id}/permissions?fields=permissions(emailAddress,role,type,displayName)`);
 const permissions=(access.permissions||[]).filter(p=>p.type==="user"&&p.emailAddress);
 const rows=[["SEICHIN DOJO",""],["Nome do dojo",cleanName],["Proprietário",permissions.find(p=>p.role==="owner")?.emailAddress||""],["",""],["UTILIZADORES COM ACESSO",""],["Email","Nível de acesso"],...permissions.map(p=>[p.emailAddress,p.role==="owner"?"Proprietário":p.role==="writer"?"Pode editar":p.role==="reader"?"Consulta":p.role])];
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/Dojo!A1:B${rows.length}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:rows})});
 return {folderId:folder.id,folderName:cleanName,folderUrl:"https://drive.google.com/drive/folders/"+folder.id,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}
function colLetter(n){let s="";while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
