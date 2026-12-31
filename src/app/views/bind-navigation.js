const $=(selector,root=document)=>root.querySelector(selector);
export function bindNavigation(root,{render,getCurrent,setCurrent,openStudent}){
root.querySelectorAll("[data-nav]").forEach(b=>b.onclick=async event=>{event.preventDefault();const scrollY=window.scrollY;setCurrent(b.dataset.nav);await render(root);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));window.scrollTo({top:scrollY,left:0,behavior:"instant"});});
 root.querySelectorAll("[data-go]").forEach(b=>b.onclick=async()=>{const scrollY=window.scrollY;setCurrent(b.dataset.go);await render(root);window.scrollTo(0,scrollY);});
 $("#refresh",root)?.addEventListener("click",()=>render(root));
 $("#new-student",root)?.addEventListener("click",()=>openStudent().catch(err=>alert(err.message)));
}
