import {api} from "./client.js";

const HEADERS=["tabela","id","atualizado_em","apagado","dados","event_id"];
const RANGE=encodeURIComponent("Registos!A1:F");
const rowKey=row=>row.table+":"+row.id;
const eventId=item=>item.changeId||item.id+":"+item.updatedAt+":"+item.operation;
const toRow=item=>[item.table,item.recordId,item.updatedAt,item.operation==="delete"?"true":"false",item.payload?JSON.stringify(item.payload):"",eventId(item)];


const modalityId=name=>"mod-"+String(name||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-");
const classTypeId=label=>"tipo-"+String(label||"").replace(/[^0-9a-zA-Z]+/g,"-").toLowerCase();
const MODALITIES=["Karate","Jiu-Jitsu","Defesa Pessoal"];
const CLASS_TYPES=["3–5","6–8","9–12","13–17","18+","13+","Todos"];
const SHEET_HEADERS={
 Alunos:["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em"],
 Modalidades:["id","nome"],AlunoModalidade:["id","aluno_id","modalidade_id"],TiposAula:["id","designacao"],
 Presencas:["id","aluno_id","modalidade_id","tipo_aula_id","data"],
 Eventos:["id","nome","tipo","modalidade_id","data","local","notas"],
 Inscricoes:["id","evento_id","aluno_id","presente"],
 Graduacoes:["id","aluno_id","modalidade_id","catalogo_graduacao_id","graduacao_texto","data","notas"],
 CatalogoGraduacoes:["id","modalidade_id","designacao","cor_base","meio_cinto","numero_tiras","ordem"],
 Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em"],
 Pagamentos:["id","aluno_id","tipo","periodo","valor","nota","data"],
 Horarios:["id","dia","hora","modalidade_id","tipo_aula_id","nome_turma","instrutor_texto"],
 Configuracoes:["id","valor"],Metadados:["id","valor"],Registos:HEADERS
};
async function ensureDataTabs(spreadsheetId){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 const existing=new Map((book.sheets||[]).map(s=>[s.properties.title,s.properties]));
 const requests=Object.keys(SHEET_HEADERS).filter(name=>!existing.has(name)).map(title=>({addSheet:{properties:{title}}}));
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  const current=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(name+"!A1:Z1")}`);
  if(!current.values?.length){
   await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(name+"!A1")}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[headers]})});
  }else if(JSON.stringify(current.values[0])!==JSON.stringify(headers)){
   throw new Error(`A folha "${name}" já existe com uma estrutura antiga ou diferente. Os dados foram preservados; é necessária uma migração assistida antes de a reutilizar.`);
  }
 }
}
async function seedSheet(spreadsheetId,name,rows){
 if(!rows.length)return;
 const range=encodeURIComponent(name+"!A2");
 const current=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(name+"!A2:Z")}`);
 if(current.values?.length)return;
 await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:rows})});
}
export async function initializeWorkbookData(spreadsheetId,repository){
 await ensureDataTabs(spreadsheetId);
 const read=async table=>repository.all(table);
 const [students,attendance,events,registrations,graduations,debts,payments,schedules,settings,meta]=await Promise.all(["students","attendance","events","registrations","graduations","debts","payments","schedules","settings","meta"].map(read));
 const rows={
  Modalidades:MODALITIES.map(m=>[modalityId(m),m]),
  TiposAula:CLASS_TYPES.map(t=>[classTypeId(t),t]),
  Alunos:students.map(s=>[s.id,s.name||"",s.birthDate||"",s.status||"active",s.phone1||"",s.phone2||"",s.email1||"",s.email2||"",Number(s.monthlyFee)||0,Number(s.annualFee)||0,s.notes||"",s.createdAt||"",s.updatedAt||""]),
  AlunoModalidade:students.flatMap(s=>(s.modalities||[]).map(m=>[`sm-${s.id}-${modalityId(m)}`,s.id,modalityId(m)])),
  Presencas:attendance.map(a=>[a.id,a.studentId,modalityId(a.modality),classTypeId(a.group),a.date||""]),
  Eventos:events.map(e=>[e.id,e.name||"",e.type||"",modalityId(e.modality),e.date||"",e.location||"",e.notes||""]),
  Inscricoes:registrations.map(r=>[r.id,r.eventId,r.studentId,r.present===true]),
  Graduacoes:graduations.map(g=>[g.id,g.studentId,modalityId(g.modality),"",g.belt||"",g.date||"",g.notes||""]),
  CatalogoGraduacoes:[],
  Dividas:debts.map(d=>[d.id,d.studentId,d.kind||"",d.period||"",Number(d.amount)||0,Number(d.paid)||0,d.status||"",d.createdAt||""]),
  Pagamentos:payments.map(p=>[p.id,p.studentId,p.kind||"",p.period||"",Number(p.amount)||0,p.note||"",p.date||""]),
  Horarios:schedules.map(s=>[s.id,s.day||"",s.time||"",modalityId(s.modality),classTypeId(s.group),s.name||"",s.teacher||""]),
  Configuracoes:settings.map(x=>[x.id,JSON.stringify(x)]),
  Metadados:meta.map(x=>[x.id,JSON.stringify(x)])
 };
 for(const [name,data] of Object.entries(rows))await seedSheet(spreadsheetId,name,data);
 return {sheets:Object.keys(SHEET_HEADERS).length,records:Object.values(rows).reduce((n,a)=>n+a.length,0)};
}

function parseRows(values){
 const latest=new Map();
 for(const row of (values||[]).slice(1)){
  if(row.length<4)continue;
  const [table,id,updatedAt,deleted,payload,sourceEventId]=row;
  if(!table||!id)continue;
  let parsed=null;
  try{parsed=payload?JSON.parse(payload):null;}catch{continue;}
  const item={table,id,updatedAt:updatedAt||"",deleted:deleted==="true",payload:parsed,eventId:sourceEventId||""};
  // The last appended event is the latest server-accepted change for this record.
  latest.set(rowKey(item),item);
 }
 return latest;
}

async function ensureLog(spreadsheetId,readOnly=false){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 if(!(book.sheets||[]).some(sheet=>sheet.properties.title==="Registos")){
  if(readOnly)throw new Error("A folha partilhada ainda não tem o registo de sincronização. Pede ao proprietário para concluir a configuração.");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{addSheet:{properties:{title:"Registos"}}}]})});
 }
 const result=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:F1`);
 if(!result.values?.length){
  if(readOnly)throw new Error("O registo de sincronização ainda não foi inicializado pelo proprietário.");
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[HEADERS]})});
 }else if(!result.values[0][5]&&!readOnly){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!F1?valueInputOption=RAW`,{method:"PUT",body:JSON.stringify({values:[["event_id"]]})});
 }
}

export async function syncWorkbook(spreadsheetId,repository,{readOnly=false}={}){
 await ensureLog(spreadsheetId,readOnly);
 const queue=readOnly?[]:await repository.pendingChanges();
 if(queue.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:queue.map(toRow)})});
 }
 let remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${RANGE}`);
 let remoteMap=parseRows(remote.values);
 const localMap=new Map();
 for(const table of repository.TABLES){
  for(const record of await repository.all(table)){
   localMap.set(table+":"+record.id,{table,id:record.id,updatedAt:record.updatedAt||record.createdAt||"",deleted:false,payload:record,eventId:""});
  }
 }
 // Reconcile legacy/local records that exist without a pending queue entry.
 const recovery=[];
 if(!readOnly)for(const [key,local] of localMap){
  const remoteRow=remoteMap.get(key);
  if(!remoteRow||local.updatedAt>remoteRow.updatedAt){
   recovery.push({id:"recovery:"+key,changeId:"recovery:"+key+":"+local.updatedAt,table:local.table,recordId:local.id,updatedAt:local.updatedAt,operation:"put",payload:local.payload});
  }
 }
 if(recovery.length){
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Registos!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,{method:"POST",body:JSON.stringify({values:recovery.map(toRow)})});
  remote=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${RANGE}`);
  remoteMap=parseRows(remote.values);
 }
 for(const [key,remoteRow] of remoteMap){
  const local=localMap.get(key);
  if(readOnly||!local||remoteRow.updatedAt>local.updatedAt||(remoteRow.updatedAt===local.updatedAt&&remoteRow.eventId>(local.eventId||""))){
   if(remoteRow.deleted)await repository.applySyncedDelete(remoteRow.table,remoteRow.id);
   else if(remoteRow.payload)await repository.applySyncedRecord(remoteRow.table,remoteRow.payload);
  }
 }
 if(!readOnly)await repository.clearPendingChanges(queue);
 return {count:remoteMap.size,url:"https://docs.google.com/spreadsheets/d/"+spreadsheetId+"/edit"};
}
