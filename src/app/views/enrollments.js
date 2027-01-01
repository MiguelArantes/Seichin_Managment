import * as db from "../../data/repository.js";
import {escapeHtml as esc,today} from "../utils.js";
import {datePT} from "../../domain/formatters.js";

async function enrollmentsView(){
 const [allStudents,allEvents]=await Promise.all([db.all("students"),db.all("studentEnrollments")]);
 const students=allStudents.filter(s=>s.status!=="deleted");
 const visibleStudentIds=new Set(students.map(student=>student.id));
 const ordered=allEvents.filter(event=>visibleStudentIds.has(event.studentId)).sort((a,b)=>(b.effectiveDate||"").localeCompare(a.effectiveDate||""));
 return `<div class="page-head"><div><p class="eyebrow">CICLO DE VIDA DO ALUNO</p><h1>Inscrições</h1></div></div><form class="panel form-grid" id="enrollment-form"><h2 class="span-all">Registar acontecimento</h2><label>Aluno<select name="studentId" required><option value="">Selecionar aluno</option>${students.map(s=>`<option value="${s.id}">${esc(s.name)} · ${s.status==="inactive"?"Inativo":"Ativo"}</option>`).join("")}</select></label><label>Tipo<select name="eventType"><option value="initial_enrollment">Inscrição inicial</option><option value="renewal">Renovação anual</option><option value="cancellation">Cancelamento</option></select></label><label>Data efetiva<input name="effectiveDate" type="date" value="${today()}" required></label><label>Ano de inscrição<input name="enrollmentYear" type="number" min="2000" max="2100" value="${new Date().getMonth()===11?new Date().getFullYear()+1:new Date().getFullYear()}"></label><label class="span-all">Notas<input name="notes"></label><button class="button primary span-all" type="submit">Registar</button></form><section class="panel"><h2>Histórico</h2>${ordered.map(e=>{const s=students.find(x=>x.id===e.studentId);const label={initial_enrollment:"Inscrição inicial",renewal:"Renovação anual",cancellation:"Cancelamento"}[e.eventType]||e.eventType;return `<article class="list-row"><div><strong>${esc(s?.name||"Aluno não identificado")}${s?.status==="deleted"?" · removido":""}</strong><small>${label} · ${datePT(e.effectiveDate)} · ${esc(e.enrollmentYear||"")}${e.notes?" · "+esc(e.notes):""}</small></div><span class="hint">Histórico</span></article>`;}).join("")||'<p class="empty">Ainda não existem acontecimentos de inscrição.</p>'}</section>`;
}
export {enrollmentsView};
