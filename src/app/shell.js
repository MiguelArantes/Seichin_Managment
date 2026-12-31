import * as db from "../data/repository.js";
import {escapeHtml as esc,today,localDate} from "./utils.js";
import {MODALITIES,AGE_GROUPS,ageGroup,ageOn,money,datePT,dashboardData,generateMissingDebts,createMonthlyDebts,createAnnualDebts,applyPayment,graduationAlerts,birthdays,recordGraduation,saveSchedule,registerEnrollmentEvent} from "../domain/dojo.js";
import {googleConfigured,signInGoogle,findOrCreateDojoWorkbook,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,grantFolderAccess,revokeFolderAccess,alignSpreadsheetAccess,removeSpreadsheetDirectAccess,findWorkbookInFolder} from "../integrations/google/client.js";
import {syncWorkbook,initializeWorkbookData} from "../integrations/google/sync.js";

let current="dashboard",googleReady=false,googleToken="",syncBusy=false,syncTimer=null,attendanceStudents=[],attendanceSchedules=[],attendanceSelectedSchedule="";
const $=(s,r=document)=>r.querySelector(s);
async function maybeCreateScheduledBackup(){const settings=await db.get("meta","backup-settings");const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));const now=localDate();if(now.day<dueDay)return null;const id=`${now.year}-${String(now.month).padStart(2,"0")}`;if(await db.getAutomaticBackup(id))return null;const created=await db.createAutomaticBackup(id);return created;}
import {nav,navIcon} from "./navigation.js";
import {studentsView} from "./views/students.js";
import {birthdaysView} from "./views/birthdays.js";
import {enrollmentsView} from "./views/enrollments.js";
import {financeView} from "./views/finance.js";
import {eventsView} from "./views/events.js";
import {graduationsView} from "./views/graduations.js";
import {schedulesView} from "./views/schedules.js";
import {managementView} from "./views/management.js";
import {bindStudentFilters} from "./views/bind-students.js";
import {bindFinanceFilters} from "./views/bind-finance.js";
import {bindScheduleHandlers} from "./views/bind-schedules.js";
import {bindAttendanceHandlers} from "./views/bind-attendance.js";
import {bindEventHandlers} from "./views/bind-events.js";
import {bindGraduationFilters} from "./views/bind-graduations.js";
import {bindFinanceHandlers} from "./views/bind-finance-handlers.js";
window.setInterval(()=>{if(document.visibilityState==="visible")runSync({incremental:true});checkDebtGeneration();},45000);
let lastDebtGenerationDay="";
async function checkDebtGeneration(){const day=today();if(day===lastDebtGenerationDay)return;lastDebtGenerationDay=day;try{await generateMissingDebts(new Date());}catch(error){console.error("Não foi possível gerar as dívidas automaticamente.",error);}}
async function runSync({incremental=false}={}){if(syncBusy||!googleToken||!navigator.onLine)return;syncBusy=true;const label=$("#sync-state");if(label)label.textContent="A guardar…";try{let meta=await db.get("meta","google");if(!meta?.spreadsheetId)throw new Error("Liga a conta e escolhe a folha partilhada do dojo na área Definições.");const user=await googleUser();const access=await getFileAccess(meta.spreadsheetId);if(access.folderId)meta.folderId=access.folderId;const folderAccess=meta.folderId?await getFolderAccess(meta.folderId):{canEdit:false,ownerEmail:""};const ownerEmail=access.ownerEmail||folderAccess.ownerEmail;meta.currentUserEmail=user.email;meta.accessRole=ownerEmail&&ownerEmail.toLowerCase()===user.email.toLowerCase()?"owner":access.canEdit||folderAccess.canEdit?"writer":"reader";if(ownerEmail)meta.ownerEmail=ownerEmail;await db.put("meta",meta);const result=await syncWorkbook(meta.spreadsheetId,db,{readOnly:meta.accessRole==="reader",incremental});const pending=(await db.pendingChanges()).length;const automaticBackup=pending===0?await maybeCreateScheduledBackup():null;const hasPending=pending>0;const status=$("#sync-status");if(status)status.textContent=automaticBackup?"Sincronização concluída. Backup automático guardado neste dispositivo.":meta.accessRole==="reader"&&hasPending?"Modo de consulta. Há alterações locais pendentes; pede ao proprietário acesso de escrita para as sincronizar.":"Os teus dados estão atualizados.";const link=$("#sheet-link");if(link){link.href=result.url;link.classList.remove("hidden");}const top=$("#sync-state");if(top)top.textContent="Tudo atualizado";const root=$("#app");if(root)await render(root);}catch(error){const status=$("#sync-status");if(status){console.error("Falha ao atualizar dados",error);status.textContent=/quota|rate limit|429/i.test(error?.message||"")?"Estamos a atualizar muitos dados ao mesmo tempo. Tenta novamente dentro de um minuto.":(error?.message||"Não foi possível atualizar os dados. Tenta novamente.");}const top=$("#sync-state");if(top)top.textContent="Por sincronizar";}finally{syncBusy=false;}}
function layout(content){
 return `<div class="app"><header class="topbar"><div class="brand-lockup"><img class="dojo-logo" src="./assets/seichin-logo.webp" alt="Logótipo Seichin Dojo"><div class="brand-title">Seichin <em>Dojo</em></div></div><div class="top-actions"><span class="sync-state" id="sync-state">Pronto</span></div></header>${db.DEMO_MODE?'<div class="demo-banner">AMBIENTE DE TESTE · Base de dados local isolada. Não associes uma folha de produção.</div>':""}<main class="content">${content}</main><footer>Seichin Dojo · Os dados ficam disponíveis offline e sincronizam com o Google Drive quando a ligação está ativa.</footer><nav class="nav nav-bottom" aria-label="Navegação principal">${nav.map(([id,label])=>`<button type="button" data-nav="${id}" class="${current===id?"active":""}" aria-label="${label}" title="${label}">${navIcon(id)}</button>`).join("")}</nav></div>`;
}
async function render(root){
 let content="";
 if(current==="dashboard")content=await dashboardView();
 if(current==="students")content=await studentsView();
 if(current==="birthdays")content=await birthdaysView();
  if(current==="enrollments")content=await enrollmentsView();
 if(current==="attendance")content=await attendanceView();
 if(current==="finance")content=await financeView();
 if(current==="events")content=await eventsView();
 if(current==="graduations")content=await graduationsView();
 if(current==="schedules")content=await schedulesView();
 if(current==="management")content=await managementView({db,googleToken,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,esc});
 root.innerHTML=layout(content);bind(root);const access=await db.get("meta","google");if(access?.accessRole==="reader"&&access?.spreadsheetId){root.querySelectorAll("form").forEach(form=>{form.querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=true);});root.querySelectorAll("[data-edit-student],[data-delete-student],[data-delete-schedule],[data-edit-schedule],[data-register-event],[data-toggle-registration],[data-annul-debt],[data-delete-debt],[data-edit-payment],#new-student,#new-event,#new-graduation,#generate-debts,#backup-import").forEach(control=>control.disabled=true);const note=document.createElement("p");note.className="hint";note.textContent="Modo só de leitura: podes consultar os dados, mas não os alterar.";root.querySelector("main.content")?.prepend(note);}
}
async function dashboardView(){
 const d=await dashboardData();
 const [alerts,bday,students,attendance]=await Promise.all([graduationAlerts(),birthdays(),db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("attendance")]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const recent=attendance.filter(a=>new Date(a.date+"T00:00:00")>=cutoff);
 const presentIds=new Set(recent.map(a=>a.studentId));
 const activeStudents=students.filter(s=>s.status!=="inactive");
 const presentCount=presentIds.size;
 const notices = "<section class=\"panel\"><h2>Aniversários próximos</h2>"+bday.slice(0,8).map(s=>"<article class=\"list-row\"><div><strong>"+esc(s.name)+"</strong><small>"+datePT(s.next.toISOString().slice(0,10))+"</small></div><strong>"+(s.days===0?"Hoje":s.days+" dias")+"</strong></article>").join("")+"</section><section class=\"panel\"><h2>Graduações a acompanhar · mais de 9 meses</h2>"+alerts.map(a=>"<article class=\"list-row\"><div><strong>"+esc(a.student.name)+"</strong><small>"+esc(a.modality)+" · Última graduação: "+datePT(a.lastDate)+"</small></div><strong>"+a.days+" dias</strong></article>").join("")+"</section>";
 const totalCard=`<article class="kpi"><div class="kpi-name">Total</div><div class="kpi-pair"><div><strong>${presentCount}</strong><small>Presentes</small></div><div><strong>${activeStudents.length}</strong><small>Ativos</small></div></div></article>`;
 const modalityCards=d.modalities.map(m=>`<article class="kpi"><div class="kpi-name">${m.name}</div><div class="kpi-pair"><div><strong>${m.active}</strong><small>Presentes</small></div><div><strong>${m.enrolled}</strong><small>Ativos</small></div></div></article>`).join("");
 const ageRanges=["3–5","6–8","9–12","13–17","18+"];
 const ageCards=ageRanges.map(range=>{
  const group=activeStudents.filter(s=>ageGroup(ageOn(today(),s.birthDate))===range);
  const groupIds=new Set(group.map(s=>s.id));
  const present=new Set(recent.filter(a=>groupIds.has(a.studentId)).map(a=>a.studentId));
  return `<article class="kpi"><div class="kpi-name">${range} anos</div><div class="kpi-pair"><div><strong>${present.size}</strong><small>Presentes</small></div><div><strong>${group.length}</strong><small>Ativos</small></div></div></article>`;
 }).join("");
 const over13=activeStudents.filter(s=>ageOn(today(),s.birthDate)>=13&&(s.modalities||[]).some(m=>m==="Jiu-Jitsu"||m==="Defesa Pessoal"));
 const over13Ids=new Set(over13.map(s=>s.id));
 const over13Present=new Set(recent.filter(a=>over13Ids.has(a.studentId)&&(a.modality==="Jiu-Jitsu"||a.modality==="Defesa Pessoal")).map(a=>a.studentId));
 const over13Card=`<article class="kpi"><div class="kpi-name">13+</div><div class="kpi-pair"><div><strong>${over13Present.size}</strong><small>Presentes</small></div><div><strong>${over13.length}</strong><small>Ativos</small></div></div></article>`;
 return `<div class="page-head"><div><p class="eyebrow">SEICHIN DOJO</p><h1>Resumo</h1></div><button class="button secondary" id="refresh">Atualizar</button></div><section class="kpi-grid">${totalCard}${modalityCards}</section><section class="kpi-grid age-kpi-grid">${ageCards}${over13Card}</section>${notices}`;
}
import {printDojoRoster,printEventRoster} from "./print.js";

function studentRow(s){return `<article class="list-row" data-name="${esc(s.name.toLowerCase())}" data-status="${s.status==="inactive"?"inactive":"active"}" data-modalities="${esc((s.modalities||[]).join("|"))}"><div><strong>${esc(s.name)}</strong><small>${(s.modalities||[]).map(esc).join(" · ")||"Sem modalidade"} · ${s.status==="inactive"?"Inativo":"Ativo"}</small></div><div class="row-actions"><button class="text-btn" data-view-student="${s.id}">Ficha</button><button class="text-btn" data-edit-student="${s.id}">Editar</button><button class="text-btn danger" data-delete-student="${s.id}">×</button></div></article>`;}
function attendanceStudentOptions(students,modality,scheduleId=""){
 const active=students.filter(s=>s.status!=="inactive");
 const regular=active.filter(s=>scheduleId?(s.classIds||[]).includes(scheduleId):(s.modalities||[]).includes(modality)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const other=active.filter(s=>!regular.some(r=>r.id===s.id)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const option=s=>`<label class="check"><input type="checkbox" name="studentIds" value="${esc(s.id)}"> ${esc(s.name)}</label>`;
 return `<div class="form-grid"><div><h3>Alunos habituais</h3>${regular.map(option).join("")||'<p class="empty">Sem alunos associados a esta modalidade.</p>'}</div><div><h3>Outros alunos</h3><p class="hint">Também podem frequentar esta turma.</p>${other.map(option).join("")||'<p class="empty">Sem outros alunos ativos.</p>'}</div></div>`;
}
async function attendanceView(){
 const [students,rows,schedules]=await Promise.all([db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("attendance"),db.all("schedules")]);
 attendanceStudents=students;attendanceSchedules=schedules;attendanceSelectedSchedule="";
 const active=students.filter(s=>s.status!=="inactive"),firstMod=MODALITIES[0];
 const dayNames=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
 const scheduleOptions=date=>{const day=dayNames[new Date(date+"T00:00:00").getDay()];return schedules.filter(s=>s.day===day).sort((a,b)=>a.time.localeCompare(b.time)).map(s=>`<option value="${esc(s.id)}">${esc(s.time)} · ${esc(s.modality)} · ${esc(s.group)} · ${esc(s.name||"Turma")}</option>`).join("");};
 return `<div class="page-head"><div><p class="eyebrow">TREINOS</p><h1>Presenças</h1></div><button class="button secondary" id="create-schedule-shortcut">+ Criar horário / turma</button></div>
 <form class="panel form-grid" id="attendance-form">
 <label>Data<input type="date" name="date" id="attendance-date" value="${today()}" required></label>
 <label>Horário / turma<select name="scheduleChoice" id="attendance-schedule"><option value="">Escolher manualmente · todas as turmas</option>${scheduleOptions(today())}</select></label>
 <label>Modalidade<select name="modality" id="attendance-modality">${MODALITIES.map(m=>`<option>${m}</option>`).join("")}</select></label>
 <label>Turma<select name="group">${AGE_GROUPS.map(m=>`<option>${m}</option>`).join("")}</select></label>
 
 <div class="span-all"><h2>Alunos presentes</h2><p class="hint">Seleciona os alunos. Podes marcar alunos de outras modalidades quando participam nesta aula.</p><div id="attendance-students">${attendanceStudentOptions(active,firstMod)}</div></div>
 <button class="button primary span-all" type="submit">Registar presenças selecionadas</button></form>
 <section class="panel"><h2>Registos recentes</h2>${rows.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50).map(a=>{const s=students.find(x=>x.id===a.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno removido")}</strong><small>${esc(a.modality)} · ${esc(a.group)}${a.scheduleId?" · "+esc(schedules.find(x=>x.id===a.scheduleId)?.name||"Horário associado"):""} · ${datePT(a.date)}</small></div></article>`;}).join("")||'<p class="empty">Ainda não há presenças.</p>'}</section>`;
}
function withButtonFeedback(button,action,{busy="A trabalhar…",status=null}={}){
 if(!button)return action();
 if(button.disabled)return;
 const original=button.textContent;
 button.disabled=true;button.setAttribute("aria-busy","true");button.textContent=busy;
 if(status)status.textContent=busy;
 try{return await action();}
 catch(error){if(status)status.textContent=error?.message||"Não foi possível concluir. Tenta novamente.";throw error;}
 finally{button.disabled=false;button.removeAttribute("aria-busy");button.textContent=original;}
}
function bind(root){
 root.querySelectorAll("[data-nav]").forEach(b=>b.onclick=async event=>{event.preventDefault();const scrollY=window.scrollY;current=b.dataset.nav;await render(root);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));window.scrollTo({top:scrollY,left:0,behavior:"instant"});});
 root.querySelectorAll("[data-go]").forEach(b=>b.onclick=async()=>{const scrollY=window.scrollY;current=b.dataset.go;await render(root);window.scrollTo(0,scrollY);});
 $("#refresh",root)?.addEventListener("click",()=>render(root));
 $("#new-student",root)?.addEventListener("click",()=>openStudent().catch(err=>alert(err.message)));
 bindStudentFilters(root);
 $("#print-students",root)?.addEventListener("click",async()=>{const students=(await db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted"))).filter(s=>s.status!=="deleted"),query=$("#student-search",root)?.value.toLowerCase()||"",modality=$("#student-modality-filter",root)?.value||"all",enrollment=$("#student-enrollment-filter",root)?.value||"active";const selected=students.filter(s=>s.status!=="deleted"&&(enrollment==="all"||(enrollment==="active"?s.status!=="inactive":s.status==="inactive"))&&String(s.name||"").toLowerCase().includes(query)&&(modality==="all"||(s.modalities||[]).includes(modality)));if(!selected.length){alert("Não existem alunos para incluir na lista.");return;}const now=new Date(),age=b=>{if(!b)return "—";const d=new Date(b+"T00:00:00");let n=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))n--;return Number.isFinite(n)?n:"—";};printDojoRoster("Lista de alunos","Relação de alunos do Seichin Dojo",selected.sort((a,b)=>a.name.localeCompare(b.name,"pt-PT")).map(s=>[s.name,age(s.birthDate),(s.modalities||[]).join(" · ")||"—",s.status==="inactive"?"Não inscrito":"Inscrito"]),["Nome do aluno","Idade","Modalidades","Inscrição"]);});
 root.querySelectorAll("[data-edit-student]").forEach(b=>b.onclick=async()=>{try{await openStudent(await db.get("students",b.dataset.editStudent));}catch(err){alert(err.message);}});
 root.querySelectorAll("[data-view-student]").forEach(b=>b.onclick=()=>openStudentProfile(b.dataset.viewStudent));
 $("[data-close-profile]",root)?.addEventListener("click",()=>$("#student-profile-dialog",root).close());
 $("#student-profile-content",root)?.addEventListener("click",async e=>{const button=e.target.closest("[data-profile-action]");if(!button)return;const id=button.dataset.studentId,action=button.dataset.profileAction;$("#student-profile-dialog",root).close();if(action==="edit"){await openStudent(await db.get("students",id));return;}if(action==="payment"){current="finance";await render(root);const form=$("#payment-form",root);if(form){form.elements.studentId.value=id;form.scrollIntoView({behavior:"smooth",block:"start"});}return;}if(action==="graduation"){current="graduations";await render(root);const form=$("#graduation-form",root);if(form)form.elements.studentId.value=id;$("#graduation-dialog",root)?.showModal();return;}if(action==="event"){current="events";render(root);}});
 root.querySelectorAll("[data-delete-student]").forEach(b=>b.onclick=async()=>{if(!confirm("Queres marcar este aluno como apagado? O histórico será mantido, mas o aluno deixará de aparecer na aplicação."))return;try{await withButtonFeedback(b,async()=>{const student=await db.get("students",b.dataset.deleteStudent);if(!student)throw new Error("Não foi possível encontrar este aluno.");await db.put("students",{...student,status:"deleted"});await render(root);},{busy:"A actualizar…"});}catch(err){console.error("Falha ao desactivar aluno",err);alert(err?.message||"Não foi possível actualizar o aluno. Tenta novamente.");}});
 $("#student-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f)),previous=d.id?await db.get("students",d.id):null;d.status=previous?.status||"active";d.modalities=[...f.querySelectorAll('[name="modalities"]:checked')].map(x=>x.value);d.classIds=[...f.querySelectorAll('[name="classIds"]:checked')].map(x=>x.value);d.monthlyFee=Number(d.monthlyFee);d.annualFee=Number(d.annualFee);if(!previous){d.createdAt=new Date().toISOString();d.enrollmentDate=today();}else if(previous.status==="inactive"&&d.status!=="inactive"){d.enrollmentDate=today();}else{d.createdAt=previous.createdAt;d.enrollmentDate=previous.enrollmentDate||previous.createdAt?.slice(0,10)||today();}const saved=await db.put("students",d);if(!previous){const year=String(new Date().getMonth()===11?new Date().getFullYear()+1:new Date().getFullYear());await db.put("studentEnrollments",{studentId:saved.id,eventType:"initial_enrollment",eventDate:today(),effectiveDate:today(),enrollmentYear:year,notes:"Registo inicial do aluno"});if(Number(saved.annualFee)>0)await db.put("debts",{studentId:saved.id,kind:"annual",period:year,amount:Number(saved.annualFee),paid:0,status:"open"});}$("#student-dialog",root).close();render(root);});
 $("#enrollment-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await registerEnrollmentEvent(Object.fromEntries(new FormData(e.currentTarget)));alert("Acontecimento de inscrição registado.");render(root);}catch(err){alert(err.message);}});
 $("#create-schedule-shortcut",root)?.addEventListener("click",()=>{current="schedules";render(root);});
 bindAttendanceHandlers(root,{db,attendanceStudentOptions,attendanceStudents,attendanceSchedules,getSelectedSchedule:()=>attendanceSelectedSchedule,setSelectedSchedule:value=>{attendanceSelectedSchedule=value;},esc,render});
 $("#generate-debts",root)?.addEventListener("click",async()=>{const n=await createMonthlyDebts();alert(n.length+" dívidas mensais criadas.");render(root);});
 bindFinanceFilters(root);
 bindGraduationFilters(root);
 bindFinanceHandlers(root,{render});
 $("#new-event",root)?.addEventListener("click",()=>$("#event-dialog",root).showModal());
 $("#new-graduation",root)?.addEventListener("click",()=>$("#graduation-dialog",root).showModal());
 $("#print-graduation-alerts",root)?.addEventListener("click",async()=>{const alerts=(await graduationAlerts()).filter(a=>a.student.status!=="inactive");if(!alerts.length){alert("Não existem alunos inscritos com graduações a acompanhar há mais de 9 meses.");return;}printDojoRoster("Graduações a acompanhar","Alunos inscritos · mais de 9 meses desde a última graduação",alerts.sort((a,b)=>a.student.name.localeCompare(b.student.name,"pt-PT")||a.modality.localeCompare(b.modality,"pt-PT")).map(a=>[a.student.name,a.modality,datePT(a.lastDate),a.days+" dias"]),["Nome do aluno","Modalidade","Última graduação","Tempo decorrido"]);});
 $("#graduation-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await recordGraduation(Object.fromEntries(new FormData(e.currentTarget)));$("#graduation-dialog",root).close();render(root);}catch(err){alert(err.message);}});
 bindScheduleHandlers(root);
 bindEventHandlers(root,{render});
 $("#google-login",root)?.addEventListener("click",async e=>{const button=e.currentTarget,status=$("#sync-status",root);try{await withButtonFeedback(button,async()=>{await loadGIS();await signInGoogle();googleToken="active";const signedIn=await googleUser();const saved=await db.get("meta","google");if(saved){saved.currentUserEmail=signedIn.email;await db.put("meta",saved);}if(status)status.textContent=saved?.spreadsheetId?"Conta ligada. A preparar sincronização…":"Conta ligada. Agora associa a pasta do dojo.";},{busy:"A ligar à Google…",status});await render(root);}catch(err){console.error("Falha na ligação Google",err);}});
 $("#associate-dojo",root)?.addEventListener("click",async e=>{const button=e.currentTarget,status=$("#sync-status",root),link=$("#dojo-folder-link",root)?.value.trim();if(!link){status.textContent="Cola o link da pasta do dojo.";$("#dojo-folder-link",root)?.focus();return;}try{await withButtonFeedback(button,async()=>{status.textContent="A verificar a pasta e a procurar a folha de dados…";const selected=await findWorkbookInFolder(link);status.textContent="Pasta encontrada. A confirmar as permissões…";const user=await googleUser();await db.put("meta",{id:"google",...selected,ownerEmail:selected.ownerEmail||"",currentUserEmail:user.email,accessRole:selected.accessRole,invalidSpreadsheet:false,connectedAt:new Date().toISOString()});googleToken="active";status.textContent="Dojo associado. A preparar a sincronização…";await runSync();},{busy:"A associar dojo…",status});}catch(err){console.error("Falha ao associar dojo",err);status.textContent=err?.message||"Não foi possível associar esta pasta. Tenta novamente.";}});
 $("#create-dojo-sheet",root)?.addEventListener("click",async e=>{if(!confirm("Vamos criar uma pasta nova para este dojo e preparar os respetivos dados. Continuar?"))return;const button=e.currentTarget,status=$("#sync-status",root),dojoName=$("#new-dojo-name",root)?.value.trim();if(!dojoName){status.textContent="Indica o nome da pasta do dojo.";return;}try{await withButtonFeedback(button,async()=>{status.textContent="A criar a pasta e a folha de dados…";const created=await findOrCreateDojoWorkbook(dojoName),user=await googleUser();status.textContent="A preparar folhas e a carregar os dados…";const initialized=await initializeWorkbookData(created.spreadsheetId,db);await db.put("meta",{id:"google",...created,ownerEmail:user.email,currentUserEmail:user.email,accessRole:"owner",invalidSpreadsheet:false,connectedAt:new Date().toISOString()});status.textContent=initialized.sheets+" folhas verificadas; "+initialized.records+" registos preparados. A sincronizar…";await runSync();},{busy:"A criar dojo…",status});}catch(err){status.textContent=err?.message||"Não foi possível criar o dojo.";}});

 $("#user-access-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,button=f.querySelector('button[type="submit"]'),values=Object.fromEntries(new FormData(f)),email=values.email.trim();try{await withButtonFeedback(button,async()=>{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||!meta.ownerEmail||user.email.toLowerCase()!==meta.ownerEmail.toLowerCase())throw new Error("Só o proprietário da folha pode gerir os acessos.");if(user.email.toLowerCase()===email.toLowerCase())throw new Error("A tua conta já é proprietária.");const folderId=meta.folderId||meta.spreadsheetId;if(values.role==="remove"){const permissions=await listFolderPermissions(folderId),target=permissions.find(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());if(target)await revokeFolderAccess(folderId,target.id);await removeSpreadsheetDirectAccess(meta.spreadsheetId,email);return;}await grantFolderAccess(folderId,email,values.role);await alignSpreadsheetAccess(meta.spreadsheetId,email,values.role);},{busy:values.role==="remove"?"A remover acesso…":"A actualizar acesso…"});alert(values.role==="remove"?"Acesso removido.": "Acesso actualizado. Se já existia, foi alterado sem criar uma entrada duplicada.");await render(root);}catch(err){alert("Não foi possível actualizar o acesso: "+err.message);}});
 root.querySelectorAll("[data-revoke-user]").forEach(b=>b.onclick=async()=>{if(!confirm("Remover o acesso deste utilizador à folha partilhada do dojo?"))return;try{await withButtonFeedback(b,async()=>{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||user.email.toLowerCase()!==String(meta.ownerEmail||"").toLowerCase())throw new Error("Só o proprietário pode remover acessos.");const currentPermissions=await listFolderPermissions(meta.folderId||meta.spreadsheetId);const target=currentPermissions.find(p=>p.id===b.dataset.revokeUser);if(!target?.emailAddress)throw new Error("Não foi possível identificar o utilizador.");await revokeFolderAccess(meta.folderId||meta.spreadsheetId,b.dataset.revokeUser);await removeSpreadsheetDirectAccess(meta.spreadsheetId,target.emailAddress);},{busy:"A remover…"});await render(root);}catch(err){alert("Não foi possível remover o acesso: "+err.message);}});
 $("#backup-settings-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const day=Number(new FormData(e.currentTarget).get("day"));if(!Number.isInteger(day)||day<1||day>28){alert("Escolhe um dia entre 1 e 28.");return;}await db.put("meta",{id:"backup-settings",day,updatedAt:new Date().toISOString()});alert("Dia do backup guardado.");render(root);});
 $("#load-demo-data",root)?.addEventListener("click",async()=>{if(!confirm("Carregar dados fictícios nesta base de dados de TESTE? Os dados operacionais actuais deste ambiente de teste serão substituídos. Confirma que não está ligada uma folha de produção."))return;try{const response=await fetch("./tests/fixtures/seichin-dojo-demo.json");if(!response.ok)throw new Error("Não foi possível carregar o ficheiro de demonstração.");const result=await db.importAll(await response.json());alert("Dataset carregado: "+result.records+" registos. Confirma que a folha associada, se existir, também é exclusiva de testes.");render(root);}catch(error){alert("Não foi possível carregar os dados: "+error.message);}});
 $("#backup-export",root)?.addEventListener("click",exportBackup);
 $("#backup-import",root)?.addEventListener("change",importBackup);
}
async function openStudentProfile(id){
 const [student,attendance,events,registrations,graduations,debts,payments,enrollments,schedules]=await Promise.all([db.get("students",id),db.all("attendance"),db.all("events"),db.all("registrations"),db.all("graduations"),db.all("debts"),db.all("payments"),db.all("studentEnrollments"),db.all("schedules")]);
 if(!student)return;
 const recentAttendance=attendance.filter(x=>x.studentId===id).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
 const eventRows=registrations.filter(x=>x.studentId===id).map(x=>({registration:x,event:events.find(e=>e.id===x.eventId)})).filter(x=>x.event);
 const studentGrads=graduations.filter(x=>x.studentId===id).sort((a,b)=>b.date.localeCompare(a.date));
 const studentDebts=debts.filter(x=>x.studentId===id).sort((a,b)=>b.period.localeCompare(a.period));
 const studentPayments=payments.filter(x=>x.studentId===id).sort((a,b)=>b.date.localeCompare(a.date));
 const studentEnrollments=enrollments.filter(x=>x.studentId===id).sort((a,b)=>(b.effectiveDate||"").localeCompare(a.effectiveDate||""));
 const section=(title,body)=>'<section class="profile-section"><h3>'+title+'</h3>'+body+'</section>';
 const lines=(items,fn,empty)=>items.length?items.map(fn).join(""):'<p class="empty">'+empty+'</p>';
 $("#student-profile-content").innerHTML='<div class="profile-summary"><strong>'+esc(student.name)+'</strong><p>'+esc((student.modalities||[]).join(" · ")||"Sem modalidade")+' · '+(student.status==="inactive"?"Inativo":"Ativo")+'</p></div>'+
 section("Dados pessoais",'<p>Nascimento: '+datePT(student.birthDate)+'<br>Telefone: '+esc(student.phone1||"—")+(student.phone2?" / "+esc(student.phone2):"")+'<br>Email: '+esc(student.email1||"—")+(student.email2?" / "+esc(student.email2):"")+'</p><p>N.º associado geral: '+esc(student.memberNumber||"—")+'</p>')+
 section("Números de associação e federação",'<p>Karate — associado: '+esc(student.karateAssociationNumber||"—")+' · Federação: '+esc(student.karateFederationNumber||"—")+'<br>Jiu-Jitsu — associado: '+esc(student.jiuJitsuAssociationNumber||"—")+' · Federação: '+esc(student.jiuJitsuFederationNumber||"—")+"</p>")+ 
 section("Turmas habituais",'<p>'+((student.classIds||[]).map(id=>{const x=schedules.find(row=>row.id===id);return x?esc(x.day)+" · "+esc(x.time)+" · "+esc(x.modality)+" · "+esc(x.group)+" · "+esc(x.name||"Turma"):"";}).filter(Boolean).join("<br>")||"Sem turmas habituais associadas.")+"</p>")+
 section("Valores",'<p>Mensalidade: '+money(student.monthlyFee)+'<br>Anuidade: '+money(student.annualFee)+'</p>')+
 section("Inscrições",lines(studentEnrollments,x=>'<article class="list-row"><div>'+esc(({initial_enrollment:"Inscrição inicial",renewal:"Renovação",cancellation:"Cancelamento"})[x.eventType]||x.eventType)+'<small>'+datePT(x.effectiveDate)+'</small></div></article>',"Sem histórico de inscrições."))+
 section("Presenças recentes",lines(recentAttendance,x=>'<article class="list-row"><div>'+esc(x.modality)+' · '+esc(x.group)+'<small>'+datePT(x.date)+'</small></div></article>',"Sem presenças registadas."))+
 section("Graduações",lines(studentGrads,x=>'<article class="list-row"><div>'+esc(x.modality)+' · '+esc(x.belt)+'<small>'+datePT(x.date)+'</small></div></article>',"Sem graduações registadas."))+
 section("Estágios e competições",lines(eventRows,x=>'<article class="list-row"><div>'+esc(x.event.name)+'<small>'+esc(x.event.type)+' · '+datePT(x.event.date)+' · '+(x.registration.present?"Presente":"Inscrito")+'</small></div></article>',"Sem participações registadas."))+
 section("Financeiro",lines(studentDebts,x=>'<article class="list-row"><div>'+esc(x.kind==="annual"?"Anuidade":"Mensalidade")+' · '+esc(x.period)+'<small>'+esc(x.status)+'</small></div><strong>'+money(Math.max(0,Number(x.amount)-Number(x.paid||0)))+'</strong></article>',"Sem valores a pagar registados.")+lines(studentPayments,x=>'<article class="list-row"><div>Valor recebido · '+datePT(x.date)+'<small>'+esc(x.note||x.period||"")+'</small></div><strong>'+money(x.amount)+'</strong></article>',"Sem valores recebidos registados."))+
 (student.notes?section("Notas",'<p>'+esc(student.notes)+'</p>'):"");
 const actions=document.createElement("div");actions.className="row-actions profile-actions";actions.innerHTML='<button class="button secondary" data-profile-action="edit" data-student-id="'+esc(student.id)+'">Editar ficha</button><button class="button secondary" data-profile-action="payment" data-student-id="'+esc(student.id)+'">Registar valor recebido</button><button class="button secondary" data-profile-action="event" data-student-id="'+esc(student.id)+'">Estágios e competições</button><button class="button secondary" data-profile-action="graduation" data-student-id="'+esc(student.id)+'">Registar graduação</button>';$("#student-profile-content").append(actions);
 $("#student-profile-dialog").showModal();
}
async function openStudent(s=null){const d=$("#student-dialog"),f=$("#student-form");f.reset();$("#student-dialog-title").textContent=s?"Editar aluno":"Novo aluno";if(s){for(const [k,v] of Object.entries(s))if(f.elements[k])f.elements[k].value=v;f.elements.id.value=s.id;f.querySelectorAll('[name="modalities"]').forEach(c=>c.checked=(s.modalities||[]).includes(c.value));}const schedules=await db.all("schedules");$("#student-schedule-options").innerHTML=schedules.length?schedules.sort((a,b)=>a.day.localeCompare(b.day)||a.time.localeCompare(b.time)).map(row=>'<label class="check"><input type="checkbox" name="classIds" value="'+esc(row.id)+'" '+((s?.classIds||[]).includes(row.id)?"checked":"")+"> "+esc(row.day)+" · "+esc(row.time)+" · "+esc(row.modality)+" · "+esc(row.group)+" · "+esc(row.name||"Turma")+"</label>").join(""):'<p class="empty">Cria primeiro os horários no separador Horários.</p>';d.showModal();}
async function loadGIS(){if(window.google?.accounts?.oauth2)return;await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.onload=resolve;s.onerror=()=>reject(new Error("Não foi possível carregar o login Google. Verifica a ligação à internet."));document.head.append(s);});}
async function exportBackup(){const data=await db.exportAll(),blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="seichin-dojo-backup-"+today()+".json";a.click();URL.revokeObjectURL(url);}
async function importBackup(e){const file=e.target.files?.[0];if(!file)return;if(!confirm("Atenção: restaurar esta cópia substitui os dados operacionais locais actuais. As definições de ligação Google deste dispositivo serão preservadas. Foi exportada uma cópia de segurança automática antes da substituição. Continuar?")){e.target.value="";return;}try{await db.createAutomaticBackup("pre-import-"+Date.now());const result=await db.importAll(JSON.parse(await file.text()));alert("Cópia restaurada: "+result.records+" registos em "+result.tables+" tabelas. Os registos foram preparados para sincronização.");render($("#app"));}catch(err){alert("Erro ao importar: "+err.message);}e.target.value="";}
async function restoreGoogleSession(){if(!googleConfigured()||!navigator.onLine)return;try{await loadGIS();await signInGoogle("");googleToken="active";const user=await googleUser();const meta=await db.get("meta","google");if(meta){meta.currentUserEmail=user.email;await db.put("meta",meta);}}catch{}}
export function renderShell(root){
 render(root).catch(error=>{
  console.error("Seichin Dojo failed to render",error);
  root.innerHTML='<main class="boot"><span class="brand">SEICHIN DOJO</span><p>Não foi possível iniciar a aplicação.</p><p class="hint">Verifica a ligação e tenta atualizar a página. Se o problema continuar, contacta o responsável pela aplicação.</p></main>';
 });
 checkDebtGeneration().catch(error=>console.error("Debt generation failed",error));
 restoreGoogleSession();
}
