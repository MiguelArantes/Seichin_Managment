import {activeOnDate} from "./enrollment-rules.js";

// Return monthly periods whose first day falls within an active enrollment.
export function monthlyChargePeriods(events,studentId,firstOfMonth){
 const earliest=events.filter(e=>e.studentId===studentId).map(e=>e.effectiveDate||e.eventDate).filter(Boolean).sort()[0];
 if(!earliest)return [];
 const [year,month]=earliest.split("-").map(Number);
 const cursor=new Date(year,month-1,1),periods=[];
 while(cursor<=firstOfMonth){
  const period=cursor.getFullYear()+"-"+String(cursor.getMonth()+1).padStart(2,"0");
  if(activeOnDate(events,studentId,period+"-01"))periods.push(period);
  cursor.setMonth(cursor.getMonth()+1);
 }
 return periods;
}

// Annual fees are due only when enrollment is active on 1 January.
export function annualDebtEligible(events,studentId,year){
 return events.some(e=>e.studentId===studentId)&&activeOnDate(events,studentId,String(year)+"-01-01");
}
