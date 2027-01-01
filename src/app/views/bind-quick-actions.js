const $=(selector,root=document)=>root.querySelector(selector);

export function bindQuickActions(root,{setCurrent,render,createMonthlyDebts}){
 $("#create-schedule-shortcut",root)?.addEventListener("click",()=>{setCurrent("schedules");render(root);});
 $("#new-event",root)?.addEventListener("click",()=>$("#event-dialog",root).showModal());
 $("#new-graduation",root)?.addEventListener("click",()=>$("#graduation-dialog",root).showModal());
}
