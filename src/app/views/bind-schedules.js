import * as db from "../../data/repository.js";
import {saveSchedule} from "../../domain/dojo.js";
import {trainingGroupsForModality} from "../../domain/training-catalog.js";

const $=(selector,root=document)=>root.querySelector(selector);

function openScheduleEditor(button,root){
 const rowPromise=db.get("schedules",button.dataset.editSchedule);
 return rowPromise.then(row=>{
  const form=$("#schedule-form",root);
  if(!row||!form)return;
  form.elements.modality.value=row.modality;
  form.elements.modality.dispatchEvent(new Event("change"));
  for(const [key,value] of Object.entries(row)){
   if(form.elements[key])form.elements[key].value=value;
  }
  $("#schedule-form-title",root).textContent="Editar horário";
  $("#cancel-schedule-edit",root).hidden=false;
  form.scrollIntoView({behavior:"smooth",block:"start"});
 });
}

function resetScheduleEditor(root){
 const form=$("#schedule-form",root);
 if(!form)return;
 form.reset();
 form.elements.id.value="";
 $("#schedule-form-title",root).textContent="Adicionar horário";
 $("#cancel-schedule-edit",root).hidden=true;
}

async function scheduleHasHistory(scheduleId){
 const attendance=await db.all("attendance");
 return attendance.some(row=>row.scheduleId===scheduleId);
}

async function scheduleHasStudents(scheduleId){
 const students=await db.all("students");
 return students.some(student=>
  student.status!=="deleted"&&(student.classIds||[]).includes(scheduleId)
 );
}

async function deleteSchedule(button,root,render){
 const scheduleId=button.dataset.deleteSchedule;
 if(await scheduleHasHistory(scheduleId)){
  alert("Este horário já está associado a presenças. Não pode ser eliminado; edita-o ou mantém-no no histórico.");
  return;
 }
 if(await scheduleHasStudents(scheduleId)){
  alert("Este horário está associado a alunos. Remove primeiro as associações habituais nas respectivas fichas.");
  return;
 }
 if(await db.remove("schedules",scheduleId))await render(root);
}

export function bindScheduleHandlers(root,{render}){
 root.querySelectorAll("[data-edit-schedule]").forEach(button=>{
  button.addEventListener("click",async()=>{
   try{await openScheduleEditor(button,root);}
   catch(error){alert(error?.message||"Não foi possível abrir o horário.");}
  });
 });
 $("#cancel-schedule-edit",root)?.addEventListener("click",()=>resetScheduleEditor(root));
 $("#schedule-modality",root)?.addEventListener("change",event=>{
  const select=$("#schedule-group",root),groups=trainingGroupsForModality(event.target.value),previous=select.value;
  select.innerHTML=groups.map(group=>"<option>"+group+"</option>").join("");
  if(groups.includes(previous))select.value=previous;
 });
 $("#schedule-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   await saveSchedule(Object.fromEntries(new FormData(event.currentTarget)));
   await render(root);
  }catch(error){alert(error?.message||"Não foi possível guardar o horário.");}
 });
 root.querySelectorAll("[data-delete-schedule]").forEach(button=>{
  button.addEventListener("click",async()=>{
   try{await deleteSchedule(button,root,render);}
   catch(error){alert(error?.message||"Não foi possível eliminar o horário.");}
  });
 });
}
