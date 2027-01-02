import {api} from "./api.js";
import {SHEET_HEADERS,SHEET_HEADER_ADDITIONS} from "./schema.js";
import {validateSheetHeaders} from "./schema-validation.js";

const enc=s=>encodeURIComponent(s);
const sheetUrl=(id,name,range)=>`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${enc(name+"!"+range)}`;

export async function ensureDataTabs(spreadsheetId,{readOnly=false}={}){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 const existing=new Map((book.sheets||[]).map(sheet=>[sheet.properties.title,sheet.properties]));
 const missing=Object.keys(SHEET_HEADERS).filter(name=>!existing.has(name));
 if(readOnly&&missing.length)throw new Error("A folha do dojo ainda não está totalmente configurada. Pede ao proprietário para concluir a configuração.");

 // Preflight all tabs. Only explicitly declared additive migrations are accepted.
 const migrations=[];
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  const properties=existing.get(name);
  if(!properties)continue;
  const current=await api(sheetUrl(spreadsheetId,name,"A1:ZZ1"));
  const actual=current.values?.[0]||[];
  if(!actual.length)continue;
  try{validateSheetHeaders(name,actual,headers);continue;}catch(error){
   const additions=SHEET_HEADER_ADDITIONS[name]||[];
   const previous=headers.filter(header=>!additions.includes(header));
   if(!additions.length||actual.length!==previous.length||!previous.every((header,index)=>actual[index]===header))throw error;
   if(readOnly)throw new Error(`A folha "${name}" precisa de uma atualização estrutural. Pede ao proprietário para concluir a migração.`);
   migrations.push({name,sheetId:properties.sheetId,index:actual.length-2,additions});
  }
 }
 if(missing.length){
  const requests=missing.map(title=>({addSheet:{properties:{title}}}));
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
 }
 for(const migration of migrations){
  const {name,sheetId,index,additions}=migration;
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests:[
   {insertDimension:{range:{sheetId,dimension:"COLUMNS",startIndex:index,endIndex:index+additions.length},inheritFromBefore:true}}
  ]})});
  const first=String.fromCharCode(65+index),last=String.fromCharCode(64+index+additions.length);
  await api(sheetUrl(spreadsheetId,name,`${first}1:${last}1`)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[additions]})});
 }
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  const current=await api(sheetUrl(spreadsheetId,name,"A1:ZZ1"));
  const actual=current.values?.[0]||[];
  const result=validateSheetHeaders(name,actual,headers);
  if(result.empty){
   if(readOnly)throw new Error(`A folha "${name}" ainda não está configurada. Pede ao proprietário para concluir a configuração.`);
   await api(sheetUrl(spreadsheetId,name,"A1")+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({values:[headers]})});
  }
 }
}
