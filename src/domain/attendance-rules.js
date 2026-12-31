export function attendanceRoster(students,modality,scheduleId=""){
 const active=students.filter(student=>student.status!=="inactive"&&student.status!=="deleted");
 const regular=active.filter(student=>scheduleId?(student.classIds||[]).includes(scheduleId):(student.modalities||[]).includes(modality)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 const other=scheduleId?[]:active.filter(student=>!regular.some(row=>row.id===student.id)).sort((a,b)=>a.name.localeCompare(b.name,"pt-PT"));
 return {regular,other};
}
