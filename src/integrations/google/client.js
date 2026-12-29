// Public OAuth client identifier for the Seichin Dojo web application.
export const GOOGLE_CLIENT_ID="808978476237-m9q8isea8vi0qbsa0lovd4njnlbstvou.apps.googleusercontent.com";
// Google Picker requires a browser API key and the numeric Cloud project number.
export const GOOGLE_API_KEY="AIzaSyD0hfYDIEV10PIOi4tl_vm6bTqyirg3W44";
export const GOOGLE_APP_ID="808978476237";
// drive.file limits Drive access to files created or explicitly opened by this app.
const SCOPES="openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";

export function googleConfigured(){return Boolean(GOOGLE_CLIENT_ID&&!GOOGLE_CLIENT_ID.startsWith("CONFIGURE_"));}
export function pickerConfigured(){return googleConfigured()&&GOOGLE_API_KEY&&!GOOGLE_API_KEY.startsWith("CONFIGURE_")&&GOOGLE_APP_ID&&!GOOGLE_APP_ID.startsWith("CONFIGURE_");}
export async function chooseSharedWorkbook(){
 if(!pickerConfigured())throw new Error("O seletor Google ainda não está ativado. Falta a configuração técnica única do projeto Google da aplicação.");
 await loadPicker();
 return new Promise((resolve,reject)=>{
  const picker=new window.google.picker.PickerBuilder()
   .addView(window.google.picker.ViewId.SPREADSHEETS)
   .setOAuthToken(accessToken).setDeveloperKey(GOOGLE_API_KEY).setAppId(GOOGLE_APP_ID)
   .setTitle("Escolhe a folha partilhada do Seichin Dojo")
   .setCallback(async data=>{
    if(data.action===window.google.picker.Action.CANCEL)return resolve(null);
    if(data.action!==window.google.picker.Action.PICKED)return;
    const file=data.docs?.[0];
    if(!file?.id)return reject(new Error("Não foi possível identificar a folha selecionada."));
    try{const info=await getFileAccess(file.id);resolve({spreadsheetId:file.id,name:file.name||"Seichin Dojo - Dados",ownerEmail:info.ownerEmail,accessRole:info.ownerEmail&&info.ownerEmail.toLowerCase()===(await googleUser()).email.toLowerCase()?"owner":info.canEdit?"writer":"reader",url:"https://docs.google.com/spreadsheets/d/"+file.id+"/edit"});}catch(error){reject(error);}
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
 return {id:data.id,name:data.name,folderId:data.parents?.[0]||"",canEdit:Boolean(data.capabilities?.canEdit),ownerEmail:data.owners?.[0]?.emailAddress||""};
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
 const q=encodeURIComponent("name='Seichin Dojo' and mimeType='application/vnd.google-apps.folder' and trashed=false");
 const found=await api("https://www.googleapis.com/drive/v3/files?q="+q+"&fields=files(id,name)");
 let folder=found.files?.[0];
 if(!folder)folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo",mimeType:"application/vnd.google-apps.folder"})});
 const q2=encodeURIComponent("'"+folder.id+"' in parents and name='Seichin Dojo - Dados' and trashed=false");
 const existing=await api("https://www.googleapis.com/drive/v3/files?q="+q2+"&fields=files(id,name,mimeType)");
 let book=existing.files?.find(file=>file.mimeType==="application/vnd.google-apps.spreadsheet");
 if(!book)book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folder.id]})});
 const tabs={
  Alunos:["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","data_inscricao","apagado","sync_atualizado_em"],
  Modalidades:["id","nome","apagado","sync_atualizado_em"],
  AlunoModalidade:["id","aluno_id","modalidade_id","apagado","sync_atualizado_em"],
  TiposAula:["id","designacao","apagado","sync_atualizado_em"],
  Presencas:["id","aluno_id","modalidade_id","tipo_aula_id","data","apagado","sync_atualizado_em"],
  Eventos:["id","nome","tipo","modalidade_id","data","local","notas","apagado","sync_atualizado_em"],
  Inscricoes:["id","evento_id","aluno_id","presente","apagado","sync_atualizado_em"],
  Graduacoes:["id","aluno_id","modalidade_id","catalogo_graduacao_id","graduacao_texto","data","notas","apagado","sync_atualizado_em"],
  CatalogoGraduacoes:["id","modalidade_id","designacao","cor_base","meio_cinto","numero_tiras","ordem","apagado","sync_atualizado_em"],
  Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em","apagado","sync_atualizado_em"],
  Pagamentos:["id","aluno_id","tipo","periodo","valor","nota","data","apagado","sync_atualizado_em"],
  Horarios:["id","dia","hora","modalidade_id","tipo_aula_id","nome_turma","instrutor_texto","apagado","sync_atualizado_em"],
  Configuracoes:["id","valor","apagado","sync_atualizado_em"],
  Metadados:["id","valor","apagado","sync_atualizado_em"]
 }
 const meta=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 const titles=new Set((meta.sheets||[]).map(sheet=>sheet.properties.title));
 const requests=Object.keys(tabs).filter(title=>!titles.has(title)).map(title=>({addSheet:{properties:{title}}}));
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 for(const [title,headers] of Object.entries(tabs)){
  if(titles.has(title))continue;
  const last=String.fromCharCode(64+headers.length);
  const range=encodeURIComponent(title+"!A1:"+last+"1");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/${range}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[headers]})});
 }
 return {folderId:folder.id,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}
