import {put} from "../data/repository.js";
import {GRADUATION_SYSTEMS,trainingGroupsForModality} from "./training-catalog.js";

export async function recordGraduation(data){
 const system=GRADUATION_SYSTEMS[data.modality];
 if(!data.studentId||!system||!data.date)throw new Error("Seleciona um aluno, uma modalidade válida e a data.");
 if(data.modality==="Karate"){
  if(!["Kyu","Dan"].includes(data.rankType)||!String(data.rankValue||"").trim())throw new Error("Indica o Kyu ou Dan.");
  if(!String(data.beltColour||"").trim())throw new Error("Indica a cor do cinto correspondente.");
  const rankValue=String(data.rankValue).trim();
  const rankLabel=/^[0-9]+$/.test(rankValue)?rankValue+"º":rankValue;
  data.belt=rankLabel+" "+data.rankType+" · "+String(data.beltColour).trim();
 }else if(data.modality==="Jiu-Jitsu"){
  if(!String(data.belt||"").trim())throw new Error("Indica a graduação/cinto de Jiu-Jitsu.");
  data.rankType="Belt";
 }else{
  data.rankType="";
  data.rankValue="";
  data.belt=String(data.belt||"").trim();
 }
 return put("graduations",data);
}

export async function saveSchedule(data){
 if(!data.day||!data.time||!data.modality||!data.group)throw new Error("Preenche dia, hora, modalidade e grupo.");
 if(!trainingGroupsForModality(data.modality).includes(data.group))throw new Error("Este grupo não está disponível para a modalidade selecionada.");
 return put("schedules",data);
}
