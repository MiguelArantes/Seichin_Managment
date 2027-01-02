import test from "node:test";
import assert from "node:assert/strict";
import { ageOn, ageGroup, money, datePT } from "../src/domain/formatters.js";

test("ageOn calculates birthdays before, on and after the birthday", () => {
  assert.equal(ageOn("2026-11-19", "1983-11-20"), 42);
  assert.equal(ageOn("2026-11-20", "1983-11-20"), 43);
  assert.equal(ageOn("2026-11-21", "1983-11-20"), 43);
});

test("ageOn returns null when birth date is missing", () => {
  assert.equal(ageOn("2026-01-01", ""), null);
  assert.equal(ageOn("2026-01-01", null), null);
});

test("ageGroup preserves all current age-band boundaries", () => {
  assert.equal(ageGroup(null), "");
  assert.equal(ageGroup(3), "3–5");
  assert.equal(ageGroup(5), "3–5");
  assert.equal(ageGroup(6), "6–8");
  assert.equal(ageGroup(8), "6–8");
  assert.equal(ageGroup(9), "9–12");
  assert.equal(ageGroup(12), "9–12");
  assert.equal(ageGroup(13), "13–17");
  assert.equal(ageGroup(17), "13–17");
  assert.equal(ageGroup(18), "18+");
});

test("money formats amounts in euros using Portuguese locale", () => {
  assert.match(money(12.5), /12,50\s*€/);
  assert.match(money("0"), /0,00\s*€/);
});

test("datePT formats an ISO date and handles empty values", () => {
  assert.equal(datePT("2026-12-31"), "31/12/2026");
  assert.equal(datePT(""), "—");
});

test("activeOnDate evaluates enrollment history by effective date", async () => {
  const { activeOnDate } = await import("../src/domain/enrollment-rules.js");
  const events = [
    { studentId: "s1", eventType: "initial_enrollment", effectiveDate: "2026-01-10" },
    { studentId: "s1", eventType: "cancellation", effectiveDate: "2026-05-01" },
    { studentId: "s1", eventType: "renewal", effectiveDate: "2026-06-15" },
    { studentId: "s2", eventType: "initial_enrollment", effectiveDate: "2026-02-01" }
  ];
  assert.equal(activeOnDate(events, "s1", "2026-01-09"), false);
  assert.equal(activeOnDate(events, "s1", "2026-01-10"), true);
  assert.equal(activeOnDate(events, "s1", "2026-05-31"), false);
  assert.equal(activeOnDate(events, "s1", "2026-06-15"), true);
  assert.equal(activeOnDate(events, "s1", "2026-12-31"), true);
  assert.equal(activeOnDate(events, "s2", "2026-03-01"), true);
  assert.equal(activeOnDate(events, "missing", "2026-03-01"), false);
});

test("allocatePayment applies a partial payment to the selected monthly debt", async () => {
  const { allocatePayment } = await import("../src/domain/financial-rules.js");
  const debts = [{id:"d1",studentId:"s1",kind:"monthly",period:"2026-03",amount:50,paid:10,status:"partial"}];
  const result = allocatePayment(debts,{studentId:"s1",kind:"monthly",period:"2026-03",amount:20,todayKey:"2026-03-20"});
  assert.deepEqual(result.updatedDebts,[{...debts[0],paid:30,status:"partial"}]);
  assert.equal(result.remaining,0);
  assert.equal(debts[0].paid,10);
});

test("allocatePayment settles oldest matching debts and returns the surplus", async () => {
  const { allocatePayment } = await import("../src/domain/financial-rules.js");
  const debts = [
    {id:"d2",studentId:"s1",kind:"monthly",period:"2026-02",amount:30,paid:0,status:"open"},
    {id:"d1",studentId:"s1",kind:"monthly",period:"2026-01",amount:40,paid:10,status:"partial"},
    {id:"d3",studentId:"s1",kind:"monthly",period:"2026-03",amount:25,paid:0,status:"open"}
  ];
  const result = allocatePayment(debts,{studentId:"s1",kind:"monthly",amount:80,todayKey:"2026-03-20"});
  assert.deepEqual(result.updatedDebts.map(d=>[d.id,d.paid,d.status]),[["d1",40,"paid"],["d2",30,"paid"],["d3",20,"partial"]]);
  assert.equal(result.remaining,0);
});

test("allocatePayment credit only applies to debts already due and ignores settled or other students' debts", async () => {
  const { allocatePayment } = await import("../src/domain/financial-rules.js");
  const debts = [
    {id:"future",studentId:"s1",kind:"monthly",period:"2027-01",amount:20,paid:0,status:"open"},
    {id:"paid",studentId:"s1",kind:"monthly",period:"2026-01",amount:20,paid:20,status:"paid"},
    {id:"annulled",studentId:"s1",kind:"annual",period:"2026",amount:20,paid:0,status:"annulled"},
    {id:"other",studentId:"s2",kind:"monthly",period:"2026-01",amount:20,paid:0,status:"open"},
    {id:"due",studentId:"s1",kind:"annual",period:"2026",amount:35,paid:5,status:"partial"}
  ];
  const result = allocatePayment(debts,{studentId:"s1",kind:"credit",amount:40,todayKey:"2026-12-31"});
  assert.deepEqual(result.updatedDebts.map(d=>[d.id,d.paid,d.status]),[["due",35,"paid"]]);
  assert.equal(result.remaining,10);
});

test("allocatePayment filters by kind and period for a targeted payment", async () => {
  const { allocatePayment } = await import("../src/domain/financial-rules.js");
  const debts = [
    {id:"annual",studentId:"s1",kind:"annual",period:"2026",amount:100,paid:0,status:"open"},
    {id:"jan",studentId:"s1",kind:"monthly",period:"2026-01",amount:50,paid:0,status:"open"},
    {id:"feb",studentId:"s1",kind:"monthly",period:"2026-02",amount:50,paid:0,status:"open"}
  ];
  const result = allocatePayment(debts,{studentId:"s1",kind:"monthly",period:"2026-02",amount:60,todayKey:"2026-12-31"});
  assert.deepEqual(result.updatedDebts.map(d=>[d.id,d.paid,d.status]),[["feb",50,"paid"]]);
  assert.equal(result.remaining,10);
});

test("monthlyChargePeriods respects enrollment, cancellation and reactivation boundaries", async () => {
  const { monthlyChargePeriods } = await import("../src/domain/debt-rules.js");
  const events = [
    {studentId:"s1",eventType:"initial_enrollment",effectiveDate:"2026-01-15"},
    {studentId:"s1",eventType:"cancellation",effectiveDate:"2026-04-01"},
    {studentId:"s1",eventType:"renewal",effectiveDate:"2026-06-01"}
  ];
  assert.deepEqual(monthlyChargePeriods(events,"s1",new Date(2026,7,1)),["2026-02","2026-03","2026-06","2026-07","2026-08"]);
  assert.deepEqual(monthlyChargePeriods(events,"missing",new Date(2026,7,1)),[]);
});
test("monthlyChargePeriods includes the current month from first enrollment month", async () => {
  const { monthlyChargePeriods } = await import("../src/domain/debt-rules.js");
  const events = [{studentId:"s1",eventType:"initial_enrollment",effectiveDate:"2026-03-01"}];
  assert.deepEqual(monthlyChargePeriods(events,"s1",new Date(2026,4,1)),["2026-03","2026-04","2026-05"]);
});
test("annualDebtEligible checks active enrollment on 1 January", async () => {
  const { annualDebtEligible } = await import("../src/domain/debt-rules.js");
  const events = [
    {studentId:"s1",eventType:"initial_enrollment",effectiveDate:"2025-02-01"},
    {studentId:"s1",eventType:"cancellation",effectiveDate:"2026-01-01"},
    {studentId:"s1",eventType:"renewal",effectiveDate:"2027-03-01"}
  ];
  assert.equal(annualDebtEligible(events,"s1",2025),false);
  assert.equal(annualDebtEligible(events,"s1",2026),false);
  assert.equal(annualDebtEligible(events,"s1",2027),false);
  assert.equal(annualDebtEligible(events,"s1",2028),true);
  assert.equal(annualDebtEligible(events,"missing",2026),false);
});

test("escapeHtml safely escapes all HTML-sensitive characters", async () => {
  const { escapeHtml } = await import("../src/app/utils.js");
  assert.equal(escapeHtml(`<tag attr="x">Tom & 'Jo'</tag>`), "&lt;tag attr=&quot;x&quot;&gt;Tom &amp; &#39;Jo&#39;&lt;/tag&gt;");
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(42), "42");
});

test("navigation module exposes every current section and its icon", async () => {
  const { nav, navIcon } = await import("../src/app/navigation.js");
  assert.deepEqual(nav.map(([id]) => id), [
    "dashboard","attendance","students","enrollments","events",
    "graduations","schedules","birthdays","finance","management"
  ]);
  for (const [id,label] of nav) {
    assert.ok(label.length > 0);
    assert.match(navIcon(id), /^<svg[\s\S]*<\/svg>$/);
  }
  assert.match(navIcon("dashboard"), /viewBox="0 0 24 24"/);
});

test("print module declares the dojo roster printing action", async () => {
  const { readFile } = await import("node:fs/promises");
  const [facade, roster, events] = await Promise.all([
    readFile(new URL("../src/app/print.js", import.meta.url), "utf8"),
    readFile(new URL("../src/app/print-roster.js", import.meta.url), "utf8"),
    readFile(new URL("../src/app/print-events.js", import.meta.url), "utf8")
  ]);
  assert.ok(facade.includes('export {printDojoRoster} from "./print-roster.js"'));
  assert.ok(facade.includes('export {printEventRoster} from "./print-events.js"'));
  assert.match(roster, /export function printDojoRoster\(/);
  assert.match(events, /export async function printEventRoster\(/);
});

test("isValidDebtPeriod accepts only valid monthly and annual period formats", async () => {
  const { isValidDebtPeriod } = await import("../src/domain/financial-rules.js");
  assert.equal(isValidDebtPeriod("monthly", "2026-01"), true);
  assert.equal(isValidDebtPeriod("monthly", "2026-12"), true);
  for (const value of ["2026-00", "2026-13", "26-01", "2026-1", ""]) assert.equal(isValidDebtPeriod("monthly", value), false);
  assert.equal(isValidDebtPeriod("annual", "2026"), true);
  for (const value of ["26", "2026-01", "20260", ""]) assert.equal(isValidDebtPeriod("annual", value), false);
  assert.equal(isValidDebtPeriod("other", "descrição livre"), true);
});

test("attendance roster restricts a selected class to its active enrolled students", async () => {
  const { attendanceRoster } = await import("../src/domain/attendance-rules.js");
  const students = [
    { id: "s1", name: "Ana", status: "active", modalities: ["Karate"], classIds: ["class-a"] },
    { id: "s2", name: "Bruno", status: "active", modalities: ["Karate"], classIds: ["class-b"] },
    { id: "s3", name: "Carla", status: "inactive", modalities: ["Karate"], classIds: ["class-a"] },
    { id: "s4", name: "Duarte", status: "deleted", modalities: ["Karate"], classIds: ["class-a"] },
    { id: "s5", name: "Eva", status: "active", modalities: ["Jiu-Jitsu"], classIds: ["class-a"] }
  ];
  const selected = attendanceRoster(students, "Karate", "class-a");
  assert.deepEqual(selected.regular.map(student => student.id), ["s1", "s5"]);
  assert.deepEqual(selected.other, []);
  const manual = attendanceRoster(students, "Karate");
  assert.deepEqual(manual.regular.map(student => student.id), ["s1", "s2"]);
  assert.deepEqual(manual.other.map(student => student.id), ["s5"]);
});

test("editing an overpayment reverses surplus credit before reducing settled debt", async () => {
  const { adjustPaymentAllocation } = await import("../src/domain/financial-rules.js");
  const debt = { id: "d1", studentId: "s1", kind: "monthly", period: "2026-03", amount: 100, paid: 100, status: "paid" };
  const result = adjustPaymentAllocation(debt, 50, -100);
  assert.deepEqual(result.debt, { ...debt, paid: 50, status: "partial" });
  assert.equal(result.credit, 0);
});

test("increasing an edited payment settles the remaining debt before creating credit", async () => {
  const { adjustPaymentAllocation } = await import("../src/domain/financial-rules.js");
  const debt = { id: "d1", studentId: "s1", kind: "monthly", period: "2026-03", amount: 100, paid: 80, status: "partial" };
  const result = adjustPaymentAllocation(debt, 0, 50);
  assert.deepEqual(result.debt, { ...debt, paid: 100, status: "paid" });
  assert.equal(result.credit, 30);
});


test("potential churn applies 7, 15 and 21 day thresholds to active students only", async () => {
  const { calculatePotentialChurn } = await import("../src/domain/churn-rules.js");
  const now = new Date(2026, 11, 31);
  const iso = days => new Date(Date.UTC(2026, 11, 31-days)).toISOString().slice(0,10);
  const students = [
    {id:"s7",name:"Sete dias",status:"active"},
    {id:"s14",name:"Catorze dias",status:"active"},
    {id:"s15",name:"Quinze dias",status:"active"},
    {id:"s21",name:"Vinte e um dias",status:"active"},
    {id:"s6",name:"Seis dias",status:"active"},
    {id:"inactive",name:"Inativo",status:"inactive"},
    {id:"deleted",name:"Apagado",status:"deleted"},
    {id:"never",name:"Sem presença",status:"active"}
  ];
  const attendance = [
    {studentId:"s7",date:iso(7)},
    {studentId:"s14",date:iso(14)},
    {studentId:"s15",date:iso(15)},
    {studentId:"s21",date:iso(21)},
    {studentId:"s6",date:iso(6)},
    {studentId:"s7",date:iso(20)}
  ];
  const result = calculatePotentialChurn(students,attendance,now);
  assert.deepEqual(result.map(item=>[item.student.id,item.days,item.risk]),[
    ["s21",21,"red"],["s15",15,"orange"],["s14",14,"yellow"],["s7",7,"yellow"]
  ]);
});

test("isValidISODate rejects impossible calendar dates",async()=>{
 const {isValidISODate}=await import("../src/domain/financial-rules.js");
 for(const value of ["2026-02-28","2024-02-29","2026-12-31"])assert.equal(isValidISODate(value),true);
 for(const value of ["2026-02-29","2025-02-29","2026-04-31","2026-13-01","2026-00-10","2026-1-01","not-a-date",""])assert.equal(isValidISODate(value),false);
});


test("studentAge handles birthdays and invalid dates",async()=>{
 const {studentAge}=await import("../src/domain/student-rules.js");
 const reference=new Date("2027-01-01T12:00:00");
 assert.equal(studentAge("2000-01-02",reference),26);
 assert.equal(studentAge("2000-01-01",reference),27);
 assert.equal(studentAge("",reference),"—");
 assert.equal(studentAge("not-a-date",reference),"—");
});

test("filterStudentsForRoster applies enrollment, modality and text filters",async()=>{
 const {filterStudentsForRoster}=await import("../src/domain/student-rules.js");
 const students=[
  {id:"1",name:"Ana Silva",status:"active",modalities:["Karate"]},
  {id:"2",name:"Bruno Costa",status:"inactive",modalities:["Jiu-Jitsu"]},
  {id:"3",name:"Carlos Reis",status:"deleted",modalities:["Karate"]},
  {id:"4",name:"Ana Costa",status:"active",modalities:["Jiu-Jitsu"]}
 ];
 assert.deepEqual(filterStudentsForRoster(students).map(student=>student.id),["1","4"]);
 assert.deepEqual(filterStudentsForRoster(students,{enrollment:"inactive"}).map(student=>student.id),["2"]);
 assert.deepEqual(filterStudentsForRoster(students,{modality:"Jiu-Jitsu"}).map(student=>student.id),["4"]);
 assert.deepEqual(filterStudentsForRoster(students,{query:"ana",enrollment:"all"}).map(student=>student.id),["1","4"]);
 assert.deepEqual(filterStudentsForRoster(students,{enrollment:"all"}).map(student=>student.id),["1","2","4"]);
});

test("newAttendanceEntries ignores duplicate records and repeated student selections",async()=>{
 const {newAttendanceEntries}=await import("../src/domain/attendance-rules.js");
 const existing=[{studentId:"s1",date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-a"}];
 const entries=newAttendanceEntries(["s1","s2","s2","s3"],existing,{date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-a"});
 assert.deepEqual(entries,[
  {table:"attendance",value:{studentId:"s2",date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-a"}},
  {table:"attendance",value:{studentId:"s3",date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-a"}}
 ]);
});
test("newAttendanceEntries keeps separate classes and dates as distinct attendance",async()=>{
 const {newAttendanceEntries}=await import("../src/domain/attendance-rules.js");
 const existing=[{studentId:"s1",date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-a"}];
 const entries=newAttendanceEntries(["s1"],existing,{date:"2027-01-01",modality:"Karate",group:"6–8",scheduleId:"class-b"});
 assert.equal(entries.length,1);
 assert.equal(entries[0].value.scheduleId,"class-b");
});

test("potential churn uses enrollment date for students who have never attended", async () => {
  const { calculatePotentialChurn } = await import("../src/domain/churn-rules.js");
  const now = new Date(2026, 11, 31);
  const students = [
    {id:"new-21",name:"Nunca veio há 21 dias",status:"active",enrollmentDate:"2026-12-10"},
    {id:"new-7",name:"Nunca veio há 7 dias",status:"active",createdAt:"2026-12-24T10:00:00.000Z"},
    {id:"new-6",name:"Inscrição recente",status:"active",enrollmentDate:"2026-12-25"},
    {id:"bad-date",name:"Data inválida",status:"active",enrollmentDate:"2026-02-31"},
    {id:"future",name:"Inscrição futura",status:"active",enrollmentDate:"2027-01-02"},
    {id:"missing-date",name:"Sem data",status:"active"}
  ];
  const result = calculatePotentialChurn(students,[],now);
  assert.deepEqual(result.map(item=>[item.student.id,item.days,item.risk,item.hasAttendance]),[
    ["new-21",21,"red",false],
    ["new-7",7,"yellow",false]
  ]);
});


test("dashboard birthday list follows Sunday-to-Saturday weeks", async () => {
  const { birthdaysThisWeek } = await import("../src/domain/calendar-rules.js");
  const friday = new Date(2027, 0, 1, 12);
  const rows = [
    { id: "today", next: new Date(2027, 0, 1) },
    { id: "saturday", next: new Date(2027, 0, 2) },
    { id: "sunday", next: new Date(2027, 0, 3) },
    { id: "monday", next: new Date(2027, 0, 4) }
  ];
  assert.deepEqual(birthdaysThisWeek(rows, friday).map(row => row.id), ["today", "saturday"]);
  const sunday = new Date(2027, 0, 3, 12);
  const nextSaturday = new Date(2027, 0, 9);
  const nextSunday = new Date(2027, 0, 10);
  assert.deepEqual(birthdaysThisWeek([
    { id: "sunday", next: new Date(2027, 0, 3) },
    { id: "saturday", next: nextSaturday },
    { id: "next-sunday", next: nextSunday }
  ], sunday).map(row => row.id), ["sunday", "saturday"]);
  assert.deepEqual(birthdaysThisWeek([], friday), []);
});

test("events are active within seven days before and after, future before that, then archived",async()=>{
 const {groupEventsByDate}=await import("../src/domain/event-rules.js");
 const now=new Date(2027,0,10,18);
 const events=[-8,-7,0,7,8].map(days=>{
  const date=new Date(2027,0,10+days);
  return {id:String(days),date:[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-")};
 });
 const groups=groupEventsByDate(events,now);
 assert.deepEqual(groups.active.map(event=>event.id).sort(),["-7","0","7"]);
 assert.deepEqual(groups.future.map(event=>event.id),["8"]);
 assert.deepEqual(groups.archived.map(event=>event.id),["-8"]);
});


test("attendance roster filters independently by each selected class group", async () => {
  const { attendanceRoster } = await import("../src/domain/attendance-rules.js");
  const schedules = [
    { id: "adult", modality: "Karate", group: "13+" },
    { id: "kata", modality: "Karate", group: "Kata" },
    { id: "kumite", modality: "Karate", group: "Kumite" }
  ];
  const students = [
    { id: "both", name: "Ana", modalities: ["Karate"], classIds: ["adult", "kata", "kumite"] },
    { id: "kata-only", name: "Bruno", modalities: ["Karate"], classIds: ["kata"] },
    { id: "kumite-only", name: "Carla", modalities: ["Karate"], classIds: ["kumite"] },
    { id: "other-modality", name: "Duarte", modalities: ["Jiu-Jitsu"], classIds: ["adult"] }
  ];
  assert.deepEqual(attendanceRoster(students, "Karate", "", schedules, "13+").regular.map(s => s.id), ["both"]);
  assert.deepEqual(attendanceRoster(students, "Karate", "", schedules, "Kata").regular.map(s => s.id), ["both", "kata-only"]);
  assert.deepEqual(attendanceRoster(students, "Karate", "", schedules, "Kumite").regular.map(s => s.id), ["both", "kumite-only"]);
});
