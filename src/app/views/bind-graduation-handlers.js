import {graduationAlerts,recordGraduation} from "../../domain/dojo.js";
import {datePT} from "../../domain/formatters.js";
import {printDojoRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

async function printGraduationAlerts(){
 const alerts=(await graduationAlerts()).filter(item=>item.student.status!=="inactive");
 if(!alerts.length){
  alert("Não existem alunos inscritos com graduações a acompanhar há mais de 9 meses.");
  return;
 }
 const rows=alerts
  .sort((a,b)=>
   a.student.name.localeCompare(b.student.name,"pt-PT")||
   a.modality.localeCompare(b.modality,"pt-PT")
  )
  .map(item=>[
   item.student.name,
   item.modality,
   datePT(item.lastDate),
   item.days+" dias"
  ]);
 printDojoRoster(
  "Graduações a acompanhar",
  "Alunos inscritos · mais de 9 meses desde a última graduação",
  rows,
  ["Nome do aluno","Modalidade","Última graduação","Tempo decorrido"]
 );
}

async function submitGraduationForm(form,root,render){
 await recordGraduation(Object.fromEntries(new FormData(form)));
 $("#graduation-dialog",root).close();
 await render(root);
}

export function bindGraduationHandlers(root,{render}){
 const modality=$("#graduation-modality",root);
 const updateGraduationFields=()=>{
  const value=modality?.value||"Karate",form=$("#graduation-form",root);
  const karate=$("#karate-graduation-fields",root),jiujitsu=$("#jiujitsu-graduation-fields",root),mma=$("#mma-graduation-fields",root);
  if(karate)karate.hidden=value!=="Karate";
  if(jiujitsu)jiujitsu.hidden=value!=="Jiu-Jitsu";
  if(mma)mma.hidden=value!=="MMA";
  if(form){
   if(form.elements.rankValue)form.elements.rankValue.required=value==="Karate";
   if(form.elements.beltColour)form.elements.beltColour.required=value==="Karate";
   if(form.elements.belt)form.elements.belt.required=value==="Jiu-Jitsu";
  }
 };
 modality?.addEventListener("change",updateGraduationFields);
 updateGraduationFields();
 $("#print-graduation-alerts",root)?.addEventListener("click",async()=>{
  try{
   await printGraduationAlerts();
  }catch(error){
   alert(error?.message||"Não foi possível preparar a lista de graduações.");
  }
 });
 $("#graduation-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   await submitGraduationForm(event.currentTarget,root,render);
  }catch(error){
   alert(error?.message||"Não foi possível registar a graduação.");
  }
 });
}
