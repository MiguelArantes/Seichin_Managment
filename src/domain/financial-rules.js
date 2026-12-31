// Pure allocation rules for applying a payment to existing debts.
// Persistence is handled by finance-service.js so these rules stay pure and independently testable.
export function allocatePayment(debts,{studentId,kind,period,amount,todayKey}){
 let remaining=Number(amount);
 const eligible=debts.filter(d=>{
  if(d.studentId!==studentId||["paid","annulled"].includes(d.status))return false;
  if(kind==="credit"){
   const due=d.kind==="annual"?String(d.period)+"-01-01":String(d.period)+"-01";
   return due<=todayKey;
  }
  return true;
 }).sort((a,b)=>a.period.localeCompare(b.period));
 const updatedDebts=[];
 for(const debt of eligible){
  if(remaining<=0)break;
  if(kind!=="credit"&&debt.kind!==kind)continue;
  if(period&&kind!=="credit"&&debt.period!==period)continue;
  const due=Math.max(0,Number(debt.amount)-Number(debt.paid||0));
  const applied=Math.min(due,remaining);
  const paid=Number(debt.paid||0)+applied;
  updatedDebts.push({...debt,paid,status:paid>=Number(debt.amount)?"paid":"partial"});
  remaining-=applied;
 }
 return {updatedDebts,remaining};
}

export function isValidDebtPeriod(kind,period){
 if(kind==="monthly")return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(period||""));
 if(kind==="annual")return /^\d{4}$/.test(String(period||""));
 return true;
}
