import * as db from "../../data/repository.js";
import {today} from "../utils.js";
import {printDojoRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

function studentAge(birthDate,referenceDate=new Date()){
 if(!birthDate)return "—";
 const birth=new Date(birthDate+"T00:00:00");
 if(!Number.isFinite(birth.getTime()))return "—";
 let age=referenceDate.getFullYear()-birth.getFullYear();
 if(referenceDate.getMonth()<birth.getMonth()||
  (referenceDate.getMonth()===birth.getMonth()&&referenceDate.getDate()<birth.getDate()))age--;
 return age;
}

function filterStudentsForRoster(students,{query="",modality="all",enrollment="active"}={}){
 const normalizedQuery=String(query).toLowerCase();
 return students
  .filter(student=>student.status!=="deleted")
  .filter(student=>enrollment==="all"||
   (enrollment==="active"?student.status!=="inactive":student.status==="inactive"))
  .filter(student=>String(student.name||"").toLowerCase().includes(normalizedQuery))
  .filter(student=>modality==="all"||(student.modalities||[]).includes(modality));
}

async function printFilteredStudentRoster(root){
 const students=await db.all("students");
 const selected=filterStudentsForRoster(students,{
  query:$("#student-search",root)?.value||"",
  modality:$("#student-modality-filter",root)?.value||"all",
  enrollment:$("#student-enrollment-filter",root)?.value||"active"
 });
 if(!selected.length){
  alert("Não existem alunos para incluir na lista.");
  return;
 }
 const referenceDate=new Date();
 const rows=selected
  .sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"pt-PT"))
  .map(student=>[
   student.name,
   studentAge(student.birthDate,referenceDate),
   (student.modalities||[]).join(" · ")||"—",
   student.status==="inactive"?"Não inscrito":"Inscrito"
  ]);
 printDojoRoster(
  "Lista de alunos",
  "Relação de alunos do Seichin Dojo",
  rows,
  ["Nome do aluno","Idade","Modalidades","Inscrição"]
 );
}

function bindStudentProfileActions(root,{openStudent,openStudentProfile,render,setCurrent}){
 root.querySelectorAll("[data-edit-student]").forEach(button=>{
  button.onclick=async()=>{
   try{
    await openStudent(await db.get("students",button.dataset.editStudent));
   }catch(error){
    alert(error.message);
   }
  };
 });

 root.querySelectorAll("[data-view-student]").forEach(button=>{
  button.onclick=()=>openStudentProfile(button.dataset.viewStudent);
 });

 $("[data-close-profile]",root)?.addEventListener("click",()=>{
  $("#student-profile-dialog",root).close();
 });

 $("#student-profile-content",root)?.addEventListener("click",async event=>{
  const button=event.target.closest("[data-profile-action]");
  if(!button)return;

  const {studentId:id,profileAction:action}=button.dataset;
  $("#student-profile-dialog",root).close();

  if(action==="edit"){
   await openStudent(await db.get("students",id));
   return;
  }
  if(action==="payment"){
   setCurrent("finance");
   await render(root);
   const form=$("#payment-form",root);
   if(form){
    form.elements.studentId.value=id;
    form.scrollIntoView({behavior:"smooth",block:"start"});
   }
   return;
  }
  if(action==="graduation"){
   setCurrent("graduations");
   await render(root);
   const form=$("#graduation-form",root);
   if(form)form.elements.studentId.value=id;
   $("#graduation-dialog",root)?.showModal();
   return;
  }
  if(action==="event"){
   setCurrent("events");
   render(root);
  }
 });
}

function bindStudentDeletion(root,{withButtonFeedback,render}){
 root.querySelectorAll("[data-delete-student]").forEach(button=>{
  button.onclick=async()=>{
   const confirmed=confirm("Queres marcar este aluno como apagado? O histórico será mantido, mas o aluno deixará de aparecer na aplicação.");
   if(!confirmed)return;
   try{
    await withButtonFeedback(button,async()=>{
     const student=await db.get("students",button.dataset.deleteStudent);
     if(!student)throw new Error("Não foi possível encontrar este aluno.");
     await db.put("students",{...student,status:"deleted"});
     await render(root);
    },{busy:"A actualizar…"});
   }catch(error){
    console.error("Falha ao desactivar aluno",error);
    alert(error?.message||"Não foi possível actualizar o aluno. Tenta novamente.");
   }
  };
 });
}

function buildNewStudentWrites(student){
 const year=String(new Date().getMonth()===11?
  new Date().getFullYear()+1:new Date().getFullYear());
 const studentId=db.uuid();
 student.id=studentId;
 const writes=[
  {table:"students",value:student},
  {
   table:"studentEnrollments",
   value:{
    studentId,
    eventType:"initial_enrollment",
    eventDate:today(),
    effectiveDate:today(),
    enrollmentYear:year,
    notes:"Registo inicial do aluno"
   }
  }
 ];
 if(Number(student.annualFee)>0){
  writes.push({
   table:"debts",
   value:{
    studentId,
    kind:"annual",
    period:year,
    amount:Number(student.annualFee),
    paid:0,
    status:"open"
   }
  });
 }
 return writes;
}

async function saveStudentForm(form){
 const data=Object.fromEntries(new FormData(form));
 const previous=data.id?await db.get("students",data.id):null;
 data.status=previous?.status||"active";
 data.modalities=[...form.querySelectorAll('[name="modalities"]:checked')].map(input=>input.value);
 data.classIds=[...form.querySelectorAll('[name="classIds"]:checked')].map(input=>input.value);
 data.monthlyFee=Number(data.monthlyFee);
 data.annualFee=Number(data.annualFee);

 if(!previous){
  data.createdAt=new Date().toISOString();
  data.enrollmentDate=today();
  await db.putMany(buildNewStudentWrites(data));
  return;
 }

 if(previous.status==="inactive"&&data.status!=="inactive"){
  data.enrollmentDate=today();
 }else{
  data.createdAt=previous.createdAt;
  data.enrollmentDate=previous.enrollmentDate||previous.createdAt?.slice(0,10)||today();
 }
 await db.put("students",data);
}

export function bindStudentHandlers(root,{openStudent,openStudentProfile,withButtonFeedback,render,setCurrent}){
 $("#print-students",root)?.addEventListener("click",()=>printFilteredStudentRoster(root));
 bindStudentProfileActions(root,{openStudent,openStudentProfile,render,setCurrent});
 bindStudentDeletion(root,{withButtonFeedback,render});

 $("#student-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   await saveStudentForm(event.currentTarget);
   $("#student-dialog",root).close();
   await render(root);
  }catch(error){
   alert(error?.message||"Não foi possível guardar o aluno.");
  }
 });
}
