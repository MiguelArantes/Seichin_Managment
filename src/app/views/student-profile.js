import * as db from "../../data/repository.js";
import {escapeHtml as esc} from "../utils.js";
import {money,datePT} from "../../domain/dojo.js";
import {normalizeModalityLabel} from "../../domain/training-catalog.js";

const $=(selector,root=document)=>root.querySelector(selector);

export async function openStudentProfile(id){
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
 $("#student-profile-content").innerHTML='<div class="profile-summary"><strong>'+esc(student.name)+'</strong><p>'+esc((student.modalities||[]).map(normalizeModalityLabel).join(" · ")||"Sem modalidade")+' · '+(student.status==="inactive"?"Inativo":"Ativo")+'</p></div>'+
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

export async function openStudent(student=null){
 const dialog=$("#student-dialog"),form=$("#student-form");
 form.reset();$("#student-dialog-title").textContent=student?"Editar aluno":"Novo aluno";
 if(student){for(const [key,value] of Object.entries(student))if(form.elements[key])form.elements[key].value=value;form.elements.id.value=student.id;form.querySelectorAll('[name="modalities"]').forEach(control=>control.checked=(student.modalities||[]).some(value=>normalizeModalityLabel(value)===control.value));}
 const schedules=await db.all("schedules");
 $("#student-schedule-options").innerHTML=schedules.length?schedules.sort((a,b)=>a.day.localeCompare(b.day)||a.time.localeCompare(b.time)).map(row=>'<label class="check"><input type="checkbox" name="classIds" value="'+esc(row.id)+'" '+((student?.classIds||[]).includes(row.id)?"checked":"")+"> "+esc(row.day)+" · "+esc(row.time)+" · "+esc(row.modality)+" · "+esc(row.group)+" · "+esc(row.name||"Turma")+"</label>").join(""):'<p class="empty">Cria primeiro os horários no separador Horários.</p>';
 dialog.showModal();
}
