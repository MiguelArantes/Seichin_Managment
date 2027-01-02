export function attendanceRoster(students,modality,scheduleId=""){
 const matchesModality=student=>(student.modalities||[]).some(value=>(value==="Defesa Pessoal"?"MMA":value)===modality);
 const active=students.filter(student=>student.status!=="inactive"&&student.status!=="deleted");
 const regular=active.filter(student=>scheduleId?(student.classIds||[]).includes(scheduleId):matchesModality(student)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const other=scheduleId?[]:active.filter(student=>!regular.some(row=>row.id===student.id)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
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
