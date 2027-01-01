function validDateKey(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=new Date(value+"T00:00:00Z");
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
}

export function calculatePotentialChurn(students,attendance,now=new Date()){
 const todayKey=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
 const todayUtc=Date.parse(todayKey+"T00:00:00Z");
 const latestByStudent=new Map();
 for(const row of attendance){
  if(!row.studentId||!validDateKey(row.date))continue;
  const dateUtc=Date.parse(row.date+"T00:00:00Z");
  if(dateUtc>todayUtc)continue;
  const previous=latestByStudent.get(row.studentId);
  if(!previous||row.date>previous)latestByStudent.set(row.studentId,row.date);
 }
 return students.filter(student=>student.status==="active").flatMap(student=>{
  const lastAttendance=latestByStudent.get(student.id);
  const enrollmentDate=student.enrollmentDate||student.createdAt?.slice(0,10)||"";
  const lastDate=lastAttendance||(validDateKey(enrollmentDate)?enrollmentDate:"");
  if(!lastDate||Date.parse(lastDate+"T00:00:00Z")>todayUtc)return [];
  const days=Math.floor((todayUtc-Date.parse(lastDate+"T00:00:00Z"))/86400000);
  if(days<7)return [];
  const risk=days>=21?"red":days>=15?"orange":"yellow";
  return [{student,lastDate,days,risk,hasAttendance:Boolean(lastAttendance)}];
 }).sort((a,b)=>b.days-a.days||String(a.student.name||"").localeCompare(String(b.student.name||""),"pt-PT"));
}
