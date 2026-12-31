import * as db from "../data/repository.js";
import {escapeHtml as esc,today,localDate} from "./utils.js";
import {money,datePT,generateMissingDebts,createMonthlyDebts} from "../domain/dojo.js";
import {googleConfigured,signInGoogle,findOrCreateDojoWorkbook,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,grantFolderAccess,revokeFolderAccess,alignSpreadsheetAccess,removeSpreadsheetDirectAccess,findWorkbookInFolder} from "../integrations/google/client.js";
import {syncWorkbook,initializeWorkbookData} from "../integrations/google/sync.js";

let current="dashboard",googleToken="",syncBusy=false,attendanceStudents=[],attendanceSchedules=[],attendanceSelectedSchedule="";
const $=(s,r=document)=>r.querySelector(s);
async function maybeCreateScheduledBackup(){const settings=await db.get("meta","backup-settings");const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));const now=localDate();if(now.day<dueDay)return null;const id=`${now.year}-${String(now.month).padStart(2,"0")}`;if(await db.getAutomaticBackup(id))return null;const created=await db.createAutomaticBackup(id);return created;}
import {nav,navIcon} from "./navigation.js";
import {dashboardView} from "./views/dashboard.js";
import {attendanceView,attendanceStudentOptions} from "./views/attendance.js";
import {openStudent,openStudentProfile} from "./views/student-profile.js";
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
