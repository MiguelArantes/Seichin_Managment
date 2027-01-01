// Inicia a aplicação e apresenta o mesmo commit da main em todos os ecrãs.
let BUILD_VERSION="A consultar…";
const root=document.querySelector("#app");
const updateVersion=async()=>{
 try{
  const response=await fetch("https://api.github.com/repos/MiguelArantes/Seichin_Managment/commits/main",{headers:{Accept:"application/vnd.github+json"}});
  if(!response.ok)throw new Error("GitHub indisponível");
  const commit=await response.json();
  if(!commit?.sha)throw new Error("Commit não disponível");
  BUILD_VERSION=commit.sha.slice(0,7);
 }catch(error){console.warn("Não foi possível consultar a versão da main.",error);BUILD_VERSION="Indisponível";}
 const label=root.querySelector("[data-app-version]");
 if(label)label.textContent="Versão da aplicação: "+BUILD_VERSION;
};
const versionReady=updateVersion();
const showStartupError=error=>{
 console.error("Seichin Dojo startup failed",error);
 const errorType=error?.name||"Erro desconhecido";
 const detail=error?.stack||error?.message||String(error||"Sem informação adicional.");
 const safe=value=>String(value).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 root.innerHTML='<main class="boot boot-error"><span class="brand">SEICHIN DOJO</span><small class="boot-version">Versão da aplicação: '+safe(BUILD_VERSION)+'</small><h1>Não foi possível iniciar a aplicação</h1><p>Por favor, comunique este problema ao administrador da aplicação. Os dados guardados neste dispositivo não foram apagados.</p><section class="startup-error-info"><strong>Tipo de erro</strong><p>'+safe(errorType)+'</p><strong>Detalhes do erro</strong><pre>'+safe(detail)+'</pre></section></main>';
 console.error(errorType,detail);
};
try{
 await versionReady;
 const {renderShell}=await import("./shell.js?v=main-version-sync1");
 renderShell(root);
}catch(error){await versionReady;showStartupError(error);}
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
 window.addEventListener("load",async()=>{
  try{const registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});await registration.update();}
  catch(error){console.error("Service worker update failed",error);}
 });
}
