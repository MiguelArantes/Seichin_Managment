import * as db from "../data/repository.js";
import {escapeHtml as esc,today} from "./utils.js";
import {money,datePT,generateMissingDebts,createMonthlyDebts} from "../domain/dojo.js";
import {googleConfigured,signInGoogle,findOrCreateDojoWorkbook,googleUser,getFileAccess,getFolderAccess,listFolderPermissions,grantFolderAccess,revokeFolderAccess,alignSpreadsheetAccess,removeSpreadsheetDirectAccess,findWorkbookInFolder} from "../integrations/google/client.js";
import {syncWorkbook,initializeWorkbookData} from "../integrations/google/sync.js";
import {createSyncController} from "./services/sync-controller.js";
import {maybeCreateScheduledBackup} from "./services/backup-service.js";
import {createBrowserActions} from "./services/browser-actions.js";

let current="dashboard",googleToken="",attendanceStudents=[],attendanceSchedules=[],attendanceSelectedSchedule="";
const $=(s,r=document)=>r.querySelector(s);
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
const {loadGIS,exportBackup,importBackup}=createBrowserActions({db,today,render,getRoot:()=>$("#app")});
const runSync=createSyncController({db,googleUser,getFileAccess,getFolderAccess,syncWorkbook,getToken:()=>googleToken,maybeCreateScheduledBackup:()=>maybeCreateScheduledBackup(db),render,getRoot:()=>$("#app")});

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
async function restoreGoogleSession(){if(!googleConfigured()||!navigator.onLine)return;try{await loadGIS();await signInGoogle("");googleToken="active";const user=await googleUser();const meta=await db.get("meta","google");if(meta){meta.currentUserEmail=user.email;await db.put("meta",meta);}}catch{}}
export function renderShell(root){
 render(root).catch(error=>{
  console.error("Seichin Dojo failed to render",error);
  root.innerHTML='<main class="boot"><span class="brand">SEICHIN DOJO</span><p>Não foi possível iniciar a aplicação.</p><p class="hint">Verifica a ligação e tenta atualizar a página. Se o problema continuar, contacta o responsável pela aplicação.</p></main>';
 });
 checkDebtGeneration().catch(error=>console.error("Debt generation failed",error));
 restoreGoogleSession();
}
