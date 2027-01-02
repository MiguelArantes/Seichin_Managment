export function attendanceRoster(students,modality,scheduleId="",schedules=[],group=""){
 const matchesModality=student=>(student.modalities||[]).some(value=>(value==="Defesa Pessoal"?"MMA":value)===modality);
 const active=students.filter(student=>student.status!=="inactive"&&student.status!=="deleted");
 const groupScheduleIds=new Set(schedules.filter(row=>row.modality===modality&&row.group===group).map(row=>row.id));
 const regular=active.filter(student=>{
  if(scheduleId)return (student.classIds||[]).includes(scheduleId);
  if(groupScheduleIds.size)return matchesModality(student)&&(student.classIds||[]).some(id=>groupScheduleIds.has(id));
  return matchesModality(student);
 }).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const other=scheduleId||groupScheduleIds.size?[]:active.filter(student=>!matchesModality(student)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 return {regular,other};
}

export function newAttendanceEntries(studentIds,existing,{date,modality,group,scheduleId=""}){
 const seen=new Set();
 const entries=[];
 for(const studentId of studentIds){
  if(!studentId||seen.has(studentId)){continue;}
  seen.add(studentId);
  const duplicate=existing.some(row=>
   row.studentId===studentId&&row.date===date&&row.modality===modality&&
   row.group===group&&(row.scheduleId||"")===(scheduleId||"")
  );
  if(!duplicate)entries.push({table:"attendance",value:{studentId,date,modality,group,scheduleId:scheduleId||""}});
 }
 return entries;
}
