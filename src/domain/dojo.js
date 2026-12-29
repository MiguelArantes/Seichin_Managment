import {all,put,get} from "../data/repository.js";
export const MODALITIES=["Karate","Jiu-Jitsu","Defesa Pessoal"];
export const AGE_GROUPS=["3–5","6–8","9–12","13–17","18+"];
export const money=n=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
export const datePT=d=>d?new Date(d+"T00:00:00").toLocaleDateString("pt-PT"):"—";
const periodKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
export async function dashboardData(){
 const [students,attendance]=await Promise.all([all("students"),all("attendance")]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const active=s=>s.status!=="inactive";
 return {total:students.length,modalities:MODALITIES.map(mod=>{const enrolled=students.filter(s=>active(s)&&s.modalities?.includes(mod));const ids=new Set(attendance.filter(a=>a.modality===mod&&new Date(a.date+"T00:00:00")>=cutoff).map(a=>a.studentId));return {name:mod,active:enrolled.filter(s=>ids.has(s.id)).length,enrolled:enrolled.length};})};
}
async function consumeCredit(studentId){
 const key="credit:"+studentId,credit=await get("settings",key);if(!credit?.credit)return;
 let left=Number(credit.credit);
 const debts=(await all("debts")).filter(d=>d.studentId===studentId&&d.status!=="paid").sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(left<=0)break;const due=Math.max(0,Number(d.amount)-Number(d.paid||0));const applied=Math.min(due,left);d.paid=Number(d.paid||0)+applied;d.status=d.paid>=Number(d.amount)?"paid":"partial";await put("debts",d);left-=applied;}
 await put("settings",{...credit,credit:left});
}
export async function generateMissingDebts(now=new Date()){
 const [students,debts]=await Promise.all([all("students"),all("debts")]);const created=[];
 for(const s of students.filter(x=>x.status!=="inactive")){
  const joined=new Date(s.createdAt||now.toISOString());const cursor=new Date(joined.getFullYear(),joined.getMonth(),1);
  while(cursor<=new Date(now.getFullYear(),now.getMonth(),1)){
   const period=periodKey(cursor);
   if(!debts.some(d=>d.studentId===s.id&&d.kind==="monthly"&&d.period===period)){
    const d=await put("debts",{studentId:s.id,kind:"monthly",period,amount:Number(s.monthlyFee)||0,paid:0,status:"open"});debts.push(d);created.push(d);
   }
   cursor.setMonth(cursor.getMonth()+1);
  }
  const firstYear=joined.getFullYear();
  for(let year=firstYear;year<=now.getFullYear();year++){
   const period=String(year);
   if(!debts.some(d=>d.studentId===s.id&&d.kind==="annual"&&d.period===period)){
    const d=await put("debts",{studentId:s.id,kind:"annual",period,amount:Number(s.annualFee)||0,paid:0,status:"open"});debts.push(d);created.push(d);
   }
  }
  await consumeCredit(s.id);
 }
 return created;
}
export async function createMonthlyDebts(reference=new Date()){return generateMissingDebts(reference);}
export async function createAnnualDebts(year=new Date().getFullYear()){return generateMissingDebts(new Date(year,11,31));}
export async function applyPayment({studentId,kind,period,amount,note=""}){
 amount=Number(amount);if(!studentId||!Number.isFinite(amount)||amount<=0)throw new Error("Indica um aluno e um valor válido.");
 const payment=await put("payments",{studentId,kind,period,amount,note,date:new Date().toISOString().slice(0,10)});
 let remaining=amount;const debts=(await all("debts")).filter(d=>d.studentId===studentId&&d.status!=="paid").sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(remaining<=0)break;if(kind!=="credit"&&d.kind!==kind)continue;if(period&&kind!=="credit"&&d.period!==period)continue;const due=Math.max(0,Number(d.amount)-Number(d.paid||0));const applied=Math.min(due,remaining);d.paid=Number(d.paid||0)+applied;d.status=d.paid>=Number(d.amount)?"paid":"partial";await put("debts",d);remaining-=applied;}
 if(remaining>0){const key="credit:"+studentId,old=await get("settings",key);await put("settings",{id:key,studentId,credit:Number(old?.credit||0)+remaining});}
 return payment;
}
