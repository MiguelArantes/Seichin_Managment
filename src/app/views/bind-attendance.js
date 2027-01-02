import {newAttendanceEntries} from "../../domain/attendance-rules.js";
import {trainingGroupsForModality} from "../../domain/training-catalog.js";

const $=(selector,root=document)=>root.querySelector(selector);

function bindScheduleSelection(root,api){
 const {attendanceSchedules,setSelectedSchedule,attendanceStudents,attendanceStudentOptions}=api;
 let selectedSchedule=api.getSelectedSchedule();

 const restoreSelectedSchedule=()=>{
  const schedule=attendanceSchedules.find(row=>row.id===selectedSchedule);
  if(!schedule)return false;
  $("#attendance-modality",root).value=schedule.modality;
  $("#attendance-form",root).elements.group.value=schedule.group;
  return true;
 };

 const updateStudents=()=>{
  $("#attendance-students",root).innerHTML=attendanceStudentOptions(
   attendanceStudents,
   $("#attendance-modality",root).value,
   selectedSchedule,
   attendanceSchedules,
   $("#attendance-form",root).elements.group.value
  );
 };

 $("#attendance-modality",root)?.addEventListener("change",event=>{
  const groupSelect=$("#attendance-form",root).elements.group,groups=trainingGroupsForModality(event.target.value),previous=groupSelect.value;
  groupSelect.innerHTML=groups.map(group=>"<option>"+group+"</option>").join("");
  if(groups.includes(previous))groupSelect.value=previous;
  if(restoreSelectedSchedule())return;
  $("#attendance-students",root).innerHTML=attendanceStudentOptions(
   attendanceStudents,event.target.value,"",attendanceSchedules,groupSelect.value
  );
 });

 $("#attendance-form",root)?.elements.group.addEventListener("change",()=>{
  if(restoreSelectedSchedule())return;
  updateStudents();
 });

 $("#attendance-schedule",root)?.addEventListener("change",event=>{
  const schedule=attendanceSchedules.find(item=>item.id===event.target.value);
  selectedSchedule=schedule?.id||"";
  setSelectedSchedule(selectedSchedule);
  if(schedule){
   const modality=$("#attendance-modality",root),group=$("#attendance-form",root).elements.group;
   modality.value=schedule.modality;
   const groups=trainingGroupsForModality(schedule.modality);
   group.innerHTML=groups.map(item=>"<option>"+item+"</option>").join("");
   group.value=schedule.group;
  }
  updateStudents();
 });

 const clearSelectedSchedule=()=>{selectedSchedule="";setSelectedSchedule("");};
 return {updateStudents,clearSelectedSchedule};
}

function bindAttendanceDate(root,api,updateStudents,clearSelectedSchedule){
 const {attendanceSchedules,setSelectedSchedule,esc}=api;
 $("#attendance-date",root)?.addEventListener("change",event=>{
  const date=event.target.value;
  const dayNames=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
  const day=dayNames[new Date(date+"T00:00:00").getDay()];
  const select=$("#attendance-schedule",root);

  clearSelectedSchedule();
  if(select){
   select.value="";
   select.innerHTML='<option value="">Escolher manualmente · todas as turmas</option>'+
    attendanceSchedules
     .filter(schedule=>schedule.day===day)
     .sort((a,b)=>a.time.localeCompare(b.time))
     .map(schedule=>`<option value="${esc(schedule.id)}">${esc(schedule.time)} · ${esc(schedule.modality)} · ${esc(schedule.group)} · ${esc(schedule.name||"Turma")}</option>`)
     .join("");
  }
  updateStudents();
 });
}

async function submitAttendance(event,root,api){
 event.preventDefault();
 const form=event.currentTarget;
 const values=new FormData(form);
 const studentIds=values.getAll("studentIds");
 const date=values.get("date");
 const modality=values.get("modality");
 const group=values.get("group");
 const scheduleId=values.get("scheduleChoice")||"";

 if(!studentIds.length){
  alert("Seleciona pelo menos um aluno.");
  return;
 }

 const existing=await api.db.all("attendance");
 const writes=newAttendanceEntries(studentIds,existing,{date,modality,group,scheduleId});
 await api.db.putMany(writes);
 alert(writes.length+" presenças registadas.");
 await api.render(root);
}

export function bindAttendanceHandlers(root,api){
 const scheduleBinding=bindScheduleSelection(root,api);
 bindAttendanceDate(root,api,scheduleBinding.updateStudents,scheduleBinding.clearSelectedSchedule);
 $("#attendance-form",root)?.addEventListener("submit",event=>submitAttendance(event,root,api));
}
