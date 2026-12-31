import * as db from "../../data/repository.js";
import {saveSchedule} from "../../domain/dojo.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindScheduleHandlers(root,{render}){
root.querySelectorAll("[data-edit-schedule]").forEach(b=>b.onclick=async()=>{const row=await db.get("schedules",b.dataset.editSchedule),form=$("#schedule-form",root);if(!row||!form)return;for(const [key,value] of Object.entries(row))if(form.elements[key])form.elements[key].value=value;$("#schedule-form-title",root).textContent="Editar horário";$("#cancel-schedule-edit",root).hidden=false;form.scrollIntoView({behavior:"smooth",block:"start"});});
 $("#cancel-schedule-edit",root)?.addEventListener("click",()=>{const form=$("#schedule-form",root);form.reset();form.elements.id.value="";$("#schedule-form-title",root).textContent="Adicionar horário";$("#cancel-schedule-edit",root).hidden=true;});
 $("#schedule-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await saveSchedule(Object.fromEntries(new FormData(e.currentTarget)));render(root);}catch(err){alert(err.message);}});
 root.querySelectorAll("[data-delete-schedule]").forEach(b=>b.onclick=async()=>{const linked=(await db.all("attendance")).some(a=>a.scheduleId===b.dataset.deleteSchedule);if(linked){alert("Este horário já está associado a presenças. Não pode ser eliminado; edita-o ou mantém-no no histórico.");return;}const assigned=(await db.all("students").then(rows=>rows.filter(s=>s.status!=="deleted"))).some(s=>(s.classIds||[]).includes(b.dataset.deleteSchedule));if(assigned){alert("Este horário está associado a alunos. Remove primeiro as associações habituais nas respectivas fichas.");return;}if(await db.remove("schedules",b.dataset.deleteSchedule))render(root);});
}
