import {api} from "./client.js";
import {SHEET_HEADERS} from "./schema.js";

const col=n=>{let s="";while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;};
const enc=s=>encodeURIComponent(s);
const sheetUrl=(id,name,range)=>`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${enc(name+"!"+range)}`;

export async function ensureDataTabs(spreadsheetId,{readOnly=false}={}){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 const existing=new Map((book.sheets||[]).map(s=>[s.properties.title,s.properties]));
 const missing=Object.keys(SHEET_HEADERS).filter(name=>!existing.has(name));
 if(readOnly&&missing.length)throw new Error("A folha do dojo ainda não está totalmente configurada. Pede ao proprietário para concluir a configuração.");
 const requests=missing.map(title=>({addSheet:{properties:{title}}}));
 if(requests.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  const current=await api(sheetUrl(spreadsheetId,name,"A1:ZZ1"));
  const actual=current.values?.[0]||[];
  if(!actual.length){
   if(readOnly)throw new Error(`A folha "${name}" ainda não tem cabeçalhos. Pede ao proprietário para concluir a configuração.`);
   await api(sheetUrl(spreadsheetId,name,"A1")+ "?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[headers]})});
   continue;
  }
  // Add student identification columns before the two technical sync columns.
  const legacyStudentHeaders=["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","apagado","sync_atualizado_em"];
  if(name==="Alunos"&&JSON.stringify(actual)===JSON.stringify(legacyStudentHeaders)){
   if(readOnly)throw new Error('A ficha de aluno precisa de atualização pelo proprietário.');
   const sheetId=existing.get(name).sheetId;
   await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{insertDimension:{range:{sheetId,dimension:"COLUMNS",startIndex:14,endIndex:18},inheritFromBefore:false}}]})});
   await api(sheetUrl(spreadsheetId,name,"O1:R1")+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[["numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","data_inscricao"]]})});
   actual.splice(14,0,"numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","data_inscricao");
  }
  // Migrate workbooks that already contain the three student identification columns.
  const previousStudentHeaders=["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","apagado","sync_atualizado_em"];
  if(name==="Alunos"&&JSON.stringify(actual)===JSON.stringify(previousStudentHeaders)){
   if(readOnly)throw new Error("A ficha de aluno precisa de atualização pelo proprietário.");
   const sheetId=existing.get(name).sheetId;
   await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{insertDimension:{range:{sheetId,dimension:"COLUMNS",startIndex:17,endIndex:18},inheritFromBefore:false}}]})});
   await api(sheetUrl(spreadsheetId,name,"R1")+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[["data_inscricao"]]})});
   actual.splice(17,0,"data_inscricao");
  }
  // Safe, additive header migration only. Also recognize the previous sync metadata label.
  if(actual.length===headers.length&&actual.slice(0,-1).every((h,i)=>headers[i]===h)&&actual.at(-1)==="atualizado_em"&&headers.at(-1)==="sync_atualizado_em"){
   if(readOnly)throw new Error(`A estrutura da folha "${name}" precisa de atualização pelo proprietário.`);
   await api(sheetUrl(spreadsheetId,name,`${col(headers.length)}1`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[["sync_atualizado_em"]]})});
   actual[actual.length-1]="sync_atualizado_em";
  }
  // Schema evolution: append newly declared business columns immediately before
  // the two technical columns. Existing data and tombstone/timestamp values shift
  // together; no existing column is overwritten.
  const expectedBusiness=headers.slice(0,-2);
  if(actual.length>=2&&actual.at(-2)==="apagado"&&actual.at(-1)==="sync_atualizado_em"){
   const actualBusiness=actual.slice(0,-2);
   const isCompatiblePrefix=actualBusiness.every((header,index)=>expectedBusiness[index]===header);
   if(isCompatiblePrefix&&actualBusiness.length<expectedBusiness.length){
    if(readOnly)throw new Error(`A estrutura da folha "${name}" precisa de atualização pelo proprietário.`);
    const missing=expectedBusiness.slice(actualBusiness.length);
    const sheetId=existing.get(name).sheetId;
    await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[{insertDimension:{range:{sheetId,dimension:"COLUMNS",startIndex:actualBusiness.length,endIndex:expectedBusiness.length},inheritFromBefore:false}}]})});
    const start=col(actualBusiness.length+1),end=col(expectedBusiness.length);
    await api(sheetUrl(spreadsheetId,name,`${start}1:${end}1`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[missing]})});
    actual.splice(actualBusiness.length,0,...missing);
   }
  }
  if(actual.some((h,i)=>headers[i]!==h))
   throw new Error(`A folha "${name}" tem cabeçalhos incompatíveis. Os dados foram preservados; é necessária uma migração assistida.`);
  if(actual.length<headers.length){
   if(readOnly)throw new Error(`A estrutura da folha "${name}" precisa de atualização pelo proprietário.`);
   const start=col(actual.length+1),end=col(headers.length);
   await api(sheetUrl(spreadsheetId,name,`${start}1:${end}1`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[headers.slice(actual.length)]})});
   // Backfill the newly introduced sync columns on pre-existing rows.
   const data=await api(sheetUrl(spreadsheetId,name,"A2:ZZ"));
   const repairs=[];
   for(let i=0;i<(data.values||[]).length;i++){
    const row=data.values[i]||[];
    if(!row[0]||row.length>=headers.length)continue;
    let stamp="";
    if(name==="Alunos")stamp=row[12]||"";
    else if(name==="Dividas")stamp=row[7]||"";
    else if(name==="Configuracoes"||name==="Metadados"){try{const parsed=JSON.parse(row[1]||"{}");stamp=parsed.updatedAt||parsed.createdAt||"";}catch{}}
    const normalized=[...row.slice(0,headers.length-2), "false", stamp];
    while(normalized.length<headers.length)normalized.splice(normalized.length-2,0,"");
    repairs.push({range:`${name}!A${i+2}:${end}${i+2}`,values:[normalized]});
   }
   if(repairs.length)await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,{method:"POST",body:JSON.stringify({valueInputOption:"RAW",data:repairs})});
  }
 }
}
