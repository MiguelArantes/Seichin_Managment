import assert from "node:assert/strict";
import {BASE_HEADERS,SHEET_HEADERS} from "../src/integrations/google/schema.js";
import {serialize,deserialize,modalityRows,MODALITIES,CLASS_TYPES} from "../src/integrations/google/record-codec.js";
import {validateSheetHeaders} from "../src/integrations/google/schema-validation.js";
import {KARATE_GRADE_OPTIONS,DAN_GRADE_OPTIONS} from "../src/domain/training-catalog.js";

assert.equal(Object.keys(BASE_HEADERS).length,Object.keys(SHEET_HEADERS).length);
for(const [sheet,headers] of Object.entries(SHEET_HEADERS)){
 assert.deepEqual(headers.slice(0,-2),BASE_HEADERS[sheet],sheet+" business columns");
 assert.deepEqual(headers.slice(-2),["apagado","sync_atualizado_em"],sheet+" technical columns");
 assert.equal(new Set(headers).size,headers.length,sheet+" duplicate columns");
 assert.deepEqual(validateSheetHeaders(sheet,headers,headers),{valid:true,empty:false});
}

const cases={
 students:{id:"student-1",name:"Ana",birthDate:"2015-04-03",status:"active",phone1:"910000001",phone2:"910000002",email1:"ana@example.test",email2:"responsavel@example.test",monthlyFee:35,annualFee:20,notes:"nota sentinela",createdAt:"2026-01-01",updatedAt:"2026-12-31",modalities:["Karate","Jiu-Jitsu"],memberNumber:"ASSOC-1",karateFederationNumber:"FK-1",jiuJitsuFederationNumber:"FJJ-1",enrollmentDate:"2024-09-01",karateAssociationNumber:"KA-1",jiuJitsuAssociationNumber:"JA-1",classIds:["turma-1","turma-2"]},
 studentEnrollments:{id:"en-1",studentId:"student-1",eventType:"renewal",eventDate:"2026-09-01",effectiveDate:"2026-09-02",enrollmentYear:"2026",notes:"inscrição"},
 attendance:{id:"att-1",studentId:"student-1",modality:"Karate",group:"9–12",date:"2026-12-31",scheduleId:"turma-1"},
 events:{id:"event-1",name:"Estágio",type:"stage",modality:"Karate",date:"2026-12-31",location:"Porto",notes:"evento"},
 registrations:{id:"reg-1",eventId:"event-1",studentId:"student-1",present:true,weightKg:42},
 graduations:{id:"grad-1",studentId:"student-1",modality:"Karate",catalogueGraduationId:"kyu-1",belt:"6.º Kyu · Verde",date:"2026-12-31",notes:"graduação",rankType:"Kyu",rankValue:"6.º",beltColour:"Verde"},
 debts:{id:"debt-1",studentId:"student-1",kind:"monthly",period:"2026-12",amount:35,paid:10,status:"partial",createdAt:"2026-12-01"},
 payments:{id:"payment-1",studentId:"student-1",kind:"monthly",period:"2026-12",amount:10,note:"pagamento",date:"2026-12-31",method:"MB Way",invoiceIssued:true,invoiceNumber:"FT-1"},
 schedules:{id:"turma-1",day:"Segunda-feira",time:"18:00",modality:"Karate",group:"9–12",name:"Infantis",teacher:"Sensei"},
 settings:{id:"setting-1",value:"valor"},
 meta:{id:"meta-1",value:"valor"}
};
const destinations={students:"Alunos",studentEnrollments:"InscricoesAlunos",attendance:"Presencas",events:"Eventos",registrations:"Inscricoes",graduations:"Graduacoes",debts:"Dividas",payments:"Pagamentos",schedules:"Horarios",settings:"Configuracoes",meta:"Metadados"};
for(const [table,record] of Object.entries(cases)){
 const sheet=destinations[table],row=serialize(table,record);
 assert.ok(SHEET_HEADERS[sheet],table+" destination missing");
 assert.equal(row.length,BASE_HEADERS[sheet].length,table+" serialized width");
 const stamp=record.updatedAt||record.createdAt||"2026-12-31T12:00:00.000Z";
 const restored=deserialize(table,[...row,"false",stamp]);
 for(const [key,value] of Object.entries(record))assert.deepEqual(restored[key],value,table+"."+key+" column mapping");
}
assert.deepEqual(BASE_HEADERS.Alunos,["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","data_inscricao","numero_associado_karate","numero_associado_jiu_jitsu","turmas_ids"]);
assert.deepEqual(BASE_HEADERS.Pagamentos,["id","aluno_id","tipo","periodo","valor","nota","data","metodo","fatura_emitida","numero_fatura"]);
assert.deepEqual(BASE_HEADERS.Presencas,["id","aluno_id","modalidade_id","tipo_aula_id","data","horario_id"]);
assert.deepEqual(BASE_HEADERS.Graduacoes.slice(-3),["tipo_graduacao","valor_graduacao","cor_cinto"]);
assert.equal(modalityRows([{id:"student-1",modalities:["Karate"],updatedAt:"2026-12-31"}])[0].length,SHEET_HEADERS.AlunoModalidade.length);
assert.equal(serialize("graduations",{id:"g",studentId:"s",modality:"Karate",rankType:"Dan",rankValue:"2",beltColour:"Preto",belt:"2º Dan · Preto",date:"2027-01-02",notes:""})[7],"Dan");
assert.equal(deserialize("attendance",["a","s","mod-defesa-pessoal","tipo-kata","2027-01-02",""] ).modality,"MMA");
assert.equal(deserialize("attendance",["a","s","mod-karate","tipo-kata","2027-01-02",""] ).group,"Kata");
assert.deepEqual(MODALITIES,["Karate","Jiu-Jitsu","MMA"]);
assert.ok(CLASS_TYPES.includes("13+"));
assert.ok(CLASS_TYPES.includes("Kata"));
assert.ok(CLASS_TYPES.includes("Kumite"));
assert.ok(SHEET_HEADERS.CatalogoGraduacoes,"Graduation catalogue sheet must be created");

assert.deepEqual(BASE_HEADERS.Alunos.slice(-2),["numero_associado_jiu_jitsu","turmas_ids"]);
assert.deepEqual(BASE_HEADERS.Graduacoes.slice(-3),["tipo_graduacao","valor_graduacao","cor_cinto"]);
assert.deepEqual(CLASS_TYPES.slice(-2),["Kata","Kumite"]);
assert.deepEqual(MODALITIES,["Karate","Jiu-Jitsu","MMA"]);
for(const grade of KARATE_GRADE_OPTIONS){
 const record={id:"grade-"+grade.value,studentId:"student-1",modality:"Karate",rankType:"Kyu",rankValue:grade.value,beltColour:grade.colour,belt:grade.label+" · "+grade.colour,date:"2027-01-02",notes:""};
 const row=serialize("graduations",record);
 assert.equal(row.length,BASE_HEADERS.Graduacoes.length,"graduation row width "+grade.value);
 const restored=deserialize("graduations",[...row,"false","2027-01-02T10:00:00.000Z"]);
 assert.equal(restored.rankValue,grade.value,"graduation rank round-trip "+grade.value);
 assert.equal(restored.beltColour,grade.colour,"graduation colour round-trip "+grade.value);
}
for(const grade of DAN_GRADE_OPTIONS){
 const record={id:"dan-"+grade.value,studentId:"student-1",modality:"Karate",rankType:"Dan",rankValue:grade.value,beltColour:grade.colour,belt:grade.label+" · "+grade.colour,date:"2027-01-02",notes:""};
 const row=serialize("graduations",record);
 const restored=deserialize("graduations",[...row,"false","2027-01-02T10:00:00.000Z"]);
 assert.equal(restored.rankType,"Dan");
 assert.equal(restored.rankValue,grade.value);
 assert.equal(restored.beltColour,"Preto");
}

console.log("Fresh Google Sheets schema and semantic codec validation OK:",Object.keys(SHEET_HEADERS).length,"tabs.");
