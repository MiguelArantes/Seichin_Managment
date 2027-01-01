import * as db from "../../data/repository.js";
import {today,escapeHtml as esc} from "../utils.js";
import {ageGroup,ageOn,datePT,dashboardData,graduationAlerts,birthdays} from "../../domain/dojo.js";
import {potentialChurn} from "../../domain/dojo-insights.js";
import {birthdaysThisWeek} from "../../domain/calendar-rules.js";

export async function dashboardView(){
 const d=await dashboardData();
 const [alerts,allBirthdays,students,attendance,churn]=await Promise.all([graduationAlerts(),birthdays(),db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("attendance"),potentialChurn()]);
 const bday=birthdaysThisWeek(allBirthdays);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const recent=attendance.filter(a=>new Date(a.date+"T00:00:00")>=cutoff);
 const presentIds=new Set(recent.map(a=>a.studentId));
 const activeStudents=students.filter(s=>s.status!=="inactive");
 const presentCount=presentIds.size;
 const birthdayRows=bday.slice(0,8).map(s=>"<article class=\"list-row\"><div><strong>"+esc(s.name)+"</strong><small>"+datePT(s.next.toISOString().slice(0,10))+"</small></div><strong>"+(s.days===0?"Hoje":s.days+" dias")+"</strong></article>").join("");
 const graduationRows=alerts.map(a=>"<article class=\"list-row\"><div><strong>"+esc(a.student.name)+"</strong><small>"+esc(a.modality)+" · Última graduação: "+datePT(a.lastDate)+"</small></div><strong>"+a.days+" dias</strong></article>").join("");
 const churnRows=churn.map(item=>"<article class=\"list-row churn-row\"><div><strong>"+esc(item.student.name)+"</strong><small>"+(item.hasAttendance?"Última presença: ":"Inscrição: ")+datePT(item.lastDate)+"</small></div><div class=\"churn-meta\"><span class=\"churn-chip churn-"+item.risk+"\">"+(item.risk==="yellow"?"Atenção":item.risk==="orange"?"Alerta":"Risco elevado")+"</span><strong>"+item.days+" dias</strong></div></article>").join("");
 const collapsiblePanel=(title,count,rows,emptyText)=>"<details class=\"panel dashboard-collapsible\"><summary class=\"dashboard-collapsible-summary\"><h2>"+title+"</h2><span class=\"dashboard-panel-count\">"+count+" alunos</span></summary>"+(rows||'<p class="empty">'+emptyText+'</p>')+"</details>";
 const notices=collapsiblePanel("Ritual Aniversário",bday.length,birthdayRows,"Não há aniversários esta semana.")+collapsiblePanel("Próximas graduações",alerts.length,graduationRows,"Não há graduações a acompanhar.")+collapsiblePanel("Risco de abandono",churn.length,churnRows,"Não há alunos ativos com 7 ou mais dias sem presença.");
 const detailRows=d.modalities.map(m=>`<div class="dashboard-total-detail"><strong>${esc(m.name)}</strong><span>${m.active} / ${m.enrolled}</span></div>`);
 const ageRanges=["3–5","6–8","9–12","13–17"];
 ageRanges.forEach(range=>{
  const group=activeStudents.filter(s=>ageGroup(ageOn(today(),s.birthDate))===range);
  const groupIds=new Set(group.map(s=>s.id));
  const present=new Set(recent.filter(a=>groupIds.has(a.studentId)).map(a=>a.studentId));
  detailRows.push(`<div class="dashboard-total-detail"><strong>${range}</strong><span>${present.size} / ${group.length}</span></div>`);
 });
 const over13=activeStudents.filter(s=>ageOn(today(),s.birthDate)>=13&&(s.modalities||[]).some(m=>m==="Jiu-Jitsu"||m==="Defesa Pessoal"));
 const over13Ids=new Set(over13.map(s=>s.id));
 const over13Present=new Set(recent.filter(a=>over13Ids.has(a.studentId)&&(a.modality==="Jiu-Jitsu"||a.modality==="Defesa Pessoal")).map(a=>a.studentId));
 detailRows.push(`<div class="dashboard-total-detail"><strong>13+</strong><span>${over13Present.size} / ${over13.length}</span></div>`);
 const adultGroup=activeStudents.filter(s=>ageOn(today(),s.birthDate)>=18);
 const adultIds=new Set(adultGroup.map(s=>s.id));
 const adultPresent=new Set(recent.filter(a=>adultIds.has(a.studentId)).map(a=>a.studentId));
 detailRows.push(`<div class="dashboard-total-detail"><strong>18+</strong><span>${adultPresent.size} / ${adultGroup.length}</span></div>`);
 const totalPanel=`<details class="panel dashboard-total-disclosure"><summary class="dashboard-collapsible-summary"><h2>Total</h2><span class="dashboard-panel-count">${presentCount} P / ${activeStudents.length} A</span></summary><div class="dashboard-total-details">${detailRows.join("")}<div class="dashboard-total-hint">presentes / ativos</div></div></details>`;
 return `<div class="page-head"><div><p class="eyebrow">SEICHIN DOJO</p><h1>Resumo</h1></div></div>${totalPanel}${notices}`;
}
