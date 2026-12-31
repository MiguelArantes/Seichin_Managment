import {put} from "../data/repository.js";

export async function recordGraduation(data){
 if(!data.studentId||!["Karate","Jiu-Jitsu"].includes(data.modality)||!String(data.belt||"").trim()||!data.date)throw new Error("Regista uma graduação de Karate ou Jiu-Jitsu, com a descrição e a data.");
 return put("graduations",data);
}

export async function saveSchedule(data){
 if(!data.day||!data.time||!data.modality||!data.group)throw new Error("Preenche dia, hora, modalidade e faixa etária.");
 return put("schedules",data);
}
