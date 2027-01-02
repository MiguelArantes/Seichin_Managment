import test from "node:test";
import assert from "node:assert/strict";
import {
 ACTIVE_MODALITIES,KARATE_GROUPS,trainingGroupsForModality,
 normalizeModalityLabel,GRADUATION_SYSTEMS,graduationLabel
} from "../src/domain/training-catalog.js";

test("active modality catalogue includes MMA and excludes retired label",()=>{
 assert.deepEqual(ACTIVE_MODALITIES,["Karate","Jiu-Jitsu","MMA"]);
 assert.equal(ACTIVE_MODALITIES.includes("Defesa Pessoal"),false);
});

test("Kata and Kumite are available only in Karate",()=>{
 assert.deepEqual(KARATE_GROUPS,["Kata","Kumite"]);
 assert.ok(trainingGroupsForModality("Karate").includes("Kata"));
 assert.ok(trainingGroupsForModality("Karate").includes("Kumite"));
 assert.equal(trainingGroupsForModality("MMA").includes("Kata"),false);
 assert.equal(trainingGroupsForModality("Jiu-Jitsu").includes("Kumite"),false);
 assert.deepEqual(trainingGroupsForModality("MMA"),trainingGroupsForModality("Jiu-Jitsu"));
});

test("legacy modality label resolves to MMA without importing external student data",()=>{
 assert.equal(normalizeModalityLabel("Defesa Pessoal"),"MMA");
 assert.equal(normalizeModalityLabel("Karate"),"Karate");
});

test("graduation systems distinguish Karate Kyu/Dan, Jiu-Jitsu belt and MMA",()=>{
 assert.deepEqual(GRADUATION_SYSTEMS.Karate.rankTypes,["Kyu","Dan"]);
 assert.equal(GRADUATION_SYSTEMS.Karate.supportsIntermediateRanks,true);
 assert.equal(GRADUATION_SYSTEMS["Jiu-Jitsu"].supportsStripes,true);
 assert.deepEqual(GRADUATION_SYSTEMS.MMA.rankTypes,[]);
 assert.equal(graduationLabel({rankType:"Kyu",rankNumber:5}),"5º Kyu");
 assert.equal(graduationLabel({rankType:"Dan",rankNumber:2}),"2º Dan");
 assert.equal(graduationLabel({belt:"Azul"}),"Azul");
});
