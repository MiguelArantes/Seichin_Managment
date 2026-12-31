import * as db from "../../data/repository.js";

const $=(selector,root=document)=>root.querySelector(selector);
function chooseInitialDataMode(includePrompt,emptyWarning){
 if(confirm(includePrompt))return true;
 return confirm(emptyWarning)?false:null;
}

export function bindManagementHandlers(root,api){
 const {render,withButtonFeedback,loadGIS,signInGoogle,googleUser,setGoogleToken,findWorkbookInFolder,findOrCreateDojoWorkbook,initializeWorkbookData,runSync,listFolderPermissions,revokeFolderAccess,removeSpreadsheetDirectAccess,grantFolderAccess,alignSpreadsheetAccess,exportBackup,importBackup}=api;
 $("#google-login",root)?.addEventListener("click",async e=>{const button=e.currentTarget,status=$("#sync-status",root);try{await withButtonFeedback(button,async()=>{await loadGIS();await signInGoogle();setGoogleToken("active");const signedIn=await googleUser();const saved=await db.get("meta","google");if(saved){saved.currentUserEmail=signedIn.email;await db.put("meta",saved);}if(status)status.textContent=saved?.spreadsheetId?"Conta ligada. A preparar sincronização…":"Conta ligada. Agora associa a pasta do dojo.";},{busy:"A ligar à Google…",status});await render(root);}catch(err){console.error("Falha na ligação Google",err);}});
 const associationDialog=$("#associate-dojo-dialog",root);
 $("#associate-dojo",root)?.addEventListener("click",e=>{
  const link=$("#dojo-folder-link",root)?.value.trim(),status=$("#sync-status",root);
  if(!link){status.textContent="Cola o link da pasta do dojo.";$("#dojo-folder-link",root)?.focus();return;}
  associationDialog?.showModal();
 });
 $("#cancel-associate-dojo",root)?.addEventListener("click",()=>associationDialog?.close());
 root.querySelectorAll("[data-associate-mode]").forEach(choice=>choice.addEventListener("click",async()=>{
  const includeLocalData=choice.dataset.associateMode==="keep";
  associationDialog?.close();
  const button=$("#associate-dojo",root),status=$("#sync-status",root),link=$("#dojo-folder-link",root)?.value.trim();
  if(!link){status.textContent="Cola o link da pasta do dojo.";return;}
  try{
   await withButtonFeedback(button,async()=>{
    status.textContent="A verificar a pasta e a procurar a folha de dados…";
    const selected=await findWorkbookInFolder(link);
    if(includeLocalData&&selected.accessRole==="reader")throw new Error("Tens acesso só de leitura. Não podes enviar os dados desta aplicação para esta folha.");
    status.textContent="Pasta encontrada. A confirmar as permissões…";
    const user=await googleUser();
    if(includeLocalData){status.textContent="A preparar os dados desta aplicação…";await initializeWorkbookData(selected.spreadsheetId,db);}
    await db.put("meta",{id:"google",...selected,ownerEmail:selected.ownerEmail||"",currentUserEmail:user.email,accessRole:selected.accessRole,invalidSpreadsheet:false,connectedAt:new Date().toISOString()});
    setGoogleToken("active");
    status.textContent=includeLocalData?"A sincronizar os dados desta aplicação…":"A carregar os dados que já existem na folha…";
    await runSync({remoteAuthoritative:!includeLocalData});
   },{busy:"A associar dojo…",status});
  }catch(err){console.error("Falha ao associar dojo",err);status.textContent=err?.message||"Não foi possível associar esta pasta. Tenta novamente.";}
 }));
 $("#create-dojo-sheet",root)?.addEventListener("click",async e=>{
  const button=e.currentTarget,status=$("#sync-status",root),dojoName=$("#new-dojo-name",root)?.value.trim();
  if(!dojoName){status.textContent="Indica o nome da pasta do dojo.";return;}
  const includeLocalData=chooseInitialDataMode(
   "Queres criar a pasta e a folha já com os dados atuais desta aplicação?\n\nOK — incluir os dados atuais.\nCancelar — criar a folha vazia.",
   "A folha será criada vazia e os dados locais atuais desta aplicação serão substituídos. Se quiseres manter esses dados, escolhe OK na pergunta anterior. Queres continuar?"
  );
  if(includeLocalData===null)return;
  try{
   await withButtonFeedback(button,async()=>{
    status.textContent="A criar a pasta e a folha de dados…";
    const created=await findOrCreateDojoWorkbook(dojoName),user=await googleUser();
    if(includeLocalData){status.textContent="A preparar folhas e a carregar os dados…";await initializeWorkbookData(created.spreadsheetId,db);}
    await db.put("meta",{id:"google",...created,ownerEmail:user.email,currentUserEmail:user.email,accessRole:"owner",invalidSpreadsheet:false,connectedAt:new Date().toISOString()});
    status.textContent=includeLocalData?"Dados preparados. A sincronizar…":"A preparar a folha vazia…";
    await runSync({remoteAuthoritative:!includeLocalData});
   },{busy:"A criar dojo…",status});
  }catch(err){status.textContent=err?.message||"Não foi possível criar o dojo.";}
 });

 $("#user-access-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,button=f.querySelector('button[type="submit"]'),values=Object.fromEntries(new FormData(f)),email=values.email.trim();try{await withButtonFeedback(button,async()=>{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||!meta.ownerEmail||user.email.toLowerCase()!==meta.ownerEmail.toLowerCase())throw new Error("Só o proprietário da folha pode gerir os acessos.");if(user.email.toLowerCase()===email.toLowerCase())throw new Error("A tua conta já é proprietária.");const folderId=meta.folderId||meta.spreadsheetId;if(values.role==="remove"){const permissions=await listFolderPermissions(folderId),target=permissions.find(p=>p.type==="user"&&String(p.emailAddress||"").toLowerCase()===email.toLowerCase());if(target)await revokeFolderAccess(folderId,target.id);await removeSpreadsheetDirectAccess(meta.spreadsheetId,email);return;}await grantFolderAccess(folderId,email,values.role);await alignSpreadsheetAccess(meta.spreadsheetId,email,values.role);},{busy:values.role==="remove"?"A remover acesso…":"A actualizar acesso…"});alert(values.role==="remove"?"Acesso removido.": "Acesso actualizado. Se já existia, foi alterado sem criar uma entrada duplicada.");await render(root);}catch(err){alert("Não foi possível actualizar o acesso: "+err.message);}});
 root.querySelectorAll("[data-revoke-user]").forEach(b=>b.onclick=async()=>{if(!confirm("Remover o acesso deste utilizador à folha partilhada do dojo?"))return;try{await withButtonFeedback(b,async()=>{const meta=await db.get("meta","google"),user=await googleUser();if(!meta?.spreadsheetId||user.email.toLowerCase()!==String(meta.ownerEmail||"").toLowerCase())throw new Error("Só o proprietário pode remover acessos.");const currentPermissions=await listFolderPermissions(meta.folderId||meta.spreadsheetId);const target=currentPermissions.find(p=>p.id===b.dataset.revokeUser);if(!target?.emailAddress)throw new Error("Não foi possível identificar o utilizador.");await revokeFolderAccess(meta.folderId||meta.spreadsheetId,b.dataset.revokeUser);await removeSpreadsheetDirectAccess(meta.spreadsheetId,target.emailAddress);},{busy:"A remover…"});await render(root);}catch(err){alert("Não foi possível remover o acesso: "+err.message);}});
 $("#backup-settings-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const day=Number(new FormData(e.currentTarget).get("day"));if(!Number.isInteger(day)||day<1||day>28){alert("Escolhe um dia entre 1 e 28.");return;}await db.put("meta",{id:"backup-settings",day,updatedAt:new Date().toISOString()});alert("Dia do backup guardado.");render(root);});
 $("#load-demo-data",root)?.addEventListener("click",async()=>{if(!confirm("Carregar dados fictícios nesta base de dados de TESTE? Os dados operacionais actuais deste ambiente de teste serão substituídos. Confirma que não está ligada uma folha de produção."))return;try{const response=await fetch("./tests/fixtures/seichin-dojo-demo.json");if(!response.ok)throw new Error("Não foi possível carregar o ficheiro de demonstração.");const result=await db.importAll(await response.json());alert("Dataset carregado: "+result.records+" registos. Confirma que a folha associada, se existir, também é exclusiva de testes.");render(root);}catch(error){alert("Não foi possível carregar os dados: "+error.message);}});
 $("#backup-export",root)?.addEventListener("click",exportBackup);
 $("#backup-import",root)?.addEventListener("change",importBackup);
}
