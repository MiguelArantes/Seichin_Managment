import {all,get,put} from "../data/repository.js";
import {activeOnDate} from "./enrollment-rules.js";

export async function registerEnrollmentEvent({studentId,eventType,effectiveDate,eventDate=effectiveDate,enrollmentYear,notes=""}){
 if(!studentId||!["initial_enrollment","renewal","cancellation"].includes(eventType)||!effectiveDate)throw new Error("Indica o aluno, o tipo de acontecimento e a data efetiva.");
 const student=await get("students",studentId);
 if(!student)throw new Error("Aluno não encontrado.");
 const events=await all("studentEnrollments");
 const hasHistory=events.some(event=>event.studentId===studentId);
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
  if(Number(student.annualFee)>0&&!debts.some(debt=>debt.studentId===studentId&&debt.kind==="annual"&&debt.period===year)){
   await put("debts",{studentId,kind:"annual",period:year,amount:Number(student.annualFee)||0,paid:0,status:"open"});
  }
 }
 return event;
}
