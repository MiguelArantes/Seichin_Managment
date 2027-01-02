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
   if(!form)return;
   form.reset();
   form.elements.eventId.value=button.dataset.registerEvent;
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
 root.querySelectorAll("[data-edit-registration-weight]").forEach(button=>{
  button.addEventListener("click",async()=>{
   const registration=await db.get("registrations",button.dataset.editRegistrationWeight);
   if(!registration)return;
   const form=$("#registration-weight-form",root);
   if(!form)return;
   form.reset();
   form.elements.registrationId.value=registration.id;
   form.elements.weightKg.value=registration.weightKg||"";
   $("#registration-weight-dialog",root).showModal();
   form.elements.weightKg.focus();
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
 await db.put("registrations",{...data,weightKg:""});
 $("#register-dialog",root).close();
 await render(root);
}

async function saveRegistrationWeight(form,root,render){
 const data=Object.fromEntries(new FormData(form));
 const registration=await db.get("registrations",data.registrationId);
 if(!registration)throw new Error("Não foi possível encontrar a inscrição.");
 const parsed=Number(String(data.weightKg).replace(",","."));
 if(!Number.isFinite(parsed)||parsed<1||parsed>300)throw new Error("Indica um peso válido entre 1 e 300 kg.");
 await db.put("registrations",{...registration,weightKg:String(parsed)});
 $("#registration-weight-dialog",root).close();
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
 $("#registration-weight-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{await saveRegistrationWeight(event.currentTarget,root,render);}
  catch(error){alert(error?.message||"Não foi possível guardar o peso.");}
 });
}
