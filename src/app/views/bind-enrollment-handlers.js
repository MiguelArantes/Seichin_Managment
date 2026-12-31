import {registerEnrollmentEvent} from "../../domain/dojo.js";

const $=(selector,root=document)=>root.querySelector(selector);

export function bindEnrollmentHandlers(root,{render}){
$("#enrollment-form",root)?.addEventListener("submit",async e=>{e.preventDefault();try{await registerEnrollmentEvent(Object.fromEntries(new FormData(e.currentTarget)));alert("Acontecimento de inscrição registado.");render(root);}catch(err){alert(err.message);}});
}
