import {all} from "../data/repository.js";
import {activeOnDate} from "./enrollment-rules.js";
import {MODALITIES} from "./dojo-constants.js";
import {GRADUATION_SYSTEMS} from "./training-catalog.js";

export async function dashboardData(){
 const [students,attendance]=await Promise.all([all("students"),all("attendance")]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const active=student=>student.status!=="inactive"&&student.status!=="deleted";
 return {total:students.length,modalities:MODALITIES.map(modality=>{
  const enrolled=students.filter(student=>active(student)&&(student.modalities||[]).some(value=>(value==="Defesa Pessoal"?"MMA":value)===modality));
  const ids=new Set(attendance.filter(row=>row.modality===modality&&new Date(row.date+"T00:00:00")>=cutoff).map(row=>row.studentId));
  return {name:modality,active:enrolled.filter(student=>ids.has(student.id)).length,enrolled:enrolled.length};
 })};
}

export async function graduationAlerts(now=new Date()){
 const [students,graduations]=await Promise.all([all("students"),all("graduations")]);
 return students.filter(student=>student.status!=="inactive"&&student.status!=="deleted").flatMap(student=>(student.modalities||[]).filter(modality=>GRADUATION_SYSTEMS[modality==="Defesa Pessoal"?"MMA":modality]?.rankTypes?.length && modality!=="Defesa Pessoal").map(modality=>{
  const latest=graduations.filter(row=>row.studentId===student.id&&row.modality===modality).sort((a,b)=>b.date.localeCompare(a.date))[0];
  const base=latest?.date||student.enrollmentDate||student.joinDate||student.createdAt?.slice(0,10);
  if(!base)return null;
  const elapsed=(now-new Date(base+"T00:00:00"))/86400000;
  return elapsed>274?{student,modality,lastDate:base,days:Math.floor(elapsed)}:null;
 })).filter(Boolean);
}

export async function birthdays(now=new Date()){
 const [students,events]=await Promise.all([all("students"),all("studentEnrollments")]);
 const todayKey=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
 return students.filter(student=>{
  if(student.status==="inactive"||student.status==="deleted"||!student.birthDate)return false;
  const history=events.filter(event=>event.studentId===student.id);
  return history.length?activeOnDate(history,student.id,todayKey):true;
 }).map(student=>{
  const [month,day]=student.birthDate.slice(5,10).split("-").map(Number),year=now.getFullYear();
  let next=new Date(year,month-1,day);
  if(next<new Date(year,now.getMonth(),now.getDate()))next=new Date(year+1,month-1,day);
  return {...student,next,days:Math.ceil((next-new Date(year,now.getMonth(),now.getDate()))/86400000)};
 }).sort((a,b)=>a.days-b.days);
}


export {calculatePotentialChurn} from "./churn-rules.js";
import {calculatePotentialChurn} from "./churn-rules.js";

export async function potentialChurn(now=new Date()){
 const [students,attendance]=await Promise.all([all("students"),all("attendance")]);
 return calculatePotentialChurn(students,attendance,now);
}
