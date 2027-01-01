const $=(selector,root=document)=>root.querySelector(selector);
export function bindNavigation(root,{render,runSync,getCurrent,setCurrent,openStudent}){
root.querySelectorAll("[data-nav]").forEach(b=>b.onclick=async event=>{event.preventDefault();const scrollY=window.scrollY;setCurrent(b.dataset.nav);await render(root);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));window.scrollTo({top:scrollY,left:0,behavior:"instant"});});
 root.querySelectorAll("[data-go]").forEach(b=>b.onclick=async()=>{const scrollY=window.scrollY;setCurrent(b.dataset.go);await render(root);window.scrollTo(0,scrollY);});
 $("#refresh",root)?.addEventListener("click",async event=>{
  const button=event.currentTarget,original=button.textContent;
  if(button.disabled)return;
  button.disabled=true;button.textContent="A atualizar…";
  const status=$("#sync-state",root);
  try{
   if(navigator.onLine&&runSync)await runSync();
   else if(!navigator.onLine&&status)status.textContent="Sem ligação à internet — a mostrar dados guardados.";
   await render(root);
  }catch(error){
   if(status)status.textContent=error?.message||"Não foi possível atualizar os dados.";
   await render(root);
  }finally{button.disabled=false;button.textContent=original;}
 });
 $("#new-student",root)?.addEventListener("click",()=>openStudent().catch(err=>alert(err.message)));
}
