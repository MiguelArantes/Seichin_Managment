import * as db from "../../data/repository.js";
import {localDate} from "../utils.js";

const $=(selector,root=document)=>root.querySelector(selector);
export function bindManagementBackups(root,api){
 const {render,withButtonFeedback,loadGIS,signInGoogle,googleUser,setGoogleToken,findWorkbookInFolder,findOrCreateDojoWorkbook,initializeWorkbookData,runSync,listFolderPermissions,revokeFolderAccess,removeSpreadsheetDirectAccess,grantFolderAccess,alignSpreadsheetAccess,exportBackup,importBackup,listSpreadsheetBackups,deleteSpreadsheetBackup,promoteSpreadsheetBackup}=api;
$("#backup-settings-form",root)?.addEventListener("submit",async e=>{e.preventDefault();const day=Number(new FormData(e.currentTarget).get("day"));if(!Number.isInteger(day)||day<1||day>28){alert("Escolhe um dia entre 1 e 28.");return;}await db.put("meta",{id:"backup-settings",day,updatedAt:new Date().toISOString()});alert("Dia do backup guardado.");render(root);});
 $("#load-demo-data",root)?.addEventListener("click",async()=>{if(!confirm("Carregar dados fictícios nesta base de dados de TESTE? Os dados operacionais actuais deste ambiente de teste serão substituídos. Confirma que não está ligada uma folha de produção."))return;try{const response=await fetch("./tests/fixtures/seichin-dojo-demo.json");if(!response.ok)throw new Error("Não foi possível carregar o ficheiro de demonstração.");const result=await db.importAll(await response.json());alert("Dataset carregado: "+result.records+" registos. Confirma que a folha associada, se existir, também é exclusiva de testes.");render(root);}catch(error){alert("Não foi possível carregar os dados: "+error.message);}});

 root.querySelectorAll("[data-delete-backup]").forEach(button=>button.addEventListener("click",async()=>{
  if(!confirm("Apagar esta cópia de segurança do Google Drive? Esta ação não pode ser desfeita."))return;
  try{await withButtonFeedback(button,async()=>{
   const meta=await db.get("meta","google"),user=await googleUser();
   if(!meta?.spreadsheetId||meta.accessRole!=="owner"||user.email.toLowerCase()!==String(meta.ownerEmail||"").toLowerCase())throw new Error("Só o proprietário do dojo pode apagar cópias de segurança.");
   await deleteSpreadsheetBackup(button.dataset.deleteBackup,meta.folderId);
  },{busy:"A apagar…"});await render(root);}catch(error){alert("Não foi possível apagar a cópia: "+error.message);}
 }));
 root.querySelectorAll("[data-use-backup]").forEach(button=>button.addEventListener("click",async()=>{
  if(!confirm("Queres mesmo usar esta cópia como folha principal? A folha atual será mantida com o nome OLD e a cópia passará a chamar-se Seichin Dojo - Dados. A aplicação passará a usar a cópia escolhida."))return;
  try{await withButtonFeedback(button,async()=>{
   const meta=await db.get("meta","google"),user=await googleUser();
   if(!meta?.spreadsheetId||meta.accessRole!=="owner"||user.email.toLowerCase()!==String(meta.ownerEmail||"").toLowerCase())throw new Error("Só o proprietário do dojo pode mudar a folha principal.");
   const now=localDate(),stamp=now.year+"-"+String(now.month).padStart(2,"0")+"-"+String(now.day).padStart(2,"0");
   const promoted=await promoteSpreadsheetBackup(button.dataset.useBackup,meta.spreadsheetId,meta.folderId,stamp);
   meta.spreadsheetId=promoted.spreadsheetId;meta.url=promoted.url;meta.name="Seichin Dojo - Dados";meta.invalidSpreadsheet=false;meta.connectedAt=new Date().toISOString();
   await db.put("meta",meta);
   await runSync({remoteAuthoritative:true});
   alert("Cópia restaurada. A folha anterior foi preservada como "+promoted.oldName+".");
  },{busy:"A substituir a folha principal…"});await render(root);}catch(error){alert("Não foi possível usar esta cópia: "+error.message);}
 }));

 $("#backup-export",root)?.addEventListener("click",exportBackup);
 $("#backup-import",root)?.addEventListener("change",importBackup);
}
