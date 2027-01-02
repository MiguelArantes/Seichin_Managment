import {MODALITIES,AGE_GROUPS} from "../../domain/dojo-constants.js";
import {normalizeModalityLabel} from "../../domain/training-catalog.js";
export {MODALITIES};
export const CLASS_TYPES=[...AGE_GROUPS,"Kata","Kumite"];
export const modalityId=name=>"mod-"+String(normalizeModalityLabel(name)||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const modalityFromId=id=>MODALITIES.find(m=>modalityId(m)===id)||(id=== "mod-defesa-pessoal"?"MMA":id);
export const classTypeId=label=>"tipo-"+String(label||"").replace(/[^0-9a-zA-Z]+/g,"-").toLowerCase().replace(/^-|-$/g,"");
const rowUpdatedAt=row=>row.at(-1)||"";

export function modalityRows(students){
 return students.flatMap(student=>(student.modalities||[]).map(modality=>[`sm-${student.id}-${modalityId(modality)}`,student.id,modalityId(modality),false,student.updatedAt||student.createdAt||""]));
}

export function serialize(table,record){
 const value=input=>input??"";
 switch(table){
  case "students":return [record.id,value(record.name),value(record.birthDate),value(record.status||"active"),value(record.phone1),value(record.phone2),value(record.email1),value(record.email2),Number(record.monthlyFee)||0,Number(record.annualFee)||0,value(record.notes),value(record.createdAt),value(record.updatedAt),JSON.stringify(record.modalities||[]),value(record.memberNumber),value(record.karateFederationNumber),value(record.jiuJitsuFederationNumber),value(record.enrollmentDate),value(record.karateAssociationNumber),value(record.jiuJitsuAssociationNumber),JSON.stringify(record.classIds||[])];
  case "studentEnrollments":return [record.id,value(record.studentId),value(record.eventType),value(record.eventDate),value(record.effectiveDate),value(record.enrollmentYear),value(record.notes)];
  case "attendance":return [record.id,value(record.studentId),modalityId(record.modality),classTypeId(record.group),value(record.date),value(record.scheduleId)];
  case "events":return [record.id,value(record.name),value(record.type),modalityId(record.modality),value(record.date),value(record.location),value(record.notes)];
  case "registrations":return [record.id,value(record.eventId),value(record.studentId),record.present===true,value(record.weightKg)];
  case "graduations":return [record.id,value(record.studentId),modalityId(record.modality),value(record.catalogueGraduationId),value(record.belt),value(record.date),value(record.notes),value(record.rankType),value(record.rankValue),value(record.beltColour)];
  case "debts":return [record.id,value(record.studentId),value(record.kind),value(record.period),Number(record.amount)||0,Number(record.paid)||0,value(record.status),value(record.createdAt)];
  case "payments":return [record.id,value(record.studentId),value(record.kind),value(record.period),Number(record.amount)||0,value(record.note),value(record.date),value(record.method),record.invoiceIssued===true,value(record.invoiceNumber)];
  case "schedules":return [record.id,value(record.day),value(record.time),modalityId(record.modality),classTypeId(record.group),value(record.name),value(record.teacher)];
  case "settings":case "meta":return [record.id,JSON.stringify(record)];
  default:return [record.id,JSON.stringify(record)];
 }
}

export function deserialize(table,row){
 const [id]=row;if(!id)return null;
 const value=input=>input??"";
 switch(table){
  case "students":{
   let modalities=[],classIds=[];
   try{modalities=JSON.parse(row[13]||"[]").map(normalizeModalityLabel);}catch{}
   try{classIds=JSON.parse(row[20]||"[]");}catch{}
   return {id,name:value(row[1]),birthDate:value(row[2]),status:value(row[3]),phone1:value(row[4]),phone2:value(row[5]),email1:value(row[6]),email2:value(row[7]),monthlyFee:Number(row[8])||0,annualFee:Number(row[9])||0,notes:value(row[10]),createdAt:value(row[11]),updatedAt:rowUpdatedAt(row)||value(row[12]),modalities,memberNumber:value(row[14]),karateFederationNumber:value(row[15]),jiuJitsuFederationNumber:value(row[16]),enrollmentDate:value(row[17]),karateAssociationNumber:value(row[18]),jiuJitsuAssociationNumber:value(row[19]),classIds};
  }
  case "studentEnrollments":return {id,studentId:value(row[1]),eventType:value(row[2]),eventDate:value(row[3]),effectiveDate:value(row[4]),enrollmentYear:value(row[5]),notes:value(row[6]),updatedAt:rowUpdatedAt(row)};
  case "attendance":return {id,studentId:value(row[1]),modality:modalityFromId(row[2]),group:CLASS_TYPES.find(t=>classTypeId(t)===row[3])||value(row[3]),date:value(row[4]),scheduleId:value(row[5]),updatedAt:rowUpdatedAt(row)};
  case "events":return {id,name:value(row[1]),type:value(row[2]),modality:MODALITIES.find(m=>modalityId(m)===row[3])||value(row[3]),date:value(row[4]),location:value(row[5]),notes:value(row[6]),updatedAt:rowUpdatedAt(row)};
  case "registrations":return {id,eventId:value(row[1]),studentId:value(row[2]),present:String(row[3]).toLowerCase()==="true",weightKg:value(row[4]),updatedAt:rowUpdatedAt(row)};
  case "graduations":return {id,studentId:value(row[1]),modality:MODALITIES.find(m=>modalityId(m)===row[2])||value(row[2]),catalogueGraduationId:value(row[3]),belt:value(row[4]),date:value(row[5]),notes:value(row[6]),rankType:value(row[7]),rankValue:value(row[8]),beltColour:value(row[9]),updatedAt:rowUpdatedAt(row)};
  case "debts":return {id,studentId:value(row[1]),kind:value(row[2]),period:value(row[3]),amount:Number(row[4])||0,paid:Number(row[5])||0,status:value(row[6]),createdAt:value(row[7]),updatedAt:rowUpdatedAt(row)};
  case "payments":return {id,studentId:value(row[1]),kind:value(row[2]),period:value(row[3]),amount:Number(row[4])||0,note:value(row[5]),date:value(row[6]),method:value(row[7]),invoiceIssued:String(row[8]).toLowerCase()==="true",invoiceNumber:value(row[9]),updatedAt:rowUpdatedAt(row)};
  case "schedules":return {id,day:value(row[1]),time:value(row[2]),modality:MODALITIES.find(m=>modalityId(m)===row[3])||value(row[3]),group:CLASS_TYPES.find(t=>classTypeId(t)===row[4])||value(row[4]),name:value(row[5]),teacher:value(row[6]),updatedAt:rowUpdatedAt(row)};
  case "settings":case "meta":try{return JSON.parse(row[1]||"{}");}catch{return {id};}
  default:try{return JSON.parse(row[1]||"{}");}catch{return {id};}
 }
}
