import test from "node:test";
import assert from "node:assert/strict";
import {
 ACTIVE_MODALITIES,TRAINING_GROUPS,trainingGroupsForModality,
 normalizeModalityLabel,GRADUATION_SYSTEMS,graduationLabel
} from "../src/domain/training-catalog.js";

test("active modality catalogue includes MMA and excludes retired label",()=>{
 assert.deepEqual(ACTIVE_MODALITIES,["Karate","Jiu-Jitsu","MMA"]);
 assert.equal(ACTIVE_MODALITIES.includes("Defesa Pessoal"),false);
});

test("Kata and Kumite are Karate-only training groups, not age bands",()=>{
 for(const label of ["Kata","Kumite"]){
  const group=trainingGroupsForModality("Karate").find(item=>item.label===label);
  assert.ok(group);
  assert.equal(group.kind,"discipline");
  assert.deepEqual(group.modalities,["Karate"]);
  assert.equal(trainingGroupsForModality("MMA").some(item=>item.label===label),false);
 }
 assert.deepEqual(TRAINING_GROUPS.filter(group=>group.kind==="age").map(group=>group.label),["3–5","6–9","9–12","13–17","18+"]);
});

test("legacy modality label is recognized without rewriting persisted history",()=>{
 assert.equal(normalizeModalityLabel("Defesa Pessoal"),"MMA");
 assert.equal(normalizeModalityLabel("Karate"),"Karate");
});

test("graduation systems distinguish Karate Kyu/Dan, Jiu-Jitsu belt and MMA",()=>{
 assert.deepEqual(GRADUATION_SYSTEMS.Karate.rankTypes,["Kyu","Dan"]);
 assert.equal(GRADUATION_SYSTEMS["Jiu-Jitsu"].supportsStripes,true);
 assert.deepEqual(GRADUATION_SYSTEMS.MMA.rankTypes,[]);
 assert.equal(graduationLabel({rankType:"Kyu",rankNumber:5}),"5º Kyu");
 assert.equal(graduationLabel({rankType:"Dan",rankNumber:2}),"2º Dan");
 assert.equal(graduationLabel({belt:"Azul"}),"Azul");
});
