import * as db from "../../data/repository.js";
import {localDate} from "../utils.js";
import {resolveSyncConflict} from "../../integrations/google/sync.js";

const $=(selector,root=document)=>root.querySelector(selector);
export function bindManagementSync(root,api){
 const {render,withButtonFeedback,loadGIS,signInGoogle,googleUser,setGoogleToken,findWorkbookInFolder,findOrCreateDojoWorkbook,initializeWorkbookData,runSync,listFolderPermissions,revokeFolderAccess,removeSpreadsheetDirectAccess,grantFolderAccess,alignSpreadsheetAccess,exportBackup,importBackup,listSpreadsheetBackups,deleteSpreadsheetBackup,promoteSpreadsheetBackup}=api;

 root.querySelectorAll("[data-resolve-sync-conflict]").forEach(button=>{
  button.addEventListener("click",async()=>{
   const choice=button.dataset.resolveSyncConflict;
   const conflictId=button.dataset.conflictId;
   const label=choice==="local"?"versão deste dispositivo":"versão partilhada";
   if(!confirm("Queres manter a "+label+"? Esta escolha substitui a outra versão neste dispositivo."))return;
   try{
    await withButtonFeedback(button,async()=>{
     await resolveSyncConflict(db,conflictId,choice);
     if(choice==="local")await runSync();
    },{busy:"A resolver conflito…"});
    await render(root);
   }catch(error){
    alert("Não foi possível resolver o conflito: "+(error?.message||"erro desconhecido"));
   }
  });
 });
\n $("#sync-now",root)?.addEventListener("click",async event=>{
  const button=event.currentTarget,status=$("#sync-status",root);
  if(!navigator.onLine){if(status)status.textContent="Sem ligação à internet. Liga-te para sincronizar os dados.";return;}
  try{
   await withButtonFeedback(button,async()=>{
    if(status)status.textContent="A sincronizar com a folha Google Sheets…";
    await runSync();
    const refreshedStatus=$("#sync-status",root);
    if(refreshedStatus)refreshedStatus.textContent="Sincronização concluída.";
   },{busy:"A sincronizar…",status});
  }catch(error){
   if(status)status.textContent=error?.message||"Não foi possível sincronizar os dados.";
  }
 });
 $("#google-login",root)?.addEventListener("click",async e=>{const button=e.currentTarget,status=$("#sync-status",root);try{await withButtonFeedback(button,async()=>{await loadGIS();await signInGoogle();setGoogleToken("active");const signedIn=await googleUser();const saved=await db.get("meta","google");if(saved){saved.currentUserEmail=signedIn.email;await db.put("meta",saved);}if(status)status.textContent=saved?.spreadsheetId?"Conta ligada. A preparar sincronização…":"Conta ligada. Agora associa a pasta do dojo.";},{busy:"A ligar à Google…",status});await render(root);}catch(err){console.error("Falha na ligação Google",err);}});
}
