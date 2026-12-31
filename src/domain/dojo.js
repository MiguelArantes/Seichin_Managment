import {all,put,get} from "../data/repository.js";
export const MODALITIES=["Karate","Jiu-Jitsu","Defesa Pessoal"];
export const AGE_GROUPS=["3–5","6–8","9–12","13–17","18+","13+","Todos"];
export const money=n=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
export const datePT=d=>d?new Date(d+"T00:00:00").toLocaleDateString("pt-PT"):"—";
const periodKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
export async function dashboardData(){
 const [students,attendance]=await Promise.all([all("students"),all("attendance")]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const active=s=>s.status!=="inactive"&&s.status!=="deleted";
 return {total:students.length,modalities:MODALITIES.map(mod=>{const enrolled=students.filter(s=>active(s)&&s.modalities?.includes(mod));const ids=new Set(attendance.filter(a=>a.modality===mod&&new Date(a.date+"T00:00:00")>=cutoff).map(a=>a.studentId));return {name:mod,active:enrolled.filter(s=>ids.has(s.id)).length,enrolled:enrolled.length};})};
}
async function consumeCredit(studentId){
 const key="credit:"+studentId,credit=await get("settings",key);if(!credit?.credit)return;
 let left=Number(credit.credit);
 const todayKey=new Date().toISOString().slice(0,10);
 const debts=(await all("debts")).filter(d=>{if(d.studentId!==studentId||["paid","annulled"].includes(d.status))return false;const due=d.kind==="annual"?String(d.period)+"-01-01":String(d.period)+"-01";return due<=todayKey;}).sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(left<=0)break;const due=Math.max(0,Number(d.amount)-Number(d.paid||0));const applied=Math.min(due,left);d.paid=Number(d.paid||0)+applied;d.status=d.paid>=Number(d.amount)?"paid":"partial";await put("debts",d);left-=applied;}
 await put("settings",{...credit,credit:left});
}
function activeOnDate(events,studentId,date){
 const ordered=events.filter(e=>e.studentId===studentId).sort((a,b)=>(a.effectiveDate||a.eventDate||"").localeCompare(b.effectiveDate||b.eventDate||""));
 let active=false;
 for(const event of ordered){const effective=event.effectiveDate||event.eventDate||"";if(effective>date)break;active=event.eventType!=="cancellation";}
 return active;
}
export async function generateMissingDebts(now=new Date()){
 const [students,debts,events]=await Promise.all([all("students"),all("debts"),all("studentEnrollments")]);const created=[];
 const firstOfMonth=new Date(now.getFullYear(),now.getMonth(),1);
 for(const s of students){
  if(s.status==="deleted")continue;
  const history=events.filter(e=>e.studentId===s.id);
  if(!history.length&&s.status!=="inactive"){
   const start=(s.enrollmentDate||s.createdAt||now.toISOString()).slice(0,10);
   history.push({studentId:s.id,eventType:"initial_enrollment",effectiveDate:start});
  }
  if(!history.length)continue;
  const earliest=history.map(e=>e.effectiveDate||e.eventDate).filter(Boolean).sort()[0];
  if(!earliest)continue;
  const [year,month]=earliest.split("-").map(Number);const cursor=new Date(year,month-1,1);
  while(cursor<=firstOfMonth){
   const period=periodKey(cursor),chargeDate=period+"-01";
   if(activeOnDate(history,s.id,chargeDate)&&Number(s.monthlyFee)>0&&!debts.some(d=>d.studentId===s.id&&d.kind==="monthly"&&d.period===period)){
    const d=await put("debts",{studentId:s.id,kind:"monthly",period,amount:Number(s.monthlyFee)||0,paid:0,status:"open"});debts.push(d);created.push(d);
   }
   cursor.setMonth(cursor.getMonth()+1);
  }
 }
 for(let year=2026;year<=now.getFullYear();year++){
  const annual=await createAnnualDebts(year);created.push(...annual);
 }
 for(const s of students)await consumeCredit(s.id);
 return created;
}
export async function registerEnrollmentEvent({studentId,eventType,effectiveDate,eventDate=effectiveDate,enrollmentYear,notes=""}){
 if(!studentId||!["initial_enrollment","renewal","cancellation"].includes(eventType)||!effectiveDate)throw new Error("Indica o aluno, o tipo de acontecimento e a data efetiva.");
 const student=await get("students",studentId);if(!student)throw new Error("Aluno não encontrado.");
 const events=await all("studentEnrollments");
 const hasHistory=events.some(e=>e.studentId===studentId);
 const active=hasHistory?activeOnDate(events,studentId,effectiveDate):student.status!=="inactive";
 if(eventType==="cancellation"&&!active)throw new Error("O aluno não tem uma inscrição ativa nessa data.");
 if(eventType==="renewal"&&!active)throw new Error("Para reativar um aluno cancelado, regista uma nova inscrição.");
 if(eventType==="initial_enrollment"&&active)throw new Error("O aluno já tem uma inscrição ativa nessa data.");
 const event=await put("studentEnrollments",{studentId,eventType,eventDate,effectiveDate,enrollmentYear:String(enrollmentYear||effectiveDate.slice(0,4)),notes});
 const nextHistory=[...events,event];
 const nextStatus=activeOnDate(nextHistory,studentId,new Date().toISOString().slice(0,10))?"active":"inactive";
 const nextEnrollmentDate=eventType!=="cancellation"&&effectiveDate<=new Date().toISOString().slice(0,10)?effectiveDate:student.enrollmentDate;
 await put("students",{...student,status:nextStatus,enrollmentDate:nextEnrollmentDate});
 if(eventType==="initial_enrollment"||eventType==="renewal"){
  const year=String(enrollmentYear||effectiveDate.slice(0,4)),debts=await all("debts");
  if(Number(student.annualFee)>0&&!debts.some(d=>d.studentId===studentId&&d.kind==="annual"&&d.period===year)){
   await put("debts",{studentId,kind:"annual",period:year,amount:Number(student.annualFee)||0,paid:0,status:"open"});
  }
 }
 return event;
}
export async function createMonthlyDebts(reference=new Date()){return generateMissingDebts(reference);}
export async function createAnnualDebts(year=new Date().getFullYear()+1){
 const students=await all("students"),events=await all("studentEnrollments"),debts=await all("debts"),created=[];
 for(const s of students){
  if(s.status==="deleted")continue;
  const history=events.filter(e=>e.studentId===s.id);
  if(!history.length&&s.status!=="inactive"){const start=(s.enrollmentDate||s.createdAt||"").slice(0,10);if(start)history.push({studentId:s.id,eventType:"initial_enrollment",effectiveDate:start});}
  if(!history.length||!activeOnDate(history,s.id,String(year)+"-01-01"))continue;
  const period=String(year);
  if(Number(s.annualFee)<=0||debts.some(d=>d.studentId===s.id&&d.kind==="annual"&&d.period===period))continue;
  const d=await put("debts",{studentId:s.id,kind:"annual",period,amount:Number(s.annualFee)||0,paid:0,status:"open"});debts.push(d);created.push(d);
 }
 return created;
}
export async function applyPayment({studentId,kind,period,amount,note="",date=new Date().toISOString().slice(0,10),method="",invoiceIssued=false,invoiceNumber=""}){
 amount=Number(amount);if(!studentId||!Number.isFinite(amount)||amount<=0)throw new Error("Indica um aluno e um valor válido.");
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error("Indica uma data de pagamento válida.");
 if(kind==="monthly"&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(period||"")))throw new Error("A mensalidade exige mês e ano no formato AAAA-MM.");
 if(kind==="annual"&&!/^\d{4}$/.test(String(period||"")))throw new Error("A anuidade exige apenas o ano no formato AAAA.");
 if(kind==="monthly"||kind==="annual"){
  const existing=(await all("debts")).some(d=>d.studentId===studentId&&d.kind===kind&&d.period===period);
  if(!existing){const student=await get("students",studentId);const fee=Number(kind==="annual"?student?.annualFee:student?.monthlyFee)||0;if(student&&fee>0)await put("debts",{studentId,kind,period,amount:fee,paid:0,status:"open"});}
 }
 const payment=await put("payments",{studentId,kind,period,amount,note,date,method,invoiceIssued:invoiceIssued===true||invoiceIssued==="true",invoiceNumber:String(invoiceNumber||"").trim()});
 let remaining=amount;const todayKey=new Date().toISOString().slice(0,10);const debts=(await all("debts")).filter(d=>{if(d.studentId!==studentId||["paid","annulled"].includes(d.status))return false;if(kind==="credit"){const due=d.kind==="annual"?String(d.period)+"-01-01":String(d.period)+"-01";return due<=todayKey;}return true;}).sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(remaining<=0)break;if(kind!=="credit"&&d.kind!==kind)continue;if(period&&kind!=="credit"&&d.period!==period)continue;const due=Math.max(0,Number(d.amount)-Number(d.paid||0));const applied=Math.min(due,remaining);d.paid=Number(d.paid||0)+applied;d.status=d.paid>=Number(d.amount)?"paid":"partial";await put("debts",d);remaining-=applied;}
 if(remaining>0&&kind!=="other"){const key="credit:"+studentId,old=await get("settings",key);await put("settings",{id:key,studentId,credit:Number(old?.credit||0)+remaining});}
 return payment;
}

export function ageOn(date,birthDate){if(!birthDate)return null;const b=new Date(birthDate+"T00:00:00"),d=new Date(date+"T00:00:00");let age=d.getFullYear()-b.getFullYear();if(d.getMonth()<b.getMonth()||(d.getMonth()===b.getMonth()&&d.getDate()<b.getDate()))age--;return age;}
export function ageGroup(age){if(age===null||age===undefined)return "";if(age<=5)return "3–5";if(age<=8)return "6–8";if(age<=12)return "9–12";if(age<=17)return "13–17";return "18+";}
export async function graduationAlerts(now=new Date()){const [students,grads]=await Promise.all([all("students"),all("graduations")]);return students.filter(s=>s.status!=="inactive"&&s.status!=="deleted").flatMap(s=>(s.modalities||[]).filter(mod=>mod!=="Defesa Pessoal").map(mod=>{const latest=grads.filter(g=>g.studentId===s.id&&g.modality===mod).sort((a,b)=>b.date.localeCompare(a.date))[0];const base=latest?.date||s.enrollmentDate||s.joinDate||s.createdAt?.slice(0,10);if(!base)return null;const elapsed=(now-new Date(base+"T00:00:00"))/86400000;return elapsed>274?{student:s,modality:mod,lastDate:base,days:Math.floor(elapsed)}:null;})).filter(Boolean);}
export async function birthdays(now=new Date()){const [students,events]=await Promise.all([all("students"),all("studentEnrollments")]);const todayKey=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");return students.filter(s=>{if(s.status==="inactive"||s.status==="deleted"||!s.birthDate)return false;const history=events.filter(e=>e.studentId===s.id);return history.length?activeOnDate(history,s.id,todayKey):true;}).map(s=>{const [m,d]=s.birthDate.slice(5,10).split("-").map(Number),year=now.getFullYear();let next=new Date(year,m-1,d);if(next<new Date(year,now.getMonth(),now.getDate()))next=new Date(year+1,m-1,d);return {...s,next,days:Math.ceil((next-new Date(year,now.getMonth(),now.getDate()))/86400000)};}).sort((a,b)=>a.days-b.days);}
export async function recordGraduation(data){if(!data.studentId||!["Karate","Jiu-Jitsu"].includes(data.modality)||!String(data.belt||"").trim()||!data.date)throw new Error("Regista uma graduação de Karate ou Jiu-Jitsu, com a descrição e a data.");return put("graduations",data);}
export async function saveSchedule(data){if(!data.day||!data.time||!data.modality||!data.group)throw new Error("Preenche dia, hora, modalidade e faixa etária.");return put("schedules",data);}
