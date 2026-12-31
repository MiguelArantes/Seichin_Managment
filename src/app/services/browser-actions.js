export function createBrowserActions({db,today,render,getRoot}){
 async function loadGIS(){
  if(window.google?.accounts?.oauth2)return;
  await new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   script.src="https://accounts.google.com/gsi/client";
   script.onload=resolve;
   script.onerror=()=>reject(new Error("Não foi possível carregar o login Google. Verifica a ligação à internet."));
   document.head.append(script);
  });
 }
 async function exportBackup(){
  const data=await db.exportAll();
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),anchor=document.createElement("a");
  anchor.href=url;anchor.download="seichin-dojo-backup-"+today()+".json";anchor.click();
  URL.revokeObjectURL(url);
 }
 async function importBackup(event){
  const file=event.target.files?.[0];
  if(!file)return;
  if(!confirm("Atenção: restaurar esta cópia substitui os dados operacionais locais actuais. As definições de ligação Google deste dispositivo serão preservadas. Foi exportada uma cópia de segurança automática antes da substituição. Continuar?")){
   event.target.value="";return;
  }
  try{
   await db.createAutomaticBackup("pre-import-"+Date.now());
   const result=await db.importAll(JSON.parse(await file.text()));
   alert("Cópia restaurada: "+result.records+" registos em "+result.tables+" tabelas. Os registos foram preparados para sincronização.");
   const root=getRoot();if(root)await render(root);
  }catch(error){alert("Erro ao importar: "+error.message);}
  event.target.value="";
 }
 return {loadGIS,exportBackup,importBackup};
}
