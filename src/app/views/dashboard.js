import * as db from "../../data/repository.js";
import {today,escapeHtml as esc} from "../utils.js";
import {ageGroup,ageOn,datePT,dashboardData,graduationAlerts,birthdays} from "../../domain/dojo.js";
import {potentialChurn} from "../../domain/dojo-insights.js";

export async function dashboardView(){
 const d=await dashboardData();
 const [alerts,bday,students,attendance,churn]=await Promise.all([graduationAlerts(),birthdays(),db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("attendance"),potentialChurn()]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const recent=attendance.filter(a=>new Date(a.date+"T00:00:00")>=cutoff);
 const presentIds=new Set(recent.map(a=>a.studentId));
 const activeStudents=students.filter(s=>s.status!=="inactive");
 const presentCount=presentIds.size;
 const birthdayRows=bday.slice(0,8).map(s=>"<article class=\"list-row\"><div><strong>"+esc(s.name)+"</strong><small>"+datePT(s.next.toISOString().slice(0,10))+"</small></div><strong>"+(s.days===0?"Hoje":s.days+" dias")+"</strong></article>").join("");
 const graduationRows=alerts.map(a=>"<article class=\"list-row\"><div><strong>"+esc(a.student.name)+"</strong><small>"+esc(a.modality)+" · Última graduação: "+datePT(a.lastDate)+"</small></div><strong>"+a.days+" dias</strong></article>").join("");
 const churnRows=churn.map(item=>"<article class=\"list-row churn-row\"><div><strong>"+esc(item.student.name)+"</strong><small>Última presença: "+datePT(item.lastDate)+"</small></div><div class=\"churn-meta\"><span class=\"churn-chip churn-"+item.risk+"\">"+(item.risk==="yellow"?"Atenção":item.risk==="orange"?"Alerta":"Risco elevado")+"</span><strong>"+item.days+" dias</strong></div></article>").join("");
 const collapsiblePanel=(title,count,rows,emptyText)=>"<details class=\"panel dashboard-collapsible\"><summary class=\"dashboard-collapsible-summary\"><h2>"+title+"</h2><span class=\"dashboard-panel-count\">"+count+" atletas</span></summary>"+(rows||'<p class="empty">'+emptyText+'</p>')+"</details>";
 const notices=collapsiblePanel("Aniversários",bday.slice(0,8).length,birthdayRows,"Não há aniversários próximos.")+collapsiblePanel("Próximas graduações",alerts.length,graduationRows,"Não há graduações a acompanhar.")+collapsiblePanel("Risco de abandono",churn.length,churnRows,"Não há alunos ativos com 7 ou mais dias sem presença.");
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
