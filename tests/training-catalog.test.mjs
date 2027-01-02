import test from "node:test";
import assert from "node:assert/strict";
import {
 ACTIVE_MODALITIES,KARATE_GROUPS,trainingGroupsForModality,
 normalizeModalityLabel,GRADUATION_SYSTEMS,graduationLabel,JIU_JITSU_ADULT_BELT_OPTIONS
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

test("IOGKF-style Okinawan Goju-Ryu reference progression is explicit and configurable",async()=>{
 const {IOGKF_KYU_PROGRESS,KARATE_GRADE_OPTIONS,DAN_GRADE_OPTIONS,karateSuggestedColour}=await import("../src/domain/training-catalog.js");
 assert.equal(IOGKF_KYU_PROGRESS.find(item=>item.value==="10").colour,"Branco");
 assert.equal(IOGKF_KYU_PROGRESS.find(item=>item.value==="9").colour,"Branco");
 assert.equal(IOGKF_KYU_PROGRESS.find(item=>item.value==="8").colour,"Amarelo");
 assert.equal(IOGKF_KYU_PROGRESS.find(item=>item.value==="6").colour,"Verde");
 assert.equal(IOGKF_KYU_PROGRESS.find(item=>item.value==="1").colour,"Castanho");
 assert.ok(KARATE_GRADE_OPTIONS.some(item=>item.value==="9/8"&&item.colour==="Branco / Amarelo"));
 assert.ok(KARATE_GRADE_OPTIONS.some(item=>item.value==="8/7"&&item.colour==="Amarelo / Laranja"));
 assert.ok(KARATE_GRADE_OPTIONS.some(item=>item.value==="7/6"&&item.colour==="Laranja / Verde"));
 assert.ok(KARATE_GRADE_OPTIONS.some(item=>item.value==="6/5"&&item.colour==="Verde / Azul"));
 assert.ok(KARATE_GRADE_OPTIONS.some(item=>item.value==="5/4"&&item.colour==="Azul / Vermelho"));
 assert.equal(karateSuggestedColour("Kyu","4"),"Vermelho");
 assert.equal(DAN_GRADE_OPTIONS[0].colour,"Preto");
 assert.equal(karateSuggestedColour("Dan","1"),"Preto");
});

test("adult Jiu-Jitsu belt catalogue contains the five Seichin colours in progression order",()=>{
 assert.deepEqual(JIU_JITSU_ADULT_BELT_OPTIONS.map(item=>item.value),["Branca","Azul","Roxa","Castanha","Preta"]);
 assert.ok(JIU_JITSU_ADULT_BELT_OPTIONS.every(item=>item.label&&item.colour));
});
