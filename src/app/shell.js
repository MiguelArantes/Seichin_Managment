import * as db from "../data/repository.js";
import {MODALITIES,AGE_GROUPS,money,datePT,dashboardData,generateMissingDebts,createMonthlyDebts,createAnnualDebts,applyPayment,graduationAlerts,birthdays,recordGraduation,saveSchedule,registerEnrollmentEvent} from "../domain/dojo.js";
import {googleConfigured,signInGoogle,findOrCreateDojoWorkbook,googleUser,getFileAccess,listFolderPermissions,grantFolderAccess,revokeFolderAccess,chooseSharedWorkbook,pickerConfigured} from "../integrations/google/client.js";
import {syncWorkbook,initializeWorkbookData} from "../integrations/google/sync.js";

let current="dashboard",googleReady=false,googleToken="",deferredInstall=null,syncBusy=false,syncTimer=null,attendanceStudents=[];
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const localDate=()=>{const d=new Date();return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()};};
async function maybeCreateScheduledBackup(){const settings=await db.get("meta","backup-settings");const dueDay=Math.min(28,Math.max(1,Number(settings?.day)||8));const now=localDate();if(now.day<dueDay)return null;const id=`${now.year}-${String(now.month).padStart(2,"0")}`;if(await db.getAutomaticBackup(id))return null;const created=await db.createAutomaticBackup(id);return created;}
const nav=[["dashboard","Resumo"],["students","Alunos"],["birthdays","Aniversários"],["enrollments","Inscrições"],["attendance","Presenças"],["finance","Financeiro"],["events","Estágios e competições"],["graduations","Graduações"],["schedules","Horários"],["management","Gestão"]];
window.addEventListener("online",()=>runSync());
window.addEventListener("focus",()=>runSync());
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")runSync();});
window.setInterval(()=>{runSync();checkDebtGeneration();},60000);
window.addEventListener("seichin:data-changed",()=>{clearTimeout(syncTimer);syncTimer=setTimeout(()=>runSync(),900);});
let lastDebtGenerationDay="";
async function checkDebtGeneration(){const day=today();if(day===lastDebtGenerationDay)return;lastDebtGenerationDay=day;try{await generateMissingDebts(new Date());}catch(error){console.error("Não foi possível gerar as dívidas automaticamente.",error);}}
async function runSync(){if(syncBusy||!googleToken||!navigator.onLine)return;syncBusy=true;const label=$("#sync-state");if(label)label.textContent="A guardar…";try{let meta=await db.get("meta","google");if(!meta?.spreadsheetId)throw new Error("Liga a conta e escolhe a folha partilhada do dojo na área Gestão.");const user=await googleUser();const access=await getFileAccess(meta.spreadsheetId);meta.currentUserEmail=user.email;meta.accessRole=access.ownerEmail&&access.ownerEmail.toLowerCase()===user.email.toLowerCase()?"owner":access.canEdit?"writer":"reader";if(access.ownerEmail)meta.ownerEmail=access.ownerEmail;if(access.folderId)meta.folderId=access.folderId;await db.put("meta",meta);const result=await syncWorkbook(meta.spreadsheetId,db,{readOnly:meta.accessRole!=="owner"});const pending=(await db.pendingChanges()).length;const automaticBackup=pending===0?await maybeCreateScheduledBackup():null;const hasPending=pending>0;const status=$("#sync-status");if(status)status.textContent=automaticBackup?"Sincronização concluída. Backup automático guardado neste dispositivo.":meta.accessRole==="reader"&&hasPending?"Modo só de leitura. Há alterações locais antigas pendentes; não serão enviadas.":"Os teus dados estão atualizados.";const link=$("#sheet-link");if(link){link.href=result.url;link.classList.remove("hidden");}const top=$("#sync-state");if(top)top.textContent="Tudo atualizado";const root=$("#app");if(root)await render(root);}catch(error){const status=$("#sync-status");if(status)status.textContent=error?.message||"Não foi possível atualizar agora. Vamos tentar novamente quando houver ligação.";const top=$("#sync-state");if(top)top.textContent="Por sincronizar";}finally{syncBusy=false;}}
function layout(content){
 return `<div class="app"><header class="topbar"><div class="brand-lockup"><img class="dojo-logo" src="./assets/seichin-logo.webp" alt="Logótipo Seichin Dojo"><div class="brand-title">Seichin <em>Dojo</em></div></div><div class="top-actions"><span class="sync-state" id="sync-state">Pronto</span></div></header><nav class="nav">${nav.map(([id,label])=>`<button data-nav="${id}" class="${current===id?"active":""}">${label}</button>`).join("")}</nav><main class="content">${content}</main><footer>Seichin Dojo · Os dados ficam disponíveis offline e sincronizam com o Google Drive quando a ligação está ativa.</footer></div>`;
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
 if(current==="management")content=await managementView();
 root.innerHTML=layout(content);bind(root);const access=await db.get("meta","google");if(access?.accessRole!=="owner"&&access?.spreadsheetId){root.querySelectorAll("form").forEach(form=>{form.querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=true);});root.querySelectorAll("[data-edit-student],[data-delete-student],[data-delete-schedule],[data-edit-schedule],[data-register-event],#new-student,#new-event,#new-graduation,#generate-debts,#backup-import").forEach(control=>control.disabled=true);const note=document.createElement("p");note.className="hint";note.textContent="Modo só de leitura: a tua conta pode consultar os dados, mas não pode alterá-los.";root.querySelector("main.content")?.prepend(note);}
}
async function dashboardView(){
 const d=await dashboardData();
 const [alerts,bday]=await Promise.all([graduationAlerts(),birthdays()]);
 const notices = "<section class=\"panel\"><h2>Aniversários próximos</h2>"+bday.slice(0,8).map(s=>"<article class=\"list-row\"><div><strong>"+esc(s.name)+"</strong><small>"+datePT(s.next.toISOString().slice(0,10))+"</small></div><strong>"+(s.days===0?"Hoje":s.days+" dias")+"</strong></article>").join("")+"</section><section class=\"panel\"><h2>Graduações a acompanhar · mais de 9 meses</h2>"+alerts.map(a=>"<article class=\"list-row\"><div><strong>"+esc(a.student.name)+"</strong><small>"+esc(a.modality)+" · Última graduação: "+datePT(a.lastDate)+"</small></div><strong>"+a.days+" dias</strong></article>").join("")+"</section>";
 return `<div class="page-head"><div><p class="eyebrow">SEICHIN DOJO</p><h1>Resumo</h1></div><button class="button secondary" id="refresh">Atualizar</button></div><section class="kpi-grid"><article class="kpi"><div class="kpi-name">Total</div><div class="kpi-pair"><div><strong>${new Set((await db.all("attendance")).filter(a=>new Date(a.date+"T00:00:00")>=new Date(Date.now()-30*86400000)).map(a=>a.studentId)).size}</strong><small>Ativos · 30 dias</small></div><div><strong>${d.total}</strong><small>Inscritos</small></div></div></article>${d.modalities.map(m=>`<article class="kpi"><div class="kpi-name">${m.name}</div><div class="kpi-pair"><div><strong>${m.active}</strong><small>Ativos · 30 dias</small></div><div><strong>${m.enrolled}</strong><small>Inscritos</small></div></div></article>`).join("")}</section>${notices}<section class="panel"><h2>Atalhos</h2><div class="quick-actions"><button class="button primary" data-go="students">Adicionar aluno</button><button class="button secondary" data-go="attendance">Registar presença</button><button class="button secondary" data-go="finance">Registar pagamento</button></div></section>`;
}
async function studentsView(){
 const students=await db.all("students");
 return `<div class="page-head"><div><p class="eyebrow">GESTÃO DE ALUNOS</p><h1>Alunos</h1></div><button class="button primary" id="new-student">+ Novo aluno</button></div><div class="panel"><input class="search" id="student-search" placeholder="Pesquisar aluno…"><div class="table-list" id="student-list">${students.sort((a,b)=>a.name.localeCompare(b.name)).map(studentRow).join("")||'<p class="empty">Ainda não existem alunos.</p>'}</div></div><dialog id="student-dialog"><form method="dialog" id="student-form"><div class="dialog-head"><h2 id="student-dialog-title">Novo aluno</h2><button class="icon-btn" value="cancel">×</button></div><input type="hidden" name="id"><label>Nome completo<input name="name" required></label><div class="form-grid"><label>Data de nascimento<input name="birthDate" type="date"></label><label>Estado<input name="statusLabel" value="Gerido no separador Inscrições" disabled></label><label>Telefone 1<input name="phone1" type="tel"></label><label>Telefone 2<input name="phone2" type="tel"></label><label>Email 1<input name="email1" type="email"></label><label>Email 2<input name="email2" type="email"></label><label>Mensalidade (€)<input name="monthlyFee" type="number" min="0" step=".01" value="0"></label><label>Anuidade (€)<input name="annualFee" type="number" min="0" step=".01" value="0"></label><label>Número de associado<input name="memberNumber"></label><label>N.º federação Karate<input name="karateFederationNumber"></label><label>N.º federação Jiu-Jitsu<input name="jiuJitsuFederationNumber"></label></div><fieldset><legend>Modalidades</legend>${MODALITIES.map(m=>`<label class="check"><input type="checkbox" name="modalities" value="${m}"> ${m}</label>`).join("")}</fieldset><label>Notas<textarea name="notes" rows="2"></textarea></label><button class="button primary" type="submit">Guardar aluno</button></form></dialog><dialog id="student-profile-dialog"><div class="dialog-head"><h2>Ficha do aluno</h2><button class="icon-btn" type="button" data-close-profile>×</button></div><div id="student-profile-content"></div></dialog>`;
}
async function birthdaysView(){const rows=await birthdays();return `<div class="page-head"><div><p class="eyebrow">COMUNIDADE</p><h1>Aniversários</h1></div><button class="button secondary" id="refresh">Atualizar</button></div><section class="panel"><h2>Esta semana</h2>${rows.filter(s=>s.days<=7).map(s=>`<article class="list-row"><div><strong>${esc(s.name)}</strong><small>${datePT(s.next.toISOString().slice(0,10))}</small></div><strong>${s.days===0?"Hoje":s.days+" dias"}</strong></article>`).join("")||`<p class="empty">Não há aniversários esta semana.</p>`}</section><section class="panel"><h2>Próximos aniversários</h2>${rows.filter(s=>s.days>7).map(s=>`<article class="list-row"><div><strong>${esc(s.name)}</strong><small>${datePT(s.next.toISOString().slice(0,10))}</small></div><strong>${s.days} dias</strong></article>`).join("")||`<p class="empty">Não há aniversários próximos.</p>`}</section>`;}
function studentRow(s){return `<article class="list-row" data-name="${esc(s.name.toLowerCase())}"><div><strong>${esc(s.name)}</strong><small>${(s.modalities||[]).map(esc).join(" · ")||"Sem modalidade"} · ${s.status==="inactive"?"Inativo":"Ativo"}</small></div><div class="row-actions"><button class="text-btn" data-view-student="${s.id}">Ficha</button><button class="text-btn" data-edit-student="${s.id}">Editar</button><button class="text-btn danger" data-delete-student="${s.id}">×</button></div></article>`;}
function attendanceStudentOptions(students,modality){
 const active=students.filter(s=>s.status!=="inactive");
 const regular=active.filter(s=>(s.modalities||[]).includes(modality)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const other=active.filter(s=>!(s.modalities||[]).includes(modality)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const option=s=>`<label class="check"><input type="checkbox" name="studentIds" value="${esc(s.id)}"> ${esc(s.name)}</label>`;
 return `<div class="form-grid"><div><h3>Alunos habituais</h3>${regular.map(option).join("")||'<p class="empty">Sem alunos associados a esta modalidade.</p>'}</div><div><h3>Outros alunos</h3><p class="hint">Também podem frequentar esta turma.</p>${other.map(option).join("")||'<p class="empty">Sem outros alunos ativos.</p>'}</div></div>`;
}
async function enrollmentsView(){
 const [students,events]=await Promise.all([db.all("students"),db.all("studentEnrollments")]);
 const ordered=events.sort((a,b)=>(b.effectiveDate||"").localeCompare(a.effectiveDate||""));
 return `<div class="page-head"><div><p class="eyebrow">CICLO DE VIDA DO ALUNO</p><h1>Inscrições</h1></div></div><form class="panel form-grid" id="enrollment-form"><h2 class="span-all">Registar acontecimento</h2><label>Aluno<select name="studentId" required><option value="">Selecionar aluno</option>${students.map(s=>`<option value="${s.id}">${esc(s.name)} · ${s.status==="inactive"?"Inativo":"Ativo"}</option>`).join("")}</select></label><label>Tipo<select name="eventType"><option value="initial_enrollment">Inscrição inicial</option><option value="renewal">Renovação anual</option><option value="cancellation">Cancelamento</option></select></label><label>Data efetiva<input name="effectiveDate" type="date" value="${today()}" required></label><label>Ano de inscrição<input name="enrollmentYear" type="number" min="2000" max="2100" value="${new Date().getMonth()===11?new Date().getFullYear()+1:new Date().getFullYear()}"></label><label class="span-all">Notas<input name="notes"></label><button class="button primary span-all" type="submit">Registar</button></form><section class="panel"><h2>Histórico</h2>${ordered.map(e=>{const s=students.find(x=>x.id===e.studentId);const label={initial_enrollment:"Inscrição inicial",renewal:"Renovação anual",cancellation:"Cancelamento"}[e.eventType]||e.eventType;return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno")}</strong><small>${label} · ${datePT(e.effectiveDate)} · ${esc(e.enrollmentYear||"")}${e.notes?" · "+esc(e.notes):""}</small></div><span class="hint">Histórico</span></article>`;}).join("")||'<p class="empty">Ainda não existem acontecimentos de inscrição.</p>'}</section>`;
}
async function attendanceView(){
 const [students,rows,schedules]=await Promise.all([db.all("students"),db.all("attendance"),db.all("schedules")]);
 attendanceStudents=students;
 const active=students.filter(s=>s.status!=="inactive"),firstMod=MODALITIES[0];
 return `<div class="page-head"><div><p class="eyebrow">TREINOS</p><h1>Presenças</h1></div></div>
 <form class="panel form-grid" id="attendance-form">
 <label>Data<input type="date" name="date" value="${today()}" required></label>
 <label>Modalidade<select name="modality" id="attendance-modality">${MODALITIES.map(m=>`<option>${m}</option>`).join("")}</select></label>
 <label>Turma<select name="group">${AGE_GROUPS.map(m=>`<option>${m}</option>`).join("")}</select></label>
 
 <div class="span-all"><h2>Alunos presentes</h2><p class="hint">Seleciona os alunos. Podes marcar alunos de outras modalidades quando participam nesta aula.</p><div id="attendance-students">${attendanceStudentOptions(active,firstMod)}</div></div>
 <button class="button primary span-all" type="submit">Registar presenças selecionadas</button></form>
 <section class="panel"><h2>Registos recentes</h2>${rows.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50).map(a=>{const s=students.find(x=>x.id===a.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno removido")}</strong><small>${esc(a.modality)} · ${esc(a.group)} · ${datePT(a.date)}</small></div></article>`;}).join("")||'<p class="empty">Ainda não há presenças.</p>'}</section>`;
}
async function financeView(){
 const [students,debts,payments]=await Promise.all([db.all("students"),db.all("debts"),db.all("payments")]);
 const open=debts.filter(d=>!["paid","annulled"].includes(d.status)),balance=debts.filter(d=>d.status!=="annulled").reduce((n,d)=>n+Math.max(0,Number(d.amount)-Number(d.paid||0)),0);
 return `<div class="page-head"><div><p class="eyebrow">CONTROLO FINANCEIRO</p><h1>Financeiro</h1></div><button class="button secondary" id="generate-debts">Gerar dívidas do mês</button></div><section class="kpi-grid finance-kpis"><article class="kpi"><small>Por regularizar</small><strong>${money(balance)}</strong></article><article class="kpi"><small>Dívidas em aberto</small><strong>${open.length}</strong></article></section><form class="panel form-grid" id="payment-form"><h2 class="span-all">Registar pagamento</h2><label>Aluno<select name="studentId" required><option value="">Selecionar aluno</option>${students.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label><label>Tipo<select name="kind"><option value="monthly">Mensalidade</option><option value="annual">Anuidade</option><option value="credit">Adiantamento</option></select></label><label>Período (AAAA-MM ou ano)<input name="period" placeholder="2026-01"></label><label>Valor (€)<input name="amount" type="number" min=".01" step=".01" required></label><label class="span-all">Notas<input name="note"></label><button class="button primary span-all" type="submit">Guardar pagamento</button></form><section class="panel"><h2>Dívidas por regularizar</h2>${open.map(d=>{const s=students.find(x=>x.id===d.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno")}</strong><small>${d.kind==="annual"?"Anuidade":"Mensalidade"} · ${esc(d.period)} · ${money(d.paid||0)} / ${money(d.amount)}</small></div><div class="row-actions"><strong>${money(Math.max(0,d.amount-(d.paid||0)))}</strong><button class="text-btn" data-annul-debt="${d.id}">Anular</button><button class="text-btn danger" data-delete-debt="${d.id}">Apagar</button></div></article>`;}).join("")||'<p class="empty">Não existem dívidas por regularizar.</p>'}</section><section class="panel"><h2>Cobranças anuladas</h2>${debts.filter(d=>d.status==="annulled").map(d=>{const s=students.find(x=>x.id===d.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno")}</strong><small>${d.kind==="annual"?"Anuidade":"Mensalidade"} · ${esc(d.period)} · Anulada</small></div><strong>${money(d.amount)}</strong></article>`;}).join("")||'<p class="empty">Não existem cobranças anuladas.</p>'}</section><section class="panel"><h2>Histórico de pagamentos</h2>${payments.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(p=>{const s=students.find(x=>x.id===p.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno")}</strong><small>${esc(p.kind)} · ${esc(p.period||"Adiantamento")} · ${datePT(p.date)}</small></div><strong>${money(p.amount)}</strong></article>`;}).join("")||'<p class="empty">Ainda não há pagamentos.</p>'}</section>`;
}
async function eventsView(){
 const [events,regs,students]=await Promise.all([db.all("events"),db.all("registrations"),db.all("students")]);
 return `<div class="page-head"><div><p class="eyebrow">ATIVIDADES</p><h1>Estágios e competições</h1></div><button class="button primary" id="new-event">+ Criar evento</button></div><div class="panel">${events.sort((a,b)=>a.date.localeCompare(b.date)).map(e=>`<article class="event-card"><div class="event-top"><div><strong>${esc(e.name)}</strong><small>${esc(e.type)} · ${datePT(e.date)} · ${esc(e.location||"Local por definir")}</small></div><div class="row-actions"><button class="text-btn" data-register-event="${e.id}">Inscrever aluno</button><button class="text-btn" data-print-event="${e.id}">Lista PDF</button></div></div><div class="event-regs">${regs.filter(r=>r.eventId===e.id).map(r=>{const st=students.find(x=>x.id===r.studentId);return `<span>${esc(st?.name||"Aluno")} · ${r.present?"Presente":"Inscrito"} <button class="text-btn" data-toggle-registration="${r.id}">${r.present?"Anular presença":"Marcar presença"}</button></span>`;}).join("")||'<small>Sem inscrições</small>'}</div></article>`).join("")||'<p class="empty">Ainda não existem eventos.</p>'}</div><dialog id="event-dialog"><form method="dialog" id="event-form"><div class="dialog-head"><h2>Criar evento</h2><button class="icon-btn" value="cancel">×</button></div><label>Nome<input name="name" required></label><label>Tipo<select name="type"><option>Estágio</option><option>Competição</option></select></label><label>Modalidade<select name="modality" required><option value="">Selecionar modalidade</option>${MODALITIES.map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join("")}</select></label><label>Data<input name="date" type="date" required></label><label>Local<input name="location"></label><label>Notas<textarea name="notes"></textarea></label><button class="button primary" type="submit">Criar evento</button></form></dialog><dialog id="register-dialog"><form method="dialog" id="register-form"><div class="dialog-head"><h2>Inscrever aluno</h2><button class="icon-btn" value="cancel">×</button></div><input type="hidden" name="eventId"><label>Aluno<select name="studentId" required><option value="">Selecionar</option>${students.map(st=>`<option value="${st.id}">${esc(st.name)}</option>`).join("")}</select></label><button class="button primary" type="submit">Inscrever</button></form></dialog>`;
}
async function printEventRoster(eventId){
 const [events,regs,students,graduations]=await Promise.all([db.all("events"),db.all("registrations"),db.all("students"),db.all("graduations")]);
 const event=events.find(e=>e.id===eventId);
 if(!event)throw new Error("Não foi possível encontrar este evento.");
 const eventRegs=regs.filter(r=>r.eventId===eventId);
 if(!eventRegs.length){alert("Este evento ainda não tem alunos inscritos.");return;}
 const eventDate=new Date(event.date+"T00:00:00");
 const ageAtEvent=birthDate=>{
  if(!birthDate)return null;
  const born=new Date(birthDate+"T00:00:00");
  if(Number.isNaN(born.getTime())||born>eventDate)return null;
  let age=eventDate.getFullYear()-born.getFullYear();
  if(eventDate.getMonth()<born.getMonth()||(eventDate.getMonth()===born.getMonth()&&eventDate.getDate()<born.getDate()))age--;
  return age;
 };
 const participants=eventRegs.map(reg=>{
  const student=students.find(st=>st.id===reg.studentId);
  if(!student)return null;
  const eligible=graduations.filter(g=>g.studentId===student.id&&(!event.modality||g.modality===event.modality)&&g.date<=event.date).sort((a,b)=>b.date.localeCompare(a.date));
  return {name:student.name||"",age:ageAtEvent(student.birthDate),belt:eligible[0]?.belt||"Não registado"};
 }).filter(Boolean).sort((a,b)=>(a.age??999)-(b.age??999)||a.belt.localeCompare(b.belt,"pt-PT",{numeric:true,sensitivity:"base"})||a.name.localeCompare(b.name,"pt-PT",{sensitivity:"base"}));
 const printWindow=window.open("","_blank");
 if(!printWindow){alert("O navegador bloqueou a janela de impressão. Permite janelas de pop-up para esta aplicação e tenta novamente.");return;}
 const rows=participants.map((p,i)=>`<tr><td class="number">${i+1}</td><td class="participant-name">${esc(p.name)}</td><td class="age">${p.age===null?"—":p.age}</td><td>${esc(p.belt)}</td></tr>`).join("");
 const logoUrl=new URL("./assets/seichin-logo.webp",window.location.href).href;
 const eventName=esc(event.name||"Competição");
 const html=`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${eventName} · Seichin Dojo</title><style>
 @page{size:A4;margin:17mm 16mm 19mm}
 *{box-sizing:border-box}
 body{font-family:Arial,Helvetica,sans-serif;color:#24211d;margin:0;font-size:10.5pt;background:#fff}
 .masthead{display:flex;align-items:center;gap:17px;padding:0 0 15px;border-bottom:3px solid #b49351}
 .logo{width:76px;height:76px;object-fit:contain;flex:0 0 76px}
 .brand{font-size:10pt;letter-spacing:3.2px;font-weight:800;color:#28231c;margin:0 0 5px}
 .document-label{font-size:8pt;letter-spacing:1.8px;text-transform:uppercase;color:#9a7a3d;font-weight:700}
 .event-title{font-family:Georgia,"Times New Roman",serif;font-size:24pt;line-height:1.12;font-weight:700;margin:5px 0 3px;color:#211e19}
 .subtitle{font-size:9pt;color:#6d665c;letter-spacing:.5px}
 .event-meta{display:flex;flex-wrap:wrap;gap:7px 18px;margin:17px 0 0;padding:12px 14px;background:#f7f4ed;border-left:3px solid #b49351;font-size:9pt;color:#514a40}
 .event-meta strong{color:#28231c;font-weight:700}
 .summary{display:flex;align-items:center;justify-content:space-between;margin:19px 0 9px}
 .summary-label{font-size:8pt;text-transform:uppercase;letter-spacing:1.4px;color:#81796c;font-weight:700}
 .summary-count{font-size:10pt;color:#3b352c}
 .summary-count strong{font-size:16pt;color:#9a793b;margin-right:4px}
 table{width:100%;border-collapse:collapse;table-layout:fixed}
 thead{display:table-header-group}
 tr{break-inside:avoid;page-break-inside:avoid}
 th{background:#29251f;color:#f8f5ee;padding:10px 11px;text-align:left;font-size:8pt;letter-spacing:1.1px;text-transform:uppercase;font-weight:700}
 td{padding:9px 11px;border-bottom:1px solid #e8e3d9;font-size:9.5pt;vertical-align:middle}
 tbody tr:nth-child(even){background:#faf9f6}
 .number{width:9%;text-align:center;color:#8b754c}
 .age{width:15%;text-align:center;font-variant-numeric:tabular-nums}
 th.number,th.age{text-align:center}
 .participant-name{font-weight:600}
 th:last-child,td:last-child{width:25%}
 .closing{margin-top:24px;padding-top:10px;border-top:1px solid #d8cfbd;color:#8b8377;font-size:8pt;display:flex;justify-content:space-between;gap:12px}
 @page{@bottom-right{content:"SEICHIN DOJO  ·  " counter(page);font-family:Arial,Helvetica,sans-serif;font-size:8pt;color:#8b8377}}
 @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.event-meta,th,tbody tr:nth-child(even){-webkit-print-color-adjust:exact;print-color-adjust:exact}}
 </style></head><body>
 <header class="masthead"><img class="logo" src="${esc(logoUrl)}" alt="Símbolo Seichin Dojo"><div><p class="brand">SEICHIN DOJO</p><div class="document-label">Lista oficial de participantes</div><h1 class="event-title">${eventName}</h1><div class="subtitle">Relação de atletas inscritos</div></div></header>
 <section class="event-meta"><span><strong>Data:</strong> ${datePT(event.date)}</span>${event.type?`<span><strong>Tipo:</strong> ${esc(event.type)}</span>`:""}${event.location?`<span><strong>Local:</strong> ${esc(event.location)}</span>`:""}${event.modality?`<span><strong>Modalidade:</strong> ${esc(event.modality)}</span>`:""}</section>
 <div class="summary"><span class="summary-label">Inscrições confirmadas</span><span class="summary-count"><strong>${participants.length}</strong> participantes</span></div>
 <table><thead><tr><th class="number">N.º</th><th>Nome do participante</th><th class="age">Idade</th><th>Graduação</th></tr></thead><tbody>${rows}</tbody></table>
 <footer class="closing"><span>Seichin Dojo · Documento de apoio à organização</span><span>Emitido em ${datePT(today())}</span></footer>
 <script>window.onload=()=>setTimeout(()=>{window.focus();window.print();},350);<\/script></body></html>`;
 printWindow.document.open();printWindow.document.write(html);printWindow.document.close();
}
async function graduationsView(){
 const [students,grads]=await Promise.all([db.all("students"),db.all("graduations")]);
 const options=students.filter(s=>s.status!=="inactive").map(s=>"<option value=\""+s.id+"\">"+esc(s.name)+"</option>").join("");
 return "<div class=\"page-head\"><div><p class=\"eyebrow\">PROGRESSÃO TÉCNICA</p><h1>Graduações</h1></div><button class=\"button primary\" id=\"new-graduation\">+ Registar graduação</button></div><section class=\"panel\"><h2>Histórico de graduações</h2>"+grads.sort((a,b)=>b.date.localeCompare(a.date)).map(g=>{const s=students.find(x=>x.id===g.studentId);return "<article class=\"list-row\"><div><strong>"+esc(s?.name||"Aluno")+"</strong><small>"+esc(g.modality)+" · "+esc(g.belt)+" · "+datePT(g.date)+"</small></div></article>";}).join("")+"</section><dialog id=\"graduation-dialog\"><form method=\"dialog\" id=\"graduation-form\"><div class=\"dialog-head\"><h2>Nova graduação</h2><button class=\"icon-btn\" value=\"cancel\">×</button></div><label>Aluno<select name=\"studentId\" required><option value=\"\">Selecionar aluno</option>"+options+"</select></label><label>Modalidade<select name=\"modality\">"+MODALITIES.filter(m=>m!=="Defesa Pessoal").map(m=>"<option>"+m+"</option>").join("")+"</select></label><label>Graduação / cinto (texto livre)<input name=\"belt\" required></label><label>Data<input name=\"date\" type=\"date\" value=\""+today()+"\" required></label><label>Notas<textarea name=\"notes\"></textarea></label><button class=\"button primary\" type=\"submit\">Guardar graduação</button></form></dialog>";
}
async function schedulesView(){
 const rows=await db.all("schedules"),days=["Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado","Domingo"];
 return "<div class=\"page-head\"><div><p class=\"eyebrow\">ORGANIZAÇÃO DAS AULAS</p><h1>Horários e turmas</h1></div></div><form class=\"panel form-grid\" id=\"schedule-form\"><h2 id=\"schedule-form-title\">Adicionar horário</h2><input type=\"hidden\" name=\"id\"><label>Dia<select name=\"day\">"+days.map(d=>"<option>"+d+"</option>").join("")+"</select></label><label>Hora<input name=\"time\" type=\"time\" required></label><label>Modalidade<select name=\"modality\">"+MODALITIES.map(m=>"<option>"+m+"</option>").join("")+"</select></label><label>Faixa etária<select name=\"group\">"+AGE_GROUPS.map(g=>"<option>"+g+"</option>").join("")+"</select></label><label>Nome da turma<input name=\"name\"></label><label>Sensei<input name=\"teacher\"></label><button class=\"button primary span-all\" type=\"submit\">Guardar horário</button><button class=\"button secondary span-all\" type=\"button\" id=\"cancel-schedule-edit\" hidden>Cancelar edição</button></form><section class=\"panel\"><h2>Horários definidos</h2>"+rows.sort((a,b)=>a.day.localeCompare(b.day)||a.time.localeCompare(b.time)).map(s=>"<article class=\"list-row\"><div><strong>"+esc(s.day)+" · "+esc(s.time)+"</strong><small>"+esc(s.modality)+" · "+esc(s.group)+" · "+esc(s.name||"Turma")+"</small></div><div class=\"row-actions\"><button class=\"text-btn\" data-edit-schedule=\""+s.id+"\">Editar</button><button class=\"text-btn danger\" data-delete-schedule=\""+s.id+"\">Eliminar</button></div></article>").join("")+"</section>";
}
async function managementView(){
 const meta=await db.get("meta","google");
 const backupSettings=await db.get("meta","backup-settings");
 let user=null,permissions=[],permissionError="";
 if(googleToken){try{user=await googleUser();if(meta?.spreadsheetId){const access=await getFileAccess(meta.spreadsheetId);meta.accessRole=access.ownerEmail&&access.ownerEmail.toLowerCase()===user.email.toLowerCase()?"owner":access.canEdit?"writer":"reader";if(access.ownerEmail)meta.ownerEmail=access.ownerEmail;await db.put("meta",meta);permissions=await listFolderPermissions(meta.spreadsheetId);}}catch(err){permissionError=err.message;}}
 const ownerEmail=meta?.ownerEmail||"Ainda não definido";
 const isOwner=Boolean(user?.email&&meta?.ownerEmail&&user.email.toLowerCase()===meta.ownerEmail.toLowerCase());
 const permissionRows=permissions.map(p=>`<article class="list-row"><div><strong>${esc(p.emailAddress||p.displayName||"Utilizador")}</strong><small>${p.role==="owner"?"Proprietário":p.role==="writer"?"Leitura e escrita":p.role==="reader"?"Só leitura":esc(p.role)}</small></div>${isOwner&&p.role!=="owner"?`<button class="text-btn danger" data-revoke-user="${esc(p.id)}">Remover</button>`:""}</article>`).join("");
 return `<div class="page-head"><div><p class="eyebrow">ADMINISTRAÇÃO</p><h1>Gestão</h1></div></div>
<section class="panel"><h2>Instalação</h2><button class="button secondary" id="install-app">Instalar / atualizar aplicação</button><p class="hint" id="install-hint">A aplicação fica disponível no teu telemóvel.</p></section>
<section class="panel"><h2>Conta Google</h2><p class="hint">Liga a tua conta para manter os dados iguais em todos os teus dispositivos.</p><button class="button google" id="google-login">${googleToken?"Conta Google ligada":"Ligar conta Google"}</button><div class="quick-actions" style="margin-top:12px"><button class="button primary" id="select-shared-sheet" ${!googleToken||!pickerConfigured()?"disabled":""}>Associar folha partilhada</button><button class="button secondary" id="create-dojo-sheet" ${!googleToken?"disabled":""}>Criar Dojo - Sensei</button></div><p class="hint">O proprietário cria a folha uma única vez e partilha-a. Os restantes utilizadores escolhem essa mesma folha; não criam outra.</p>${!pickerConfigured()?'<p class="hint">A seleção automática ainda aguarda a ativação do seletor Google no projeto da aplicação. Até lá, esta opção ficará indisponível.</p>':""}<p class="hint" id="sync-status">${googleToken?"A sincronização está ativa.":"Ainda não ligaste a tua conta."}</p><p class="hint">Conta atual: <strong>${esc(user?.email||"Não ligada")}</strong><br>Proprietário dos dados: <strong>${esc(ownerEmail)}</strong></p><a id="sheet-link" class="${meta?.spreadsheetId?"":"hidden"}" href="${meta?.spreadsheetId?"https://docs.google.com/spreadsheets/d/"+meta.spreadsheetId+"/edit":"#"}" target="_blank" rel="noopener">Abrir os dados</a></section>
<section class="panel"><h2>Utilizadores e permissões</h2><p class="hint">O teu nível de acesso: <strong>${meta?.accessRole==="owner"?"Proprietário":meta?.accessRole==="writer"?"Consulta (sem escrita na aplicação)":meta?.accessRole==="reader"?"Só leitura":"Por verificar"}</strong>. As permissões são verificadas na própria folha Google Sheets.</p><p class="hint">Os acessos são aplicados diretamente à folha partilhada do dojo.</p>${permissionError?`<p class="hint">${esc(permissionError)}</p>`:""}${permissionRows||'<p class="hint">Ainda não foi possível carregar a lista de permissões.</p>'}
${isOwner?'<form id="user-access-form" class="form-grid"><label class="span-all">Email da conta Google<input name="email" type="email" placeholder="pessoa@gmail.com" required></label><label class="span-all">Permissão<select name="role"><option value="reader">Só leitura</option></select></label><button class="button primary span-all" type="submit">Adicionar utilizador</button></form>':`<p class="hint">${googleToken?"Apenas o proprietário pode gerir os acessos.":"Liga a conta Google do proprietário para gerir os acessos."}</p>`}
</section>
<section class="panel"><h2>Cópias de segurança</h2><p class="hint">Define o dia do mês em que a aplicação deverá criar a cópia automática dos dados locais, depois de sincronizar com o Google Sheets.</p><form id="backup-settings-form" class="form-grid"><label>Dia do backup (1–28)<input name="day" type="number" min="1" max="28" step="1" value="${Number(backupSettings?.day)||8}" required></label><button class="button primary" type="submit">Guardar dia do backup</button></form><p class="hint">Dia configurado: <strong>${Number(backupSettings?.day)||8}</strong> de cada mês.</p><div class="quick-actions"><button class="button secondary" id="backup-export">Exportar dados</button><label class="button secondary file-button">Importar dados<input id="backup-import" type="file" accept="application/json" hidden></label></div></section>`;
}
function bind(root){
 root.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{current=b.dataset.nav;render(root);});
 root.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{current=b.dataset.go;render(root);});
 $("#refresh",root)?.addEventListener("click",()=>render(root));
 $("#new-student",root)?.addEventListener("click",()=>openStudent());
 $("#student-search",root)?.addEventListener("input",e=>root.querySelectorAll(".list-row[data-name]").forEach(r=>r.classList.toggle("hidden",!r.dataset.name.includes(e.target.value.toLowerCase()))));
 root.querySelectorAll("[data-edit-student]").forEach(b=>b.onclick=async()=>openStudent(await db.get("students",b.dataset.editStudent)));
 root.querySelectorAll("[data-view-student]").forEach(b=>b.onclick=()=>openStudentProfile(b.dataset.viewStudent));
 $("[data-close-profile]",root)?.addEventListener("click",()=>$("#student-profile-dialog",root).close());
 root.querySelectorAll("[data-delete-student]").forEach(b=>b.onclick=async()=>{if(await db.remove("students",b.dataset.deleteStudent))render(root);});
 $("#student-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f)),previous=d.id?await db.get("students",d.id):null;d.status=previous?.status||"active";d.modalities=[...f.querySelectorAll('[name="modalities"]:checked')].map(x=>x.value);d.monthlyFee=Number(d.monthlyFee);d.annualFee=Number(d.annualFee);if(!previous){d.createdAt=new Date().toISOString();d.enrollmentDate=today();}else if(previous.status==="inactive"&&d.status!=="inactive"){d.enrollmentDate=today();}else{d.createdAt=previous.createdAt;d.enrollmentDate=previous.enrollmentDate||previous.createdAt?.slice(0,10)||today();}const saved=await db.put("students",d);if(!previous){const year=String(new Date().getMonth()===11?new Date().getFullYear()+1:new Date().getFullYear());await db.put("studentEnrollments",{studentId:saved.id,eventType:"initial_enrollment",eventDate:today(),effectiveDate:today(),enrollmentYear:year,notes:"Registo inicial do aluno"});await db.put("debts",{studentId:saved.id,kind:"annual",period:year,amount:Number(saved.annualFee)||0,paid:0,status:"open"});}$("#student-dialog",root).close();render(root);});
 $("#enrollment-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await registerEnrollmentEvent(Object.fromEntries(new FormData(e.currentTarget)));alert("Acontecimento de inscrição registado.");render(root);}catch(err){alert(err.message);}});
 $("#attendance-modality",root)?.addEventListener("change",e=>{$("#attendance-students",root).innerHTML=attendanceStudentOptions(attendanceStudents,e.target.value);});
 $("#attendance-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,values=new FormData(form),studentIds=values.getAll("studentIds"),date=values.get("date"),modality=values.get("modality"),group=values.get("group");if(!studentIds.length){alert("Seleciona pelo menos um aluno.");return;}const existing=await db.all("attendance");let added=0;for(const studentId of studentIds){if(existing.some(a=>a.studentId===studentId&&a.date===date&&a.modality===modality&&a.group===group))continue;await db.put("attendance",{studentId,date,modality,group});added++;}alert(added+" presenças registadas.");render(root);});
 $("#generate-debts",root)?.addEventListener("click",async()=>{const n=await createMonthlyDebts();alert(n.length+" dívidas mensais criadas.");render(root);});
 root.querySelectorAll("[data-annul-debt]").forEach(b=>b.onclick=async()=>{const d=await db.get("debts",b.dataset.annulDebt);if(d&&confirm("Anular esta cobrança?")){await db.put("debts",{...d,status:"annulled"});render(root);}});
 root.querySelectorAll("[data-delete-debt]").forEach(b=>b.onclick=async()=>{if(await db.remove("debts",b.dataset.deleteDebt))render(root);});
 $("#payment-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await applyPayment(Object.fromEntries(new FormData(e.currentTarget)));alert("Pagamento registado.");render(root);}catch(err){alert(err.message);}});
 $("#new-event",root)?.addEventListener("click",()=>$("#event-dialog",root).showModal());
 $("#new-graduation",root)?.addEventListener("click",()=>$("#graduation-dialog",root).showModal());
 $("#graduation-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await recordGraduation(Object.fromEntries(new FormData(e.currentTarget)));$("#graduation-dialog",root).close();render(root);}catch(err){alert(err.message);}});
 root.querySelectorAll("[data-edit-schedule]").forEach(b=>b.onclick=async()=>{const row=await db.get("schedules",b.dataset.editSchedule),form=$("#schedule-form",root);if(!row||!form)return;for(const [key,value] of Object.entries(row))if(form.elements[key])form.elements[key].value=value;$("#schedule-form-title",root).textContent="Editar horário";$("#cancel-schedule-edit",root).hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});});
 $("#cancel-schedule-edit",root)?.addEventListener("click",()=>{const form=$("#schedule-form",root);form.reset();form.elements.id.value="";$("#schedule-form-title",root).textContent="Adicionar horário";$("#cancel-schedule-edit",root).hidden=true;});
 $("#schedule-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await saveSchedule(Object.fromEntries(new FormData(e.currentTarget)));render(root);}catch(err){alert(err.message);}});
 root.querySelectorAll("[data-delete-schedule]").forEach(b=>b.onclick=async()=>{if(await db.remove("schedules",b.dataset.deleteSchedule))render(root);});
 $("#event-form",root)?.addEventListener("submit",async e=>{e.preventDefault();await db.put("events",Object.fromEntries(new FormData(e.currentTarget)));$("#event-dialog",root).close();render(root);});
 root.querySelectorAll("[data-register-event]").forEach(b=>b.onclick=()=>{const f=$("#register-form",root);f.elements.eventId.value=b.dataset.registerEvent;$("#register-dialog",root).showModal();});
 root.querySelectorAll("[data-print-event]").forEach(b=>b.onclick=()=>printEventRoster(b.dataset.printEvent).catch(err=>alert("Não foi possível gerar a lista: "+err.message)));
 root.querySelectorAll("[data-toggle-registration]").forEach(b=>b.onclick=async()=>{const registration=await db.get("registrations",b.dataset.toggleRegistration);if(!registration)return;await db.put("registrations",{...registration,present:!registration.present});render(root);});
 $("#register-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));const duplicate=(await db.all("registrations")).some(r=>r.eventId===data.eventId&&r.studentId===data.studentId);if(duplicate){alert("Este aluno já está inscrito neste evento.");return;}await db.put("registrations",data);$("#register-dialog",root).close();render(root);});
 $("#google-login",root)?.addEventListener("click",async()=>{try{await loadGIS();await signInGoogle();googleToken="active";const signedIn=await googleUser();const saved=await db.get("meta","google");if(saved){saved.currentUserEmail=signedIn.email;await db.put("meta",saved);}$("#google-login",root).textContent="Conta Google ligada";$("#sync-status",root).textContent=saved?.spreadsheetId?"A preparar sincronização…":"Agora associa a folha partilhada ou cria o dojo se fores o proprietário.";render(root);}catch(err){const status=$("#sync-status",root);if(status)status.textContent=err.message;}});
 $("#select-shared-sheet",root)?.addEventListener("click",async()=>{try{const selected=await chooseSharedWorkbook();if(!selected)return;const user=await googleUser();await db.put("meta",{id:"google",spreadsheetId:selected.spreadsheetId,folderId:selected.folderId||"",ownerEmail:selected.ownerEmail||"",currentUserEmail:user.email,accessRole:selected.accessRole,connectedAt:new Date().toISOString()});googleToken="active";$("#sync-status",root).textContent="Folha associada. A sincronizar…";await runSync();}catch(err){$("#sync-status",root).textContent=err.message;}});
 $("#create-dojo-sheet",root)?.addEventListener("click",async()=>{if(!confirm("Esta opção cria a estrutura de dados do dojo na tua conta Google: uma folha Google Sheets com separadores próprios para alunos, modalidades, presenças, eventos, graduações, dívidas, pagamentos e restantes tabelas. Usa-a apenas se fores o proprietário e ainda não existir uma estrutura partilhada. Continuar?"))return;try{const created=await findOrCreateDojoWorkbook(),user=await googleUser();$("#sync-status",root).textContent="A preparar folhas e a carregar os dados locais…";const initialized=await initializeWorkbookData(created.spreadsheetId,db);await db.put("meta",{id:"google",...created,ownerEmail:user.email,currentUserEmail:user.email,accessRole:"owner",connectedAt:new Date().toISOString()});$("#sync-status",root).textContent=`${initialized.sheets} folhas verificadas; ${initialized.records} registos preparados. A sincronizar…`;await runSync();}catch(err){$("#sync-status",root).textContent=err.message;}});

 $("#user-access-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,values=Object.fromEntries(new FormData(f));try{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||!meta.ownerEmail||user.email.toLowerCase()!==meta.ownerEmail.toLowerCase())throw new Error("Só o proprietário da folha pode gerir os acessos.");if(user.email.toLowerCase()===values.email.trim().toLowerCase())throw new Error("A tua conta já é proprietária.");await grantFolderAccess(meta.spreadsheetId,values.email.trim(),values.role);alert("Permissão concedida. A Google enviará um convite por email.");render(root);}catch(err){alert("Não foi possível adicionar o utilizador: "+err.message);}});
 root.querySelectorAll("[data-revoke-user]").forEach(b=>b.onclick=async()=>{if(!confirm("Remover o acesso deste utilizador à folha partilhada do dojo?"))return;try{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||user.email.toLowerCase()!==String(meta.ownerEmail||"").toLowerCase())throw new Error("Só o proprietário pode remover acessos.");await revokeFolderAccess(meta.spreadsheetId,b.dataset.revokeUser);render(root);}catch(err){alert("Não foi possível remover o acesso: "+err.message);}});
 $("#install-app",root)?.addEventListener("click",installApp);
 $("#backup-settings-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const day=Number(new FormData(e.currentTarget).get("day"));if(!Number.isInteger(day)||day<1||day>28){alert("Escolhe um dia entre 1 e 28.");return;}await db.put("meta",{id:"backup-settings",day,updatedAt:new Date().toISOString()});alert("Dia do backup guardado.");render(root);});
 $("#backup-export",root)?.addEventListener("click",exportBackup);
 $("#backup-import",root)?.addEventListener("change",importBackup);
}
async function openStudentProfile(id){
 const [student,attendance,events,registrations,graduations,debts,payments,enrollments]=await Promise.all([db.get("students",id),db.all("attendance"),db.all("events"),db.all("registrations"),db.all("graduations"),db.all("debts"),db.all("payments"),db.all("studentEnrollments")]);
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
 section("Dados pessoais",'<p>Nascimento: '+datePT(student.birthDate)+'<br>Telefone: '+esc(student.phone1||"—")+(student.phone2?" / "+esc(student.phone2):"")+'<br>Email: '+esc(student.email1||"—")+(student.email2?" / "+esc(student.email2):"")+'</p><p>N.º associado: '+esc(student.memberNumber||"—")+'<br>Federação Karate: '+esc(student.karateFederationNumber||"—")+'<br>Federação Jiu-Jitsu: '+esc(student.jiuJitsuFederationNumber||"—")+'</p>')+
 section("Valores",'<p>Mensalidade: '+money(student.monthlyFee)+'<br>Anuidade: '+money(student.annualFee)+'</p>')+
 section("Inscrições",lines(studentEnrollments,x=>'<article class="list-row"><div>'+esc(({initial_enrollment:"Inscrição inicial",renewal:"Renovação",cancellation:"Cancelamento"})[x.eventType]||x.eventType)+'<small>'+datePT(x.effectiveDate)+'</small></div></article>',"Sem histórico de inscrições."))+
 section("Presenças recentes",lines(recentAttendance,x=>'<article class="list-row"><div>'+esc(x.modality)+' · '+esc(x.group)+'<small>'+datePT(x.date)+'</small></div></article>',"Sem presenças registadas."))+
 section("Graduações",lines(studentGrads,x=>'<article class="list-row"><div>'+esc(x.modality)+' · '+esc(x.belt)+'<small>'+datePT(x.date)+'</small></div></article>',"Sem graduações registadas."))+
 section("Estágios e competições",lines(eventRows,x=>'<article class="list-row"><div>'+esc(x.event.name)+'<small>'+esc(x.event.type)+' · '+datePT(x.event.date)+' · '+(x.registration.present?"Presente":"Inscrito")+'</small></div></article>',"Sem participações registadas."))+
 section("Financeiro",lines(studentDebts,x=>'<article class="list-row"><div>'+esc(x.kind==="annual"?"Anuidade":"Mensalidade")+' · '+esc(x.period)+'<small>'+esc(x.status)+'</small></div><strong>'+money(Math.max(0,Number(x.amount)-Number(x.paid||0)))+'</strong></article>',"Sem dívidas registadas.")+lines(studentPayments,x=>'<article class="list-row"><div>Pagamento · '+datePT(x.date)+'<small>'+esc(x.note||x.period||"")+'</small></div><strong>'+money(x.amount)+'</strong></article>',"Sem pagamentos registados."))+
 (student.notes?section("Notas",'<p>'+esc(student.notes)+'</p>'):"");
 $("#student-profile-dialog").showModal();
}
function openStudent(s=null){const d=$("#student-dialog");const f=$("#student-form");f.reset();$("#student-dialog-title").textContent=s?"Editar aluno":"Novo aluno";if(s){for(const [k,v] of Object.entries(s))if(f.elements[k])f.elements[k].value=v;f.elements.id.value=s.id;f.querySelectorAll('[name="modalities"]').forEach(c=>c.checked=(s.modalities||[]).includes(c.value));}d.showModal();}
async function loadGIS(){if(window.google?.accounts?.oauth2)return;await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.onload=resolve;s.onerror=()=>reject(new Error("Não foi possível carregar o login Google. Verifica a ligação à internet."));document.head.append(s);});}
async function installApp(){
 const button=$("#install-app"),hint=$("#install-hint");
 if(deferredInstall){
  const promptEvent=deferredInstall;deferredInstall=null;
  await promptEvent.prompt();
  const choice=await promptEvent.userChoice;
  if(hint)hint.textContent=choice.outcome==="accepted"?"Instalação iniciada. A aplicação ficará disponível no ecrã inicial.":"A instalação foi cancelada.";
  if(button)button.disabled=choice.outcome==="accepted";
  return;
 }
 if(hint)hint.textContent="Este navegador ainda não disponibilizou a instalação direta. Confirma que estás no Chrome, com a aplicação atualizada e a ligação segura, e tenta novamente. Se continuar indisponível, usa «Adicionar ao ecrã inicial» no menu do Chrome.";
}
window.addEventListener("beforeinstallprompt",e=>{
 e.preventDefault();deferredInstall=e;
 const button=$("#install-app"),hint=$("#install-hint");
 if(button){button.disabled=false;button.textContent="Instalar aplicação";}
 if(hint)hint.textContent="Instala a aplicação diretamente no teu telemóvel.";
});
window.addEventListener("appinstalled",()=>{
 deferredInstall=null;
 const button=$("#install-app"),hint=$("#install-hint");
 if(button){button.textContent="Aplicação instalada";button.disabled=true;}
 if(hint)hint.textContent="O Seichin Dojo já está instalado no teu dispositivo.";
});
async function exportBackup(){const data=await db.exportAll(),blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="seichin-dojo-backup-"+today()+".json";a.click();URL.revokeObjectURL(url);}
async function importBackup(e){const file=e.target.files?.[0];if(!file)return;try{const result=await db.importAll(JSON.parse(await file.text()));alert("Cópia restaurada: "+result.records+" registos em "+result.tables+" tabelas. A cópia substituiu os dados locais e ficou preparada para sincronização.");render($("#app"));}catch(err){alert("Erro ao importar: "+err.message);}e.target.value="";}
async function restoreGoogleSession(){if(!googleConfigured()||!navigator.onLine)return;try{await loadGIS();await signInGoogle("");googleToken="active";const user=await googleUser();const meta=await db.get("meta","google");if(meta){meta.currentUserEmail=user.email;await db.put("meta",meta);}await runSync();}catch{}}
export function renderShell(root){render(root);checkDebtGeneration();restoreGoogleSession();}
