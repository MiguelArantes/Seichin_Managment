import test from "node:test";
import assert from "node:assert/strict";
import {deserialize,serialize,modalityId,classTypeId} from "../src/integrations/google/record-codec.js";

const stamp="2026-12-31T12:00:00.000Z";
const roundTrip=(table,record)=>deserialize(table,[...serialize(table,{...record,updatedAt:stamp}),"false",stamp]);

test("Google Sheets codec preserves student fields and multiple class assignments",()=>{
 const record={id:"s1",name:"Ana",birthDate:"2015-04-03",status:"active",phone1:"910000000",monthlyFee:35,annualFee:20,modalities:["Karate","Jiu-Jitsu"],classIds:["c1","c2"],memberNumber:"M-10",karateFederationNumber:"K-10",jiuJitsuFederationNumber:"J-10",enrollmentDate:"2024-09-01",karateAssociationNumber:"KA-10",jiuJitsuAssociationNumber:"JA-10",notes:"Nota"};
 assert.deepEqual(roundTrip("students",record),{...record,phone2:"",email1:"",email2:"",createdAt:"",updatedAt:stamp});
});

test("Google Sheets codec preserves every operational record type",()=>{
 const cases=[
  ["studentEnrollments",{id:"en1",studentId:"s1",eventType:"renewal",eventDate:"2026-09-01",effectiveDate:"2026-09-01",enrollmentYear:"2026",notes:""}],
  ["attendance",{id:"a1",studentId:"s1",modality:"Karate",group:"9–12",date:"2026-12-31",scheduleId:"c1"}],
  ["events",{id:"e1",name:"Estágio",type:"stage",modality:"Karate",date:"2026-12-31",location:"Porto",notes:""}],
  ["registrations",{id:"r1",eventId:"e1",studentId:"s1",present:true,weightKg:42}],
  ["graduations",{id:"g1",studentId:"s1",modality:"Jiu-Jitsu",catalogueGraduationId:"belt-1",belt:"Amarela",date:"2026-12-31",notes:""}],
  ["debts",{id:"d1",studentId:"s1",kind:"monthly",period:"2026-12",amount:35,paid:10,status:"partial",createdAt:stamp}],
  ["payments",{id:"p1",studentId:"s1",kind:"monthly",period:"2026-12",amount:10,note:"",date:"2026-12-31",method:"cash",invoiceIssued:true,invoiceNumber:"FT1"}],
  ["schedules",{id:"c1",day:"Segunda-feira",time:"18:00",modality:"Karate",group:"9–12",name:"Infantis",teacher:"Sensei"}]
 ];
 for(const [table,record] of cases){
  const decoded=roundTrip(table,record);
  for(const [key,value] of Object.entries(record))assert.equal(decoded[key],value,`${table}.${key} did not round-trip`);
  assert.equal(decoded.updatedAt,stamp);
 }
});

test("Google Sheets lookup identifiers remain stable",()=>{
 assert.equal(modalityId("Jiu-Jitsu"),"mod-jiu-jitsu");
 assert.equal(classTypeId("9–12"),"tipo-9-12");
});
