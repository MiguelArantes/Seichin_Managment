import * as db from "../../data/repository.js";
import {today,escapeHtml as esc} from "../utils.js";
import {MODALITIES,AGE_GROUPS,datePT} from "../../domain/dojo.js";
import {attendanceRoster} from "../../domain/attendance-rules.js";
import {trainingGroupsForModality} from "../../domain/training-catalog.js";

export function attendanceStudentOptions(students,modality,scheduleId="",schedules=[],group=""){
 const {regular,other}=attendanceRoster(students,modality,scheduleId,schedules,group);
 const option=s=>`<label class="check"><input type="checkbox" name="studentIds" value="${esc(s.id)}"> ${esc(s.name)}</label>`;
 return `<div class="form-grid"><div><h3>${scheduleId?"Alunos inscritos nesta turma":"Alunos habituais"}</h3>${regular.map(option).join("")||'<p class="empty">Sem alunos inscritos nesta turma.</p>'}</div>${scheduleId?"":`<div><h3>Outros alunos</h3><p class="hint">Também podem frequentar esta aula.</p>${other.map(option).join("")||'<p class="empty">Sem outros alunos ativos.</p>'}</div>`}</div>`;
}

export async function attendanceView(){
 const [students,rows,schedules]=await Promise.all([db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted")),db.all("attendance"),db.all("schedules")]);
 const active=students.filter(s=>s.status!=="inactive"),firstMod=MODALITIES[0];
 const dayNames=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
 const scheduleOptions=date=>{const day=dayNames[new Date(date+"T00:00:00").getDay()];return schedules.filter(s=>s.day===day).sort((a,b)=>a.time.localeCompare(b.time)).map(s=>`<option value="${esc(s.id)}">${esc(s.time)} · ${esc(s.modality)} · ${esc(s.group)} · ${esc(s.name||"Turma")}</option>`).join("");};
 const groupOptions=modality=>trainingGroupsForModality(modality).map(group=>`<option>${esc(group)}</option>`).join("");
 const content=`<div class="page-head"><div><p class="eyebrow">TREINOS</p><h1>Presenças</h1></div><button class="button secondary" id="create-schedule-shortcut">+ Criar horário / turma</button></div>
 <form class="panel form-grid" id="attendance-form">
 <label>Data<input type="date" name="date" id="attendance-date" value="${today()}" required></label>
 <label>Horário / turma<select name="scheduleChoice" id="attendance-schedule"><option value="">Escolher manualmente · todas as turmas</option>${scheduleOptions(today())}</select></label>
 <label>Modalidade<select name="modality" id="attendance-modality">${MODALITIES.map(m=>`<option>${m}</option>`).join("")}</select></label>
 <label>Turma<select name="group">${groupOptions(firstMod)}</select></label>
 <div class="span-all"><h2>Alunos presentes</h2><p class="hint">Seleciona os alunos presentes na turma escolhida.</p><div id="attendance-students">${attendanceStudentOptions(active,firstMod,"",schedules,trainingGroupsForModality(firstMod)[0])}</div></div>
 <button class="button primary span-all" type="submit">Registar presenças selecionadas</button></form>
 <section class="panel"><h2>Registos recentes</h2>${rows.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50).map(a=>{const s=students.find(x=>x.id===a.studentId);return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno removido")}</strong><small>${esc(a.modality)} · ${esc(a.group)}${a.scheduleId?" · "+esc(schedules.find(x=>x.id===a.scheduleId)?.name||"Horário associado"):""} · ${datePT(a.date)}</small></div></article>`;}).join("")||'<p class="empty">Ainda não há presenças.</p>'}</section>`;
 return {content,students,schedules};
}
