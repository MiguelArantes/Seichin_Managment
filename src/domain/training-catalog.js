export const ACTIVE_MODALITIES = Object.freeze(["Karate","Jiu-Jitsu","MMA"]);
export const LEGACY_MODALITY_LABELS = Object.freeze({"Defesa Pessoal":"MMA"});
export const KARATE_GROUPS = Object.freeze(["Kata","Kumite"]);
export const AGE_TRAINING_GROUPS = Object.freeze(["3–5","6–8","9–12","13–17","18+","13+","Todos"]);
export const GRADUATION_SYSTEMS = Object.freeze({
 Karate:Object.freeze({rankTypes:["Kyu","Dan"],supportsIntermediateRanks:true,requiresBeltColour:true}),
 "Jiu-Jitsu":Object.freeze({rankTypes:["Belt"],supportsStripes:true,requiresBeltColour:true}),
 MMA:Object.freeze({rankTypes:[],requiresBeltColour:false})
});
export function trainingGroupsForModality(modality){
 return modality==="Karate"?[...AGE_TRAINING_GROUPS,...KARATE_GROUPS]:[...AGE_TRAINING_GROUPS];
}
export function normalizeModalityLabel(value){
 const label=String(value||"").trim();
 return LEGACY_MODALITY_LABELS[label]||label;
}
export function graduationLabel(row){
 if(row?.rankType==="Kyu"||row?.rankType==="Dan"){
  let value=String(row.rankValue||row.rankNumber||"").trim();
  if(/^[0-9]+$/.test(value))value+="º";
  return value?value+" "+row.rankType:row.rankType;
 }
 return String(row?.belt||row?.displayLabel||"").trim();
}
