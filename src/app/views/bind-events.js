import * as db from "../../data/repository.js";
import {printEventRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

async function saveEventForm(form,root,render){
 await db.put("events",Object.fromEntries(new FormData(form)));
 $("#event-dialog",root).close();
 await render(root);
}

function bindEventFiltering(root){
 $("#event-type-filter",root)?.addEventListener("change",event=>{
  root.querySelectorAll(".event-card").forEach(card=>
   card.classList.toggle("hidden",event.target.value!=="all"&&card.dataset.eventType!==event.target.value)
  );
 });
}

function bindRegistrationDialogs(root){
 root.querySelectorAll("[data-register-event]").forEach(button=>{
  button.addEventListener("click",async()=>{
   const form=$("#register-form",root);
   const event=await db.get("events",button.dataset.registerEvent);
   const weightField=$("#registration-weight-field",root);
   if(!form)return;
   form.reset();
   form.elements.eventId.value=button.dataset.registerEvent;
   if(weightField)weightField.hidden=event?.type!=="Competição";
   $("#register-dialog",root).showModal();
  });
 });
}

function bindEventPrinting(root){
 root.querySelectorAll("[data-print-event]").forEach(button=>{
  button.addEventListener("click",()=>printEventRoster(button.dataset.printEvent)
   .catch(error=>alert("Não foi possível gerar a lista: "+error.message)));
 });
}

function bindRegistrationActions(root,render){
 root.querySelectorAll("[data-toggle-registration]").forEach(button=>{
  button.addEventListener("click",async()=>{
   const registration=await db.get("registrations",button.dataset.toggleRegistration);
   if(!registration)return;
   await db.put("registrations",{...registration,present:!registration.present});
   await render(root);
  });
 });
 root.querySelectorAll("[data-remove-registration]").forEach(button=>{
  button.addEventListener("click",async()=>{
   if(await db.remove("registrations",button.dataset.removeRegistration))await render(root);
  });
 });
}

async function submitRegistration(form,root,render){
 const data=Object.fromEntries(new FormData(form));
 const duplicate=(await db.all("registrations")).some(row=>
  row.eventId===data.eventId&&row.studentId===data.studentId
 );
 if(duplicate){
  alert("Este aluno já está inscrito neste evento.");
  return;
 }
 await db.put("registrations",{...data,weightKg:data.weightKg||""});
 $("#register-dialog",root).close();
 await render(root);
}

export function bindEventHandlers(root,{render}){
 $("#event-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{await saveEventForm(event.currentTarget,root,render);}
  catch(error){alert(error?.message||"Não foi possível guardar o evento.");}
 });
 bindEventFiltering(root);
 bindRegistrationDialogs(root);
 bindEventPrinting(root);
 bindRegistrationActions(root,render);
 $("#register-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{await submitRegistration(event.currentTarget,root,render);}
  catch(error){alert(error?.message||"Não foi possível guardar a inscrição.");}
 });
}
