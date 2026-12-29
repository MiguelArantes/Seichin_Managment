import {SHEET_HEADERS} from "./schema.js";
// Public OAuth client identifier for the Seichin Dojo web application.
export const GOOGLE_CLIENT_ID="808978476237-m9q8isea8vi0qbsa0lovd4njnlbstvou.apps.googleusercontent.com";
// Google Picker requires a browser API key and the numeric Cloud project number.
export const GOOGLE_API_KEY="AIzaSyD0hfYDIEV10PlOi4tl_vm6bTqyirg3W44";
export const GOOGLE_APP_ID="808978476237";
// drive.file limits Drive access to files created or explicitly opened by this app.
const SCOPES="openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";

export function googleConfigured(){return Boolean(GOOGLE_CLIENT_ID&&!GOOGLE_CLIENT_ID.startsWith("CONFIGURE_"));}
export function pickerConfigured(){return googleConfigured()&&GOOGLE_API_KEY&&!GOOGLE_API_KEY.startsWith("CONFIGURE_")&&GOOGLE_APP_ID&&!GOOGLE_APP_ID.startsWith("CONFIGURE_");}
export async function chooseSharedWorkbook(savedFolderId=""){
 if(!pickerConfigured())throw new Error("O seletor Google ainda não está ativado. Falta a configuração técnica única do projeto Google da aplicação.");
 await loadPicker();
 // Na primeira associação, o utilizador escolhe a pasta partilhada do dojo.
 // Nas seguintes, reutilizamos o ID guardado e abrimos diretamente nessa pasta.
 const folderId=savedFolderId||await chooseDojoFolder();
 if(!folderId)return null;
 return new Promise((resolve,reject)=>{
  const view=new window.google.picker.DocsView(window.google.picker.ViewId.SPREADSHEETS).setParent(folderId);
  const picker=new window.google.picker.PickerBuilder()
   .addView(view)
   .setOAuthToken(accessToken).setDeveloperKey(GOOGLE_API_KEY).setAppId(GOOGLE_APP_ID)
   .setTitle("Escolhe a folha Seichin Dojo - Dados")
   .setCallback(async data=>{
    if(data.action===window.google.picker.Action.CANCEL)return resolve(null);
    if(data.action!==window.google.picker.Action.PICKED)return;
    const file=data.docs?.[0];
    if(!file?.id)return reject(new Error("Não foi possível identificar a folha selecionada."));
    try{
     const info=await getFileAccess(file.id);
     if(!info.parents?.includes(folderId))throw new Error("A folha selecionada não pertence à pasta Seichin Dojo escolhida.");
     if(info.name!=="Seichin Dojo - Dados")throw new Error("Seleciona a folha 'Seichin Dojo - Dados' dentro da pasta Seichin Dojo.");
     const user=await googleUser();
     resolve({spreadsheetId:file.id,folderId,name:info.name,ownerEmail:info.ownerEmail,accessRole:info.ownerEmail&&info.ownerEmail.toLowerCase()===user.email.toLowerCase()?"owner":info.canEdit?"writer":"reader",url:"https://docs.google.com/spreadsheets/d/"+file.id+"/edit"});
    }catch(error){reject(error);}
   }).build();
  picker.setVisible(true);
 });
}
async function chooseDojoFolder(){
 return new Promise((resolve,reject)=>{
  const view=new window.google.picker.DocsView(window.google.picker.ViewId.FOLDERS).setSelectFolderEnabled(true);
  const picker=new window.google.picker.PickerBuilder()
   .addView(view).setSelectFolderEnabled(true)
   .setOAuthToken(accessToken).setDeveloperKey(GOOGLE_API_KEY).setAppId(GOOGLE_APP_ID)
   .setTitle("Escolhe a pasta partilhada Seichin Dojo")
   .setCallback(async data=>{
    if(data.action===window.google.picker.Action.CANCEL)return resolve(null);
    if(data.action!==window.google.picker.Action.PICKED)return;
    const folder=data.docs?.[0];
    if(!folder?.id)return reject(new Error("Não foi possível identificar a pasta selecionada."));
    try{
     const info=await api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folder.id)+"?fields=id,name,mimeType&supportsAllDrives=true");
     if(info.mimeType!=="application/vnd.google-apps.folder"||info.name!=="Seichin Dojo")throw new Error("Seleciona a pasta chamada 'Seichin Dojo'.");
     resolve(info.id);
    }catch(error){reject(error);}
   }).build();
  picker.setVisible(true);
 });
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
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions?sendNotificationEmail=true&fields=id,emailAddress,role,type",{method:"POST",body:JSON.stringify({type:"user",role,emailAddress:email})});
}
export async function revokeFolderAccess(folderId,permissionId){
 return api("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(folderId)+"/permissions/"+encodeURIComponent(permissionId)+"?supportsAllDrives=true",{method:"DELETE"});
}
export async function api(url,options={},retry=true){
 if(!accessToken)throw new Error("É necessário ligar a conta Google para sincronizar.");
 const response=await fetch(url,{...options,headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(response.status===401&&retry){await signInGoogle("");return api(url,options,false);}
 if(!response.ok)throw new Error(data.error?.message||"Não foi possível comunicar com o Google.");
 return data;
}
export async function findOrCreateDojoWorkbook(){
 // Primeiro procurar a folha pelo nome em todo o Drive. A existência da folha
 // tem prioridade sobre a pasta: nunca criar outra só por estar fora da pasta esperada.
 const bookQuery=encodeURIComponent("name='Seichin Dojo - Dados' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
 const booksResult=await api("https://www.googleapis.com/drive/v3/files?q="+bookQuery+"&pageSize=100&fields=files(id,name,mimeType,parents)");
 const books=booksResult.files||[];
 if(books.length>1)throw new Error("Encontrei mais do que uma folha chamada 'Seichin Dojo - Dados'. Para evitar escolher ou criar a folha errada, a criação foi interrompida. É necessário identificar a folha oficial.");
 let folderId=books[0]?.parents?.[0]||"";
 let book=books[0];
 if(!book){
  const folderQuery=encodeURIComponent("name='Seichin Dojo' and mimeType='application/vnd.google-apps.folder' and trashed=false");
  const foldersResult=await api("https://www.googleapis.com/drive/v3/files?q="+folderQuery+"&pageSize=100&fields=files(id,name,mimeType)");
  const folders=foldersResult.files||[];
  if(folders.length>1)throw new Error("Encontrei várias pastas chamadas 'Seichin Dojo'. Para evitar criar uma estrutura duplicada, a criação foi interrompida.");
  let folder=folders[0];
  if(!folder)folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo",mimeType:"application/vnd.google-apps.folder"})});
  folderId=folder.id;
  book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folderId]})});
 }
 const tabs=SHEET_HEADERS;
 const meta=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 const titles=new Set((meta.sheets||[]).map(sheet=>sheet.properties.title));
 const requests=Object.keys(tabs).filter(title=>!titles.has(title)).map(title=>({addSheet:{properties:{title}}}));
 // Reuse the initial empty Google tab as the dojo overview instead of leaving "Sheet1".
 const overview=meta.sheets?.find(sheet=>sheet.properties.title==="Dojo");
 const defaultTab=meta.sheets?.find(sheet=>["Sheet1","Página1","Folha1"].includes(sheet.properties.title));
 if(!overview&&defaultTab)requests.push({updateSheetProperties:{properties:{sheetId:defaultTab.properties.sheetId,title:"Dojo"},fields:"title"}});
 else if(!overview)requests.push({addSheet:{properties:{title:"Dojo",index:0}}});
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 for(const [title,headers] of Object.entries(tabs)){
  if(titles.has(title))continue;
  const last=String.fromCharCode(64+headers.length);
  const range=encodeURIComponent(title+"!A1:"+last+"1");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/${range}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[headers]})});
 }
 // The first tab is a human-readable cover sheet; access roles come from Drive permissions.
 const access=await api(`https://www.googleapis.com/drive/v3/files/${book.id}/permissions?fields=permissions(emailAddress,role,type,displayName)`);
 const permissions=(access.permissions||[]).filter(p=>p.type==="user"&&p.emailAddress);
 const rows=[
  ["SEICHIN DOJO",""],
  ["Nome do dojo","Seichin Dojo"],
  ["Proprietário",permissions.find(p=>p.role==="owner")?.emailAddress||""],
  ["",""],
  ["UTILIZADORES COM ACESSO",""],
  ["Email","Nível de acesso"],
  ...permissions.map(p=>[p.emailAddress,p.role==="owner"?"Proprietário":p.role==="writer"?"Pode editar":p.role==="reader"?"Consulta":p.role])
 ];
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/Dojo!A1:B${rows.length}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:rows})});
 return {folderId,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}
