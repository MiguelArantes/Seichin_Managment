import * as db from "../../data/repository.js";
import {today} from "../utils.js";
import {printDojoRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindStudentHandlers(root,{openStudent,openStudentProfile,withButtonFeedback,render,setCurrent}){
$("#print-students",root)?.addEventListener("click",async()=>{const students=(await db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted"))).filter(s=>s.status!=="deleted"),query=$("#student-search",root)?.value.toLowerCase()||"",modality=$("#student-modality-filter",root)?.value||"all",enrollment=$("#student-enrollment-filter",root)?.value||"active";const selected=students.filter(s=>s.status!=="deleted"&&(enrollment==="all"||(enrollment==="active"?s.status!=="inactive":s.status==="inactive"))&&String(s.name||"").toLowerCase().includes(query)&&(modality==="all"||(s.modalities||[]).includes(modality)));if(!selected.length){alert("Não existem alunos para incluir na lista.");return;}const now=new Date(),age=b=>{if(!b)return "—";const d=new Date(b+"T00:00:00");let n=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))n--;return Number.isFinite(n)?n:"—";};printDojoRoster("Lista de alunos","Relação de alunos do Seichin Dojo",selected.sort((a,b)=>a.name.localeCompare(b.name,"pt-PT")).map(s=>[s.name,age(s.birthDate),(s.modalities||[]).join(" · ")||"—",s.status==="inactive"?"Não inscrito":"Inscrito"]),["Nome do aluno","Idade","Modalidades","Inscrição"]);});
 root.querySelectorAll("[data-edit-student]").forEach(b=>b.onclick=async()=>{try{await openStudent(await db.get("students",b.dataset.editStudent));}catch(err){alert(err.message);}});
 root.querySelectorAll("[data-view-student]").forEach(b=>b.onclick=()=>openStudentProfile(b.dataset.viewStudent));
 $("[data-close-profile]",root)?.addEventListener("click",()=>$("#student-profile-dialog",root).close());
 $("#student-profile-content",root)?.addEventListener("click",async e=>{const button=e.target.closest("[data-profile-action]");if(!button)return;const id=button.dataset.studentId,action=button.dataset.profileAction;$("#student-profile-dialog",root).close();if(action==="edit"){await openStudent(await db.get("students",id));return;}if(action==="payment"){setCurrent("finance");await render(root);const form=$("#payment-form",root);if(form){form.elements.studentId.value=id;form.scrollIntoView({behavior:"smooth",block:"start"});}return;}if(action==="graduation"){setCurrent("graduations");await render(root);const form=$("#graduation-form",root);if(form)form.elements.studentId.value=id;$("#graduation-dialog",root)?.showModal();return;}if(action==="event"){setCurrent("events");render(root);}});
 root.querySelectorAll("[data-delete-student]").forEach(b=>b.onclick=async()=>{if(!confirm("Queres marcar este aluno como apagado? O histórico será mantido, mas o aluno deixará de aparecer na aplicação."))return;try{await withButtonFeedback(b,async()=>{const student=await db.get("students",b.dataset.deleteStudent);if(!student)throw new Error("Não foi possível encontrar este aluno.");await db.put("students",{...student,status:"deleted"});await render(root);},{busy:"A actualizar…"});}catch(err){console.error("Falha ao desactivar aluno",err);alert(err?.message||"Não foi possível actualizar o aluno. Tenta novamente.");}});
 $("#student-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f)),previous=d.id?await db.get("students",d.id):null;d.status=previous?.status||"active";d.modalities=[...f.querySelectorAll('[name="modalities"]:checked')].map(x=>x.value);d.classIds=[...f.querySelectorAll('[name="classIds"]:checked')].map(x=>x.value);d.monthlyFee=Number(d.monthlyFee);d.annualFee=Number(d.annualFee);if(!previous){d.createdAt=new Date().toISOString();d.enrollmentDate=today();}else if(previous.status==="inactive"&&d.status!=="inactive"){d.enrollmentDate=today();}else{d.createdAt=previous.createdAt;d.enrollmentDate=previous.enrollmentDate||previous.createdAt?.slice(0,10)||today();}if(!previous){
 const year=String(new Date().getMonth()===11?new Date().getFullYear()+1:new Date().getFullYear());
 const studentId=db.uuid();d.id=studentId;
 const writes=[
  {table:"students",value:d},
  {table:"studentEnrollments",value:{studentId,eventType:"initial_enrollment",eventDate:today(),effectiveDate:today(),enrollmentYear:year,notes:"Registo inicial do aluno"}}
 ];
 if(Number(d.annualFee)>0)writes.push({table:"debts",value:{studentId,kind:"annual",period:year,amount:Number(d.annualFee),paid:0,status:"open"}});
 await db.putMany(writes);
}else await db.put("students",d);
$("#student-dialog",root).close();render(root);});
}
