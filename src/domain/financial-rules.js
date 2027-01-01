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

export function isValidISODate(value){
 const text=String(value||"");
 if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(text))return false;
 const date=new Date(text+"T00:00:00.000Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===text;
}

export function isValidDebtPeriod(kind,period){
 if(kind==="monthly")return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(period||""));
 if(kind==="annual")return /^\d{4}$/.test(String(period||""));
 return true;
}

export function adjustPaymentAllocation(debt,credit,delta){
 let remaining=Math.abs(Number(delta)||0),nextDebt=debt?{...debt}:null,nextCredit=Math.max(0,Number(credit)||0);
 if(!remaining)return {debt:nextDebt,credit:nextCredit};
 if(delta>0){
  if(nextDebt){
   const due=Math.max(0,Number(nextDebt.amount)-Number(nextDebt.paid||0));
   const applied=Math.min(due,remaining);
   nextDebt.paid=Number(nextDebt.paid||0)+applied;
   nextDebt.status=nextDebt.paid>=Number(nextDebt.amount)?"paid":nextDebt.paid>0?"partial":"open";
   remaining-=applied;
  }
  nextCredit+=remaining;
 }else{
  const creditReversed=Math.min(nextCredit,remaining);
  nextCredit-=creditReversed;
  remaining-=creditReversed;
  if(nextDebt&&remaining>0){
   const reversed=Math.min(Number(nextDebt.paid||0),remaining);
   nextDebt.paid=Math.max(0,Number(nextDebt.paid||0)-reversed);
   nextDebt.status=nextDebt.paid<=0?"open":"partial";
  }
 }
 return {debt:nextDebt,credit:nextCredit};
}
