export function createSyncController({db,googleUser,getFileAccess,getFolderAccess,syncWorkbook,getToken,maybeCreateScheduledBackup,render,getRoot}){
 let activeRun=null;
 const $=(selector,root=document)=>root.querySelector(selector);
 async function executeSync({incremental=false,remoteAuthoritative=false,force=false}={}){
  if(!getToken()||!navigator.onLine){
   if(remoteAuthoritative||force)throw new Error("É necessária uma ligação à Google e à internet para concluir a configuração do dojo.");
   return;
  }
  const root=getRoot(),label=$("#sync-state",root||document);
  if(label)label.textContent="A guardar…";
  try{
   const meta=await db.get("meta","google");
   if(!meta?.spreadsheetId)throw new Error("Liga a conta e escolhe a folha partilhada do dojo na área Definições.");
   const user=await googleUser();
   const access=await getFileAccess(meta.spreadsheetId);
   if(access.folderId)meta.folderId=access.folderId;
   const folderAccess=meta.folderId?await getFolderAccess(meta.folderId):{canEdit:false,ownerEmail:""};
   const ownerEmail=access.ownerEmail||folderAccess.ownerEmail;
   meta.currentUserEmail=user.email;
   meta.accessRole=ownerEmail&&ownerEmail.toLowerCase()===user.email.toLowerCase()?"owner":access.canEdit||folderAccess.canEdit?"writer":"reader";
   if(ownerEmail)meta.ownerEmail=ownerEmail;
   await db.put("meta",meta);
   const result=await syncWorkbook(meta.spreadsheetId,db,{readOnly:meta.accessRole==="reader",incremental,remoteAuthoritative});
   const pending=(await db.pendingChanges()).length;
   let automaticBackup=null,backupError=null;
   if(pending===0&&meta.accessRole!=="reader"){try{automaticBackup=await maybeCreateScheduledBackup(meta);}catch(error){backupError=error;console.error("Falha ao criar backup no Google Drive",error);}}
   const hasPending=pending>0;
   const status=$("#sync-status",root||document);
   if(status)status.textContent=automaticBackup?"Sincronização concluída. "+(automaticBackup.created?"Backup guardado no Google Drive: ":"Já existe um backup deste mês no Google Drive: ")+automaticBackup.name+".":backupError?"Os dados foram sincronizados, mas não foi possível criar o backup no Google Drive: "+(backupError.message||"erro desconhecido"):meta.accessRole==="reader"&&hasPending?"Modo de consulta. Há alterações locais pendentes; pede ao proprietário acesso de escrita para as sincronizar.":"Os teus dados estão atualizados.";
   const link=$("#sheet-link",root||document);
   if(link){link.href=result.url;link.classList.remove("hidden");}
   const top=$("#sync-state",root||document);
   if(top)top.textContent="Tudo atualizado";
   const appRoot=getRoot();
   if(appRoot)await render(appRoot);
   return result;
  }catch(error){
   const status=$("#sync-status",root||document);
   if(status){console.error("Falha ao atualizar dados",error);status.textContent=/quota|rate limit|429/i.test(error?.message||"")?"Estamos a atualizar muitos dados ao mesmo tempo. Tenta novamente dentro de um minuto.":(error?.message||"Não foi possível atualizar os dados. Tenta novamente.");}
   const top=$("#sync-state",root||document);
   if(top)top.textContent="Por sincronizar";
   if(remoteAuthoritative||force)throw error;
   return null;
  }
 }
 return function runSync(options={}){
  const {incremental=false,remoteAuthoritative=false,force=false}=options;
  // Ordinary refreshes are coalesced. Explicit setup operations are serialized,
  // and reserve their place immediately so two setup clicks cannot overlap.
  if(activeRun){
   if(!remoteAuthoritative&&!force)return activeRun;
   const previous=activeRun;
   const queued=previous.catch(()=>null).then(()=>executeSync({incremental,remoteAuthoritative,force}));
   activeRun=queued;
   return queued.finally(()=>{if(activeRun===queued)activeRun=null;});
  }
  const operation=executeSync({incremental,remoteAuthoritative,force});
  activeRun=operation;
  return operation.finally(()=>{if(activeRun===operation)activeRun=null;});
 };
}
