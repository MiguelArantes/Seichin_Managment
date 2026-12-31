import * as db from "../data/repository.js";
import {escapeHtml as esc,today,localDate} from "./utils.js";
import {MODALITIES,AGE_GROUPS,ageGroup,ageOn,money,datePT,dashboardData,generateMissingDebts,createMonthlyDebts,createAnnualDebts,applyPayment,graduationAlerts,birthdays,recordGraduation,saveSchedule,registerEnrollmentEvent} from "../domain/dojo.js";
import {googleConfigured,signInGoogle,findOrCreateDojoWorkbook,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,grantFolderAccess,revokeFolderAccess,alignSpreadsheetAccess,removeSpreadsheetDirectAccess,findWorkbookInFolder} from "../integrations/google/client.js";
import {syncWorkbook,initializeWorkbookData} from "../integrations/google/sync.js";

let current="dashboard",googleReady=false,googleToken="",syncBusy=false,syncTimer=null,attendanceStudents=[],attendanceSchedules=[],attendanceSelectedSchedule="";
const $=(s,r=document)=>r.querySelector(s);
async function maybeCreateScheduledBackup(){const settings=await db.get("meta","backup-settings");const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));const now=localDate();if(now.day<dueDay)return null;const id=`${now.year}-${String(now.month).padStart(2,"0")}`;if(await db.getAutomaticBackup(id))return null;const created=await db.createAutomaticBackup(id);return created;}
import {nav,navIcon} from "./navigation.js";
import {dashboardView} from "./views/dashboard.js";
import {attendanceView,attendanceStudentOptions} from "./views/attendance.js";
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
import {bindStudentHandlers} from "./views/bind-student-handlers.js";
import {bindManagementHandlers} from "./views/bind-management-handlers.js";
import {bindEnrollmentHandlers} from "./views/bind-enrollment-handlers.js";
import {bindGraduationHandlers} from "./views/bind-graduation-handlers.js";
import {bindNavigation} from "./views/bind-navigation.js";
import {bindQuickActions} from "./views/bind-quick-actions.js";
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
 if(current==="attendance"){const attendance=await attendanceView();attendanceStudents=attendance.students;attendanceSchedules=attendance.schedules;attendanceSelectedSchedule="";content=attendance.content;}
 if(current==="finance")content=await financeView();
 if(current==="events")content=await eventsView();
 if(current==="graduations")content=await graduationsView();
 if(current==="schedules")content=await schedulesView();
 if(current==="management")content=await managementView({db,googleToken,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,esc});
 root.innerHTML=layout(content);bind(root);const access=await db.get("meta","google");if(access?.accessRole==="reader"&&access?.spreadsheetId){root.querySelectorAll("form").forEach(form=>{form.querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=true);});root.querySelectorAll("[data-edit-student],[data-delete-student],[data-delete-schedule],[data-edit-schedule],[data-register-event],[data-toggle-registration],[data-annul-debt],[data-delete-debt],[data-edit-payment],#new-student,#new-event,#new-graduation,#generate-debts,#backup-import").forEach(control=>control.disabled=true);const note=document.createElement("p");note.className="hint";note.textContent="Modo só de leitura: podes consultar os dados, mas não os alterar.";root.querySelector("main.content")?.prepend(note);}
}
import {printDojoRoster,printEventRoster} from "./print.js";

function studentRow(s){return `<article class="list-row" data-name="${esc(s.name.toLowerCase())}" data-status="${s.status==="inactive"?"inactive":"active"}" data-modalities="${esc((s.modalities||[]).join("|"))}"><div><strong>${esc(s.name)}</strong><small>${(s.modalities||[]).map(esc).join(" · ")||"Sem modalidade"} · ${s.status==="inactive"?"Inativo":"Ativo"}</small></div><div class="row-actions"><button class="text-btn" data-view-student="${s.id}">Ficha</button><button class="text-btn" data-edit-student="${s.id}">Editar</button><button class="text-btn danger" data-delete-student="${s.id}">×</button></div></article>`;}
async function withButtonFeedback(button,action,{busy="A trabalhar…",status=null}={}){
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
 bindNavigation(root,{render,getCurrent:()=>current,setCurrent:value=>{current=value;},openStudent});
 bindStudentFilters(root);
 bindStudentHandlers(root,{openStudent,openStudentProfile,withButtonFeedback,render,setCurrent:value=>{current=value;}});
 bindEnrollmentHandlers(root,{render});
 bindQuickActions(root,{setCurrent:value=>{current=value;},render,createMonthlyDebts});
 bindFinanceFilters(root);
 bindGraduationFilters(root);
 bindFinanceHandlers(root,{render});
 bindGraduationHandlers(root,{render});
 bindScheduleHandlers(root,{render});
 bindAttendanceHandlers(root,{db,attendanceStudentOptions,attendanceStudents,attendanceSchedules,getSelectedSchedule:()=>attendanceSelectedSchedule,setSelectedSchedule:value=>{attendanceSelectedSchedule=value;},esc,render});
 bindEventHandlers(root,{render});
 bindManagementHandlers(root,{render,withButtonFeedback,loadGIS,signInGoogle,googleUser,setGoogleToken:value=>{googleToken=value;},findWorkbookInFolder,findOrCreateDojoWorkbook,initializeWorkbookData,runSync,listFolderPermissions,revokeFolderAccess,removeSpreadsheetDirectAccess,grantFolderAccess,alignSpreadsheetAccess,exportBackup,importBackup});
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
