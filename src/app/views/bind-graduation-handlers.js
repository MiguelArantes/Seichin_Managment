import {graduationAlerts,recordGraduation} from "../../domain/dojo.js";
import {datePT} from "../../domain/formatters.js";
import {printDojoRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindGraduationHandlers(root,{render}){
$("#print-graduation-alerts",root)?.addEventListener("click",async()=>{const alerts=(await graduationAlerts()).filter(a=>a.student.status!=="inactive");if(!alerts.length){alert("Não existem alunos inscritos com graduações a acompanhar há mais de 9 meses.");return;}printDojoRoster("Graduações a acompanhar","Alunos inscritos · mais de 9 meses desde a última graduação",alerts.sort((a,b)=>a.student.name.localeCompare(b.student.name,"pt-PT")||a.modality.localeCompare(b.modality,"pt-PT")).map(a=>[a.student.name,a.modality,datePT(a.lastDate),a.days+" dias"]),["Nome do aluno","Modalidade","Última graduação","Tempo decorrido"]);});
 $("#graduation-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await recordGraduation(Object.fromEntries(new FormData(e.currentTarget)));$("#graduation-dialog",root).close();render(root);}catch(err){alert(err.message);}});
}
