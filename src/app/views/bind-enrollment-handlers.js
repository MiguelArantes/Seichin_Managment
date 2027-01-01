import {registerEnrollmentEvent} from "../../domain/dojo.js";

const $=(selector,root=document)=>root.querySelector(selector);

async function submitEnrollmentForm(form,root,render){
 const values=Object.fromEntries(new FormData(form));
 await registerEnrollmentEvent(values);
 alert("Acontecimento de inscrição registado.");
 await render(root);
}

export function bindEnrollmentHandlers(root,{render}){
 $("#enrollment-form",root)?.addEventListener("submit",async event=>{
  event.preventDefault();
  try{
   await submitEnrollmentForm(event.currentTarget,root,render);
  }catch(error){
   alert(error?.message||"Não foi possível registar o acontecimento.");
  }
 });
}
