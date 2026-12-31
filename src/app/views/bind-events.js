import * as db from "../../data/repository.js";
import {printEventRoster} from "../print.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindEventHandlers(root,{render}){
$("#event-form",root)?.addEventListener("submit",async e=>{e.preventDefault();await db.put("events",Object.fromEntries(new FormData(e.currentTarget)));$("#event-dialog",root).close();render(root);});
 $("#event-type-filter",root)?.addEventListener("change",e=>root.querySelectorAll(".event-card").forEach(card=>card.classList.toggle("hidden",e.target.value!=="all"&&card.dataset.eventType!==e.target.value)));
 root.querySelectorAll("[data-register-event]").forEach(b=>b.onclick=async()=>{const f=$("#register-form",root),event=await db.get("events",b.dataset.registerEvent),weightField=$("#registration-weight-field",root);f.reset();f.elements.eventId.value=b.dataset.registerEvent;if(weightField)weightField.hidden=event?.type!=="Competição";$("#register-dialog",root).showModal();});
 root.querySelectorAll("[data-print-event]").forEach(b=>b.onclick=()=>printEventRoster(b.dataset.printEvent).catch(err=>alert("Não foi possível gerar a lista: "+err.message)));
 root.querySelectorAll("[data-toggle-registration]").forEach(b=>b.onclick=async()=>{const registration=await db.get("registrations",b.dataset.toggleRegistration);if(!registration)return;await db.put("registrations",{...registration,present:!registration.present});render(root);});
 root.querySelectorAll("[data-remove-registration]").forEach(b=>b.onclick=async()=>{if(await db.remove("registrations",b.dataset.removeRegistration))render(root);});
 $("#register-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));const duplicate=(await db.all("registrations")).some(r=>r.eventId===data.eventId&&r.studentId===data.studentId);if(duplicate){alert("Este aluno já está inscrito neste evento.");return;}await db.put("registrations",{...data,weightKg:data.weightKg||""});$("#register-dialog",root).close();render(root);});
}
