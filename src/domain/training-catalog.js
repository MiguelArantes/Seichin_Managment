export const ACTIVE_MODALITIES = Object.freeze(["Karate","Jiu-Jitsu","MMA"]);
export const LEGACY_MODALITY_LABELS = Object.freeze({"Defesa Pessoal":"MMA"});
export const KARATE_GROUPS = Object.freeze(["Kata","Kumite"]);
export const AGE_TRAINING_GROUPS = Object.freeze(["3–5","6–8","9–12","13–17","18+","13+","Todos"]);

// Suggested Okinawan Goju-Ryu progression from the dojo reference supplied by the user.
// This is configurable guidance, NOT a certified IOGKF Portugal grading-colour standard.
export const IOGKF_KYU_PROGRESS = Object.freeze([
 {value:"10",label:"10.º Kyu",colour:"Branco"},
 {value:"9",label:"9.º Kyu",colour:"Branco"},
 {value:"8",label:"8.º Kyu",colour:"Amarelo"},
 {value:"7",label:"7.º Kyu",colour:"Laranja"},
 {value:"6",label:"6.º Kyu",colour:"Verde"},
 {value:"5",label:"5.º Kyu",colour:"Verde"},
 {value:"4",label:"4.º Kyu",colour:"Vermelho"},
 {value:"3",label:"3.º Kyu",colour:"Castanho"},
 {value:"2",label:"2.º Kyu",colour:"Castanho"},
 {value:"1",label:"1.º Kyu",colour:"Castanho"}
]);
export const KARATE_GRADE_OPTIONS = Object.freeze([
 ...IOGKF_KYU_PROGRESS,
 {value:"8/7",label:"8.º/7.º Kyu (intermédio)",colour:"Amarelo / Laranja"},
 {value:"7/6",label:"7.º/6.º Kyu (intermédio)",colour:"Laranja / Verde"},
 {value:"6/5",label:"6.º/5.º Kyu (intermédio)",colour:"Verde / Azul"},
 {value:"9/8",label:"9.º/8.º Kyu (intermédio)",colour:"Branco / Amarelo"},
 {value:"5/4",label:"5.º/4.º Kyu (intermédio)",colour:"Azul / Vermelho"}
]);
export const DAN_GRADE_OPTIONS = Object.freeze(Array.from({length:10},(_,i)=>({value:String(i+1),label:(i+1)+"º Dan",colour:"Preto"})));
// Adult Jiu-Jitsu belt colours observed at Seichin; stripe rules remain to be confirmed.
export const JIU_JITSU_ADULT_BELT_OPTIONS = Object.freeze([
 {value:"Branca",label:"Branca",colour:"#f5f5f2"},
 {value:"Azul",label:"Azul",colour:"#2563eb"},
 {value:"Roxa",label:"Roxa",colour:"#7e22ce"},
 {value:"Castanha",label:"Castanha",colour:"#854d0e"},
 {value:"Preta",label:"Preta",colour:"#171717"}
]);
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
export function karateSuggestedColour(rankType,rankValue){
 if(rankType==="Dan")return "Preto";
 return KARATE_GRADE_OPTIONS.find(item=>item.value===String(rankValue||""))?.colour||"";
}
export function graduationLabel(row){
 if(row?.rankType==="Kyu"||row?.rankType==="Dan"){
  let value=String(row.rankValue||row.rankNumber||"").trim();
  if(/^[0-9]+$/.test(value))value+="º";
  return value?value+" "+row.rankType:row.rankType;
 }
 return String(row?.belt||row?.displayLabel||"").trim();
}
