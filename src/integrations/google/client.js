// Configure the OAuth 2.0 Web Client ID in this file after creating the Google Cloud project.
export const GOOGLE_CLIENT_ID = "CONFIGURE_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com";
const SCOPES="https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";
export function googleConfigured(){return !GOOGLE_CLIENT_ID.startsWith("CONFIGURE_");}
export function initGoogle(onToken){
 if(!googleConfigured())throw new Error("Falta configurar o Google OAuth Client ID em src/integrations/google/client.js.");
 if(!window.google?.accounts?.oauth2)throw new Error("A biblioteca Google Identity Services não foi carregada.");
 tokenClient=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPES,callback:r=>{if(r.error)throw new Error(r.error);accessToken=r.access_token;onToken?.(accessToken);}});
}
export function signInGoogle(){return new Promise((resolve,reject)=>{if(!googleConfigured())return reject(new Error("Falta configurar o Google OAuth Client ID em src/integrations/google/client.js."));if(!tokenClient)initGoogle();tokenClient.callback=r=>{if(r.error)return reject(new Error(r.error));accessToken=r.access_token;resolve(accessToken);};tokenClient.requestAccessToken({prompt:"consent"});});}
export function token(){return accessToken;}
export async function api(url,options={}){
 if(!accessToken)throw new Error("Inicia sessão Google primeiro.");
 const r=await fetch(url,{...options,headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json",...(options.headers||{})}});
 const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error?.message||"Erro na API Google.");return data;
}
export async function findOrCreateDojoWorkbook(){
 const q=encodeURIComponent("name='Seichin Dojo' and mimeType='application/vnd.google-apps.folder' and trashed=false");
 const found=await api("https://www.googleapis.com/drive/v3/files?q="+q+"&fields=files(id,name)");
 let folder=found.files?.[0];if(!folder)folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo",mimeType:"application/vnd.google-apps.folder"})});
 const q2=encodeURIComponent("'"+folder.id+"' in parents and name='Seichin Dojo - Dados' and trashed=false");
 const existing=await api("https://www.googleapis.com/drive/v3/files?q="+q2+"&fields=files(id,name,mimeType)");
 let book=existing.files?.find(f=>f.mimeType==="application/vnd.google-apps.spreadsheet");
 if(!book)book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folder.id]})});
 const tabs={
  Alunos:["id","nome","nascimento","telefone1","telefone2","email1","email2","modalidades","turmas","mensalidade","anuidade","estado","associacao","federacao","criado_em","atualizado_em"],
  Graduacoes:["id","aluno_id","modalidade","cinto","data","notas"],
  Horarios:["id","dia_semana","hora","modalidade","faixa_etaria","ativo"],
  Presencas:["id","aluno_id","modalidade","data","turma_id","presente"],
  Eventos:["id","tipo","nome","data_inicio","data_fim","local","notas"],
  Inscricoes:["id","evento_id","aluno_id","inscrito","presente","notas"],
  Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em"],
  Pagamentos:["id","aluno_id","tipo","periodo","valor","data","notas"],
  Configuracoes:["chave","valor"],
  Metadados:["schema_version","folder_id","spreadsheet_id","created_at"]
 };
 const meta=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 const existingTitles=new Set((meta.sheets||[]).map(s=>s.properties.title));
 const requests=[];
 for(const [title,headers] of Object.entries(tabs)){
  if(!existingTitles.has(title))requests.push({addSheet:{properties:{title}}});
 }
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 const after=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 for(const [title,headers] of Object.entries(tabs)){
  const sheet=(after.sheets||[]).find(s=>s.properties.title===title);
  const range=encodeURIComponent(title+"!A1:"+String.fromCharCode(64+headers.length)+"1");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/${range}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[headers]})});
 }
 return {folderId:folder.id,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}
