export function studentAge(birthDate,referenceDate=new Date()){
 if(!birthDate)return "—";
 const birth=new Date(birthDate+"T00:00:00");
 if(!Number.isFinite(birth.getTime()))return "—";
 let age=referenceDate.getFullYear()-birth.getFullYear();
 if(referenceDate.getMonth()<birth.getMonth()||
  (referenceDate.getMonth()===birth.getMonth()&&referenceDate.getDate()<birth.getDate()))age--;
 return age;
}

export function filterStudentsForRoster(students,{query="",modality="all",enrollment="active"}={}){
 const normalizedQuery=String(query).toLowerCase();
 return students
  .filter(student=>student.status!=="deleted")
  .filter(student=>enrollment==="all"||
   (enrollment==="active"?student.status!=="inactive":student.status==="inactive"))
  .filter(student=>String(student.name||"").toLowerCase().includes(normalizedQuery))
  .filter(student=>modality==="all"||(student.modalities||[]).includes(modality));
}
