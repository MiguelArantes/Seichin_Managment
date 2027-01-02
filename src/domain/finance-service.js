import {all,put,get,putMany} from "../data/repository.js";
import {allocatePayment,isValidDebtPeriod,isValidISODate} from "./financial-rules.js";
import {monthlyChargePeriods,annualDebtEligible} from "./debt-rules.js";

const debtId=(studentId,kind,period)=>"debt:"+[studentId,kind,period].map(value=>encodeURIComponent(String(value))).join(":");

async function consumeCredit(studentId){
 const key="credit:"+studentId,credit=await get("settings",key);
 const amount=Number(credit?.credit)||0;
 if(amount<=0)return;
 const allocation=allocatePayment(await all("debts"),{studentId,kind:"credit",amount,todayKey:new Date().toISOString().slice(0,10)});
 if(!allocation.updatedDebts.length)return;
 await putMany([...allocation.updatedDebts.map(value=>({table:"debts",value})),{table:"settings",value:{...credit,credit:allocation.remaining}}]);
}

export async function generateMissingDebts(now=new Date()){
 const [students,debts,events]=await Promise.all([all("students"),all("debts"),all("studentEnrollments")]);
 const created=[];
 const firstOfMonth=new Date(now.getFullYear(),now.getMonth(),1);
 for(const student of students){
  if(student.status==="deleted")continue;
  const history=events.filter(event=>event.studentId===student.id);
  if(!history.length&&student.status!=="inactive"){
   const start=(student.enrollmentDate||student.createdAt||now.toISOString()).slice(0,10);
   history.push({studentId:student.id,eventType:"initial_enrollment",effectiveDate:start});
  }
  if(!history.length)continue;
  const periods=monthlyChargePeriods(history,student.id,firstOfMonth);
  for(const period of periods){
   if(Number(student.monthlyFee)>0&&!debts.some(debt=>debt.studentId===student.id&&debt.kind==="monthly"&&debt.period===period)){
    const debt=await put("debts",{id:debtId(student.id,"monthly",period),studentId:student.id,kind:"monthly",period,amount:Number(student.monthlyFee)||0,paid:0,status:"open"});
    debts.push(debt);created.push(debt);
   }
  }
 }
 for(let year=2026;year<=now.getFullYear();year++)created.push(...await createAnnualDebts(year));
 for(const student of students)await consumeCredit(student.id);
 return created;
}

export async function createMonthlyDebts(reference=new Date()){
 return generateMissingDebts(reference);
}

export async function createAnnualDebts(year=new Date().getFullYear()+1){
 const students=await all("students"),events=await all("studentEnrollments"),debts=await all("debts"),created=[];
 for(const student of students){
  if(student.status==="deleted")continue;
  const history=events.filter(event=>event.studentId===student.id);
  if(!history.length&&student.status!=="inactive"){
   const start=(student.enrollmentDate||student.createdAt||"").slice(0,10);
   if(start)history.push({studentId:student.id,eventType:"initial_enrollment",effectiveDate:start});
  }
  if(!annualDebtEligible(history,student.id,year))continue;
  const period=String(year);
  if(Number(student.annualFee)<=0||debts.some(debt=>debt.studentId===student.id&&debt.kind==="annual"&&debt.period===period))continue;
  const debt=await put("debts",{id:debtId(student.id,"annual",period),studentId:student.id,kind:"annual",period,amount:Number(student.annualFee)||0,paid:0,status:"open"});
  debts.push(debt);created.push(debt);
 }
 return created;
}

export async function applyPayment({paymentId,studentId,kind,period,amount,note="",date=new Date().toISOString().slice(0,10),method="",invoiceIssued=false,invoiceNumber=""}){
 amount=Number(amount);
 if(!studentId||!Number.isFinite(amount)||amount<=0)throw new Error("Indica um aluno e um valor válido.");
 const id=paymentId||crypto.randomUUID();
 const previous=await get("payments",id);
 if(previous)return previous;
 if(!isValidISODate(date))throw new Error("Indica uma data de pagamento válida.");
 if(!isValidDebtPeriod(kind,period)){
  if(kind==="monthly")throw new Error("A mensalidade exige mês e ano no formato AAAA-MM.");
  if(kind==="annual")throw new Error("A anuidade exige apenas o ano no formato AAAA.");
 }
 const writes=[];
 let debts=await all("debts");
 if(kind==="monthly"||kind==="annual"){
  const existing=debts.some(debt=>debt.studentId===studentId&&debt.kind===kind&&debt.period===period);
  if(!existing){
   const student=await get("students",studentId),fee=Number(kind==="annual"?student?.annualFee:student?.monthlyFee)||0;
   if(student&&fee>0){
    const debt={id:debtId(studentId,kind,period),studentId,kind,period,amount:fee,paid:0,status:"open"};
    debts.push(debt);writes.push({table:"debts",value:debt});
   }
  }
 }
 const payment={id,studentId,kind,period,amount,note,date,method,invoiceIssued:invoiceIssued===true||invoiceIssued==="true",invoiceNumber:String(invoiceNumber||"").trim()};
 writes.push({table:"payments",value:payment});
 const todayKey=new Date().toISOString().slice(0,10);
 const allocation=allocatePayment(debts,{studentId,kind,period,amount,todayKey});
 for(const updated of allocation.updatedDebts){
  const index=writes.findIndex(item=>item.table==="debts"&&item.value.id===updated.id);
  if(index>=0)writes[index]={table:"debts",value:updated};
  else writes.push({table:"debts",value:updated});
 }
 if(allocation.remaining>0&&kind!=="other"){
  const key="credit:"+studentId,old=await get("settings",key);
  writes.push({table:"settings",value:{id:key,studentId,credit:Number(old?.credit||0)+allocation.remaining}});
 }
 const paymentIndex=writes.findIndex(item=>item.table==="payments");
 const records=await putMany(writes);
 return records[paymentIndex];
}
