// Inicia a aplicação através do módulo principal.
const BUILD_VERSION="20261231-startup-diagnostic2";
const root=document.querySelector("#app");
const showStartupError=error=>{
 console.error("Seichin Dojo startup failed",error);
 const detail=error?.stack||error?.message||String(error||"Erro desconhecido");
 const safeDetail=String(detail).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));\n root.innerHTML='<main class="boot boot-error"><span class="brand">SEICHIN DOJO</span><small class="boot-version">Versão web: '+BUILD_VERSION+'</small><h1>Não foi possível iniciar a aplicação</h1><p>O carregamento encontrou um erro. Os dados guardados neste dispositivo não foram apagados.</p><details><summary>Detalhes do erro</summary><pre>'+safeDetail+'</pre></details><button type="button" id="retry-start">Tentar novamente</button></main>';
 console.error(detail);
 root.querySelector("#retry-start").addEventListener("click",()=>location.reload());
};
try{
 const {renderShell}=await import("./shell.js?v="+BUILD_VERSION);
 renderShell(root);
}catch(error){showStartupError(error);}
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
 window.addEventListener("load",async()=>{
  try{
   const registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
   await registration.update();
  }catch(error){console.error("Service worker update failed",error);}
 });
}
