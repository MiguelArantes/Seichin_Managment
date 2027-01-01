import {all,get,putMany} from "../data/repository.js";
import {activeOnDate} from "./enrollment-rules.js";
import {isValidISODate} from "./financial-rules.js";

export async function registerEnrollmentEvent({studentId,eventType,effectiveDate,eventDate=effectiveDate,enrollmentYear,notes=""}){
 if(!studentId||!["initial_enrollment","renewal","cancellation"].includes(eventType)||!isValidISODate(effectiveDate)||!isValidISODate(eventDate))throw new Error("Indica o aluno, o tipo de acontecimento e uma data válida.");
 const student=await get("students",studentId);
 if(!student)throw new Error("Aluno não encontrado.");
 const [events,debts]=await Promise.all([all("studentEnrollments"),all("debts")]);
 const hasHistory=events.some(event=>event.studentId===studentId);
 const active=hasHistory?activeOnDate(events,studentId,effectiveDate):student.status!=="inactive";
 if(eventType==="cancellation"&&!active)throw new Error("O aluno não tem uma inscrição ativa nessa data.");
 if(eventType==="renewal"&&!active)throw new Error("Para reativar um aluno cancelado, regista uma nova inscrição.");
 if(eventType==="initial_enrollment"&&active)throw new Error("O aluno já tem uma inscrição ativa nessa data.");
 const event={studentId,eventType,eventDate,effectiveDate,enrollmentYear:String(enrollmentYear||effectiveDate.slice(0,4)),notes};
 const nextHistory=[...events,event];
 const today=new Date().toISOString().slice(0,10);
 const nextStatus=activeOnDate(nextHistory,studentId,today)?"active":"inactive";
 const nextEnrollmentDate=eventType!=="cancellation"&&effectiveDate<=today?effectiveDate:student.enrollmentDate;
 const writes=[
  {table:"studentEnrollments",value:event},
  {table:"students",value:{...student,status:nextStatus,enrollmentDate:nextEnrollmentDate}}
 ];
 if(eventType==="initial_enrollment"||eventType==="renewal"){
  const year=String(enrollmentYear||effectiveDate.slice(0,4));
  if(Number(student.annualFee)>0&&!debts.some(debt=>debt.studentId===studentId&&debt.kind==="annual"&&debt.period===year)){
   writes.push({table:"debts",value:{studentId,kind:"annual",period:year,amount:Number(student.annualFee)||0,paid:0,status:"open"}});
  }
 }
 const eventIndex=0,records=await putMany(writes);
 return records[eventIndex];
}
