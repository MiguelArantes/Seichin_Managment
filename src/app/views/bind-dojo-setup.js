import * as db from "../../data/repository.js";
import {localDate} from "../utils.js";

const $=(selector,root=document)=>root.querySelector(selector);
function chooseInitialDataMode(includePrompt,emptyWarning){
 if(confirm(includePrompt))return true;
 return confirm(emptyWarning)?false:null;
}

export function bindDojoSetup(root,api){
 const {render,withButtonFeedback,loadGIS,signInGoogle,googleUser,setGoogleToken,findWorkbookInFolder,findOrCreateDojoWorkbook,initializeWorkbookData,runSync,listFolderPermissions,revokeFolderAccess,removeSpreadsheetDirectAccess,grantFolderAccess,alignSpreadsheetAccess,exportBackup,importBackup,listSpreadsheetBackups,deleteSpreadsheetBackup,promoteSpreadsheetBackup}=api;
$("#associate-dojo",root)?.addEventListener("click",async e=>{
  const button=e.currentTarget,status=$("#sync-status",root),link=$("#dojo-folder-link",root)?.value.trim();
  if(!link){status.textContent="Cola o link da pasta do dojo.";$("#dojo-folder-link",root)?.focus();return;}
  const includeLocalData=chooseInitialDataMode(
   "Queres copiar os dados atuais desta aplicação para a folha associada?\n\nOK — incluir os dados atuais.\nCancelar — manter os dados que já existem na folha.",
   "A aplicação passará a usar os dados que já existem na folha. Os dados locais atuais serão substituídos; se a folha estiver vazia, a aplicação ficará vazia. Queres continuar?"
  );
  if(includeLocalData===null)return;
  try{
   await withButtonFeedback(button,async()=>{
    status.textContent="A verificar a pasta e a procurar a folha de dados…";
    const selected=await findWorkbookInFolder(link);
    if(includeLocalData&&selected.accessRole==="reader")throw new Error("Tens acesso só de leitura. Não podes copiar os dados da aplicação para esta folha.");
    status.textContent="Pasta encontrada. A confirmar as permissões…";
    const user=await googleUser();
    if(includeLocalData){status.textContent="A preparar os dados atuais…";await initializeWorkbookData(selected.spreadsheetId,db);}
    await db.put("meta",{id:"google",...selected,ownerEmail:selected.ownerEmail||"",currentUserEmail:user.email,accessRole:selected.accessRole,invalidSpreadsheet:false,connectedAt:new Date().toISOString()});
    setGoogleToken("active");
    status.textContent=includeLocalData?"A sincronizar os dados atuais…":"A carregar os dados que já existem na folha…";
    await runSync({remoteAuthoritative:!includeLocalData,force:true});
   },{busy:"A associar dojo…",status});
  }catch(err){console.error("Falha ao associar dojo",err);status.textContent=err?.message||"Não foi possível associar esta pasta. Tenta novamente.";}
 });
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
    await runSync({remoteAuthoritative:!includeLocalData,force:true});
   },{busy:"A criar dojo…",status});
  }catch(err){status.textContent=err?.message||"Não foi possível criar o dojo.";}
 });
}
