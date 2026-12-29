// Add the Web OAuth Client ID from the Seichin Dojo Google project.
export const GOOGLE_CLIENT_ID="CONFIGURE_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com";
const SCOPES="https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets";
let tokenClient,accessToken="";
export function googleConfigured(){return !GOOGLE_CLIENT_ID.startsWith("CONFIGURE_");}
export function initGoogle(onToken){
 if(!googleConfigured())throw new Error("A ligação à conta Google ainda não está disponível. Tenta novamente mais tarde.");
 if(!window.google?.accounts?.oauth2)throw new Error("Não foi possível iniciar a ligação Google.");
 tokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPES,callback:r=>{if(r.error)throw new Error(r.error);accessToken=r.access_token;onToken?.(accessToken);}});
}
export function signInGoogle(prompt="consent"){return new Promise((resolve,reject)=>{if(!googleConfigured())return reject(new Error("A ligação à conta Google ainda não está configurada."));if(!tokenClient)initGoogle();tokenClient.callback=r=>{if(r.error)return reject(new Error(r.error));accessToken=r.access_token;resolve(accessToken);};tokenClient.requestAccessToken({prompt});});}
export function token(){return accessToken;}
export async function api(url,options={}){
 if(!accessToken)throw new Error("Liga primeiro a tua conta Google.");
 const response=await fetch(url,{...options,headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error?.message||"Não foi possível comunicar com o Google.");return data;
}
export async function findOrCreateDojoWorkbook(){
 const q=encodeURIComponent("name='Seichin Dojo' and mimeType='application/vnd.google-apps.folder' and trashed=false");
 const found=await api("https://www.googleapis.com/drive/v3/files?q="+q+"&fields=files(id,name)");
 let folder=found.files?.[0];if(!folder)folder=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo",mimeType:"application/vnd.google-apps.folder"})});
 const q2=encodeURIComponent("'"+folder.id+"' in parents and name='Seichin Dojo - Dados' and trashed=false");
 const existing=await api("https://www.googleapis.com/drive/v3/files?q="+q2+"&fields=files(id,name,mimeType)");
 let book=existing.files?.find(f=>f.mimeType==="application/vnd.google-apps.spreadsheet");
 if(!book)book=await api("https://www.googleapis.com/drive/v3/files",{method:"POST",body:JSON.stringify({name:"Seichin Dojo - Dados",mimeType:"application/vnd.google-apps.spreadsheet",parents:[folder.id]})});
 const tabs={Alunos:["id","nome","nascimento","telefone1","telefone2","email1","email2","modalidades","turmas","mensalidade","anuidade","estado","associacao","federacao","criado_em","atualizado_em"],Graduacoes:["id","aluno_id","modalidade","cinto","data","notas"],Horarios:["id","dia_semana","hora","modalidade","faixa_etaria","ativo"],Presencas:["id","aluno_id","modalidade","data","turma_id","presente"],Eventos:["id","tipo","nome","data_inicio","data_fim","local","notas"],Inscricoes:["id","evento_id","aluno_id","inscrito","presente","notas"],Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em"],Pagamentos:["id","aluno_id","tipo","periodo","valor","data","notas"],Configuracoes:["chave","valor"],Metadados:["schema_version","folder_id","spreadsheet_id","created_at"],Registos:["tabela","id","atualizado_em","apagado","dados"]};
 const meta=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 const titles=new Set((meta.sheets||[]).map(s=>s.properties.title));
 const requests=Object.keys(tabs).filter(title=>!titles.has(title)).map(title=>({addSheet:{properties:{title}}}));
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 const after=await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}?fields=sheets.properties`);
 for(const [title,headers] of Object.entries(tabs)){if(title==="Registos"&&(after.sheets||[]).some(s=>s.properties.title===title))continue;const range=encodeURIComponent(title+"!A1:"+String.fromCharCode(64+headers.length)+"1");await api(`https://sheets.googleapis.com/v4/spreadsheets/${book.id}/values/${range}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[headers]})});}
 return {folderId:folder.id,spreadsheetId:book.id,url:"https://docs.google.com/spreadsheets/d/"+book.id+"/edit"};
}
export async function syncWorkbook(spreadsheetId,repository){
 const range=encodeURIComponent("Registos!A1:E");
 let remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`);
 const rows=remote.values||[];
 if(!rows.length){await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[["tabela","id","atualizado_em","apagado","dados"]]})});}
 const remoteMap=new Map();
 for(const row of rows.slice(1)){if(row.length<4)continue;const [table,id,updatedAt,deleted,payload]=row;remoteMap.set(table+":"+id,{table,id,updatedAt,deleted:deleted==="true",payload:payload?JSON.parse(payload):null});}
 const localMap=new Map();
 for(const table of repository.TABLES){for(const record of await repository.all(table))localMap.set(table+":"+record.id,{table,id:record.id,updatedAt:record.updatedAt||record.createdAt||"",deleted:false,payload:record});}
 const queue=await repository.pendingChanges();
 const queueMap=new Map(queue.map(item=>[item.table+":"+item.recordId,item]));
 const merged=new Map(remoteMap);
 const keys=new Set([...remoteMap.keys(),...localMap.keys(),...queueMap.keys()]);
 for(const key of keys){
  const local=localMap.get(key),remoteRow=remoteMap.get(key),pending=queueMap.get(key);
  if(pending&&(!remoteRow||pending.updatedAt>=remoteRow.updatedAt)){
   merged.set(key,{table:pending.table,id:pending.recordId,updatedAt:pending.updatedAt,deleted:pending.operation==="delete",payload:pending.payload||null});continue;
  }
  if(!remoteRow&&local){merged.set(key,{...local});continue;}
  if(remoteRow&&(!local||remoteRow.updatedAt>local.updatedAt)){
   if(remoteRow.deleted)await repository.applySyncedDelete(remoteRow.table,remoteRow.id);
   else if(remoteRow.payload)await repository.applySyncedRecord(remoteRow.table,remoteRow.payload);
   continue;
  }
  if(local&&(!remoteRow||local.updatedAt>remoteRow.updatedAt))merged.set(key,{...local});
 }
 const output=[["tabela","id","atualizado_em","apagado","dados"],...Array.from(merged.values()).sort((a,b)=>a.table.localeCompare(b.table)||a.id.localeCompare(b.id)).map(row=>[row.table,row.id,row.updatedAt,row.deleted?"true":"false",row.payload?JSON.stringify(row.payload):""])];
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A:E:clear`,{method:"POST",body:"{}"});
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:output})});
 await repository.clearPendingChanges();
 return {count:output.length-1,url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}