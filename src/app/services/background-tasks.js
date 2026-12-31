export function startBackgroundTasks({runSync,generateMissingDebts,today}){
 let lastDebtGenerationDay="";
 async function checkDebtGeneration(){
  const day=today();
  if(day===lastDebtGenerationDay)return;
  lastDebtGenerationDay=day;
  try{await generateMissingDebts(new Date());}
  catch(error){console.error("Não foi possível gerar as dívidas automaticamente.",error);}
 }
 checkDebtGeneration();
 const interval=window.setInterval(()=>{
  if(document.visibilityState==="visible")runSync({incremental:true});
  checkDebtGeneration();
 },45000);
 return ()=>window.clearInterval(interval);
}
