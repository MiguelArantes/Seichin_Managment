// Inicia a aplicação através do módulo principal.
const BUILD_VERSION="20261231-error-report4";
const root=document.querySelector("#app");
const showStartupError=error=>{
 console.error("Seichin Dojo startup failed",error);
 const errorType=error?.name||"Erro desconhecido";
 const detail=error?.stack||error?.message||String(error||"Sem informação adicional.");
 const safeType=String(errorType).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const safeDetail=String(detail).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 root.innerHTML='<main class="boot boot-error"><span class="brand">SEICHIN DOJO</span><small class="boot-version">Versão web: '+BUILD_VERSION+'</small><h1>Não foi possível iniciar a aplicação</h1><p>Por favor, comunique este problema ao administrador da aplicação. Os dados guardados neste dispositivo não foram apagados.</p><section class="startup-error-info"><strong>Tipo de erro</strong><p>'+safeType+'</p><strong>Detalhes do erro</strong><pre>'+safeDetail+'</pre></section></main>';
 console.error(errorType,detail);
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
