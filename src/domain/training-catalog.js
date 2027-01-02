import {AGE_GROUPS} from "./dojo-constants.js";

/**
 * Training taxonomy kept separate from student age bands.
 * Group IDs are stable persistence values; labels are presentation values.
 */
export const ACTIVE_MODALITIES = Object.freeze(["Karate","Jiu-Jitsu","MMA"]);

export const LEGACY_MODALITY_LABELS = Object.freeze({
 "Defesa Pessoal": "MMA"
});

const ageGroups = AGE_GROUPS
 .filter(label => !["13+","Todos"].includes(label))
 .map((label,index) => Object.freeze({
  id: "age-"+String(index+1),
  label,
  kind: "age",
  modalities: ACTIVE_MODALITIES
 }));

export const TRAINING_GROUPS = Object.freeze([
 ...ageGroups,
 Object.freeze({id:"karate-kumite",label:"Kumite",kind:"discipline",modalities:["Karate"]}),
 Object.freeze({id:"karate-kata",label:"Kata",kind:"discipline",modalities:["Karate"]})
]);

export function trainingGroupsForModality(modality) {
 return TRAINING_GROUPS.filter(group => group.modalities.includes(modality));
}

export function normalizeModalityLabel(value) {
 const label=String(value||"").trim();
 return LEGACY_MODALITY_LABELS[label]||label;
}

/**
 * Graduation systems describe the rank, while belt/colour is a derived
 * presentation attribute. Colour mappings must come from the dojo's
 * validated graduation catalogue; this module deliberately invents none.
 */
export const GRADUATION_SYSTEMS = Object.freeze({
 Karate: Object.freeze({
  rankTypes: Object.freeze(["Kyu","Dan"]),
  requiresBeltColour: true,
  supportsIntermediateRanks: true
 }),
 "Jiu-Jitsu": Object.freeze({
  rankTypes: Object.freeze(["Belt"]),
  requiresBeltColour: true,
  supportsStripes: true
 }),
 MMA: Object.freeze({
  rankTypes: Object.freeze([]),
  requiresBeltColour: false
 })
});

export function graduationLabel(graduation) {
 if(!graduation)return "";
 const type=String(graduation.rankType||"").trim();
 const number=String(graduation.rankNumber??"").trim();
 if(type==="Kyu"||type==="Dan")return number?number+"º "+type:type;
 return String(graduation.displayLabel||graduation.belt||"").trim();
}
