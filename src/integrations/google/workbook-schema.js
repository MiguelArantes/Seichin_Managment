import {api} from "./client.js";
import {SHEET_HEADERS} from "./schema.js";
import {validateSheetHeaders} from "./schema-validation.js";

const enc=s=>encodeURIComponent(s);
const sheetUrl=(id,name,range)=>`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${enc(name+"!"+range)}`;

export async function ensureDataTabs(spreadsheetId,{readOnly=false}={}){
 const book=await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`);
 const existing=new Map((book.sheets||[]).map(sheet=>[sheet.properties.title,sheet.properties]));
 const missing=Object.keys(SHEET_HEADERS).filter(name=>!existing.has(name));
 if(readOnly&&missing.length)throw new Error("A folha do dojo ainda não está totalmente configurada. Pede ao proprietário para concluir a configuração.");

 // Preflight every existing tab before making any change to the workbook.
 for(const [name,headers] of Object.entries(SHEET_HEADERS)){
  if(!existing.has(name))continue;
  const current=await api(sheetUrl(spreadsheetId,name,"A1:ZZ1"));
  const actual=current.values?.[0]||[];
  if(actual.length)validateSheetHeaders(name,actual,headers);
 }

 if(missing.length){
  const requests=missing.map(title=>({addSheet:{properties:{title}}}));
  await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,{method:"POST",body:JSON.stringify({requests})});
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
