// Public OAuth client identifier for the Seichin Dojo web application.
export const GOOGLE_CLIENT_ID="CONFIGURE_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com";
// drive.file limits Drive access to files created or explicitly opened by this app.
const SCOPES="openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";

export function googleConfigured(){return Boolean(GOOGLE_CLIENT_ID&&!GOOGLE_CLIENT_ID.startsWith("CONFIGURE_"));}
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
 const tabs={Alunos:["id","nome","nascimento","telefone1","telefone2","email1","email2","modalidades","turmas","mensalidade","anuidade","estado","associacao","federacao","criado_em","atualizado_em"],Graduacoes:["id","aluno_id","modalidade","cinto","data","notas"],Horarios:["id","dia_semana","hora","modalidade","faixa_etaria","ativo"],Presencas:["id","aluno_id","modalidade","data","turma_id","presente"],Eventos:["id","tipo","nome","data_inicio","data_fim","local","notas"],Inscricoes:["id","evento_id","aluno_id","inscrito","presente","notas"],Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em"],Pagamentos:["id","aluno_id","tipo","periodo","valor","data","notas"],Configuracoes:["chave","valor"],Metadados:["schema_version","folder_id","spreadsheet_id","created_at"],Registos:["tabela","id","atualizado_em","apagado","dados","event_id"]};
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
