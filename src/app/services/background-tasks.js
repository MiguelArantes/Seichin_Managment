let stopBackgroundTasks=null;

export function startBackgroundTasks({runSync,generateMissingDebts,today}){
 if(stopBackgroundTasks)return stopBackgroundTasks;
 let lastDebtGenerationDay="",debtGenerationRun=null;
 async function checkDebtGeneration(){
  const day=today();
  if(day===lastDebtGenerationDay||debtGenerationRun)return debtGenerationRun;
  debtGenerationRun=(async()=>{
   try{
    await generateMissingDebts(new Date());
    lastDebtGenerationDay=day;
   }catch(error){console.error("Não foi possível gerar as dívidas automaticamente.",error);}
   finally{debtGenerationRun=null;}
  })();
  return debtGenerationRun;
 }
 checkDebtGeneration();
 const interval=window.setInterval(()=>{
  if(document.visibilityState==="visible")runSync({incremental:true}).catch(error=>console.error("Não foi possível sincronizar os dados em segundo plano.",error));
  checkDebtGeneration();
 },45000);
 stopBackgroundTasks=()=>{
  window.clearInterval(interval);
  stopBackgroundTasks=null;
 };
 return stopBackgroundTasks;
}
