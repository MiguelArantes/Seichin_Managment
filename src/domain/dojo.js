import {all,put} from "../data/repository.js";
export const MODALITIES=["Karate","Jiu-Jitsu","Defesa Pessoal"];
export const AGE_GROUPS=["3–5","6–8","9–12","13–17","18+"];
export const money=n=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(Number(n)||0);
export const datePT=d=>d?new Date(d+"T00:00:00").toLocaleDateString("pt-PT"):"—";
export async function dashboardData(){
 const [students,attendance]=await Promise.all([all("students"),all("attendance")]);
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-30);
 const active=s=>s.status!=="inactive";
 return {total:students.length,modalities:MODALITIES.map(mod=>{const enrolled=students.filter(s=>active(s)&&s.modalities?.includes(mod));const ids=new Set(attendance.filter(a=>a.modality===mod&&new Date(a.date+"T00:00:00")>=cutoff).map(a=>a.studentId));return {name:mod,active:enrolled.filter(s=>ids.has(s.id)).length,enrolled:enrolled.length};})};
}
export async function createMonthlyDebts(reference=new Date()){
 const [students,debts]=await Promise.all([all("students"),all("debts")]);
 const created=[]; const year=reference.getFullYear(),month=reference.getMonth();
 for(const s of students.filter(x=>x.status!=="inactive")){
  const key=`${year}-${String(month+1).padStart(2,"0")}`;
  if(!debts.some(d=>d.studentId===s.id&&d.kind==="monthly"&&d.period===key)){
   created.push(await put("debts",{studentId:s.id,kind:"monthly",period:key,amount:Number(s.monthlyFee)||0,paid:0,status:"open",createdAt:new Date().toISOString()}));
  }
 }
 return created;
}
export async function createAnnualDebts(year=new Date().getFullYear()){
 const [students,debts]=await Promise.all([all("students"),all("debts")]);const created=[];
 for(const s of students.filter(x=>x.status!=="inactive")){
  if(!debts.some(d=>d.studentId===s.id&&d.kind==="annual"&&d.period===String(year))){
   created.push(await put("debts",{studentId:s.id,kind:"annual",period:String(year),amount:Number(s.annualFee)||0,paid:0,status:"open",createdAt:new Date().toISOString()}));
  }
 }
 return created;
}
export async function applyPayment({studentId,kind,period,amount,note=""}){
 amount=Number(amount);if(!studentId||!Number.isFinite(amount)||amount<=0)throw new Error("Indica um aluno e um valor válido.");
 const payment=await put("payments",{studentId,kind,period,amount,note,date:new Date().toISOString().slice(0,10)});
 let remaining=amount;const debts=(await all("debts")).filter(d=>d.studentId===studentId&&d.status!=="paid").sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(remaining<=0)break;if(kind!=="credit"&&d.kind!==kind)continue;if(period&&kind!=="credit"&&d.period!==period)continue;const due=Math.max(0,Number(d.amount)-Number(d.paid||0));const applied=Math.min(due,remaining);d.paid=Number(d.paid||0)+applied;d.status=d.paid>=Number(d.amount)?"paid":"partial";await put("debts",d);remaining-=applied;}
 if(remaining>0) await put("settings",{id:"credit:"+studentId,studentId,credit:remaining});
 return payment;
}
export async function syncCredit(studentId){
 const key="credit:"+studentId,credit=await (await import("../data/repository.js")).get("settings",key);
 if(!credit?.credit)return 0;let left=credit.credit;
 const debts=(await all("debts")).filter(d=>d.studentId===studentId&&d.status!=="paid").sort((a,b)=>a.period.localeCompare(b.period));
 for(const d of debts){if(left<=0)break;const due=Math.max(0,Number(d.amount)-Number(d.paid||0)),v=Math.min(left,due);d.paid=Number(d.paid||0)+v;d.status=d.paid>=d.amount?"paid":"partial";await put("debts",d);left-=v;}
 await put("settings",{...credit,credit:left});return left;
}
