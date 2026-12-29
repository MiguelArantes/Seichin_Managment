// Load the application dynamically so module-resolution and startup errors are visible
// instead of leaving the static "A iniciar aplicação…" screen forever.
const BUILD_VERSION="debug-20261229-1155";
const root=document.querySelector("#app");
const showStartupError=error=>{
 console.error("Seichin Dojo startup failed",error);
 const detail=error?.stack||error?.message||String(error||"Erro desconhecido");
 root.innerHTML='<main class="boot boot-error"><span class="brand">SEICHIN DOJO</span><small class="boot-version">Versão web: '+BUILD_VERSION+'</small><h1>Não foi possível iniciar a aplicação</h1><p>O carregamento encontrou um erro. Os dados guardados neste dispositivo não foram apagados.</p><details><summary>Detalhes técnicos</summary><pre></pre></details><button type="button" id="retry-start">Tentar novamente</button></main>';
 root.querySelector("pre").textContent=detail;
 root.querySelector("#retry-start").addEventListener("click",()=>location.reload());
};
try{
 const [{renderShell},{generateMissingDebts}]=await Promise.all([
  import("./shell.js?v=debug-20261229-1155"),
  import("../domain/dojo.js?v=debug-20261229-1155")
 ]);
 renderShell(root);
 generateMissingDebts().catch(error=>console.error("Debt catch-up failed",error));
}catch(error){showStartupError(error);}
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
 window.addEventListener("load",async()=>{
  try{
   const registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
   await registration.update();
  }catch(error){console.error("Service worker update failed",error);}
 });
}
