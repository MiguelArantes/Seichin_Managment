export async function restoreGoogleSession({googleConfigured,loadGIS,signInGoogle,googleUser,db,setToken,onError=()=>{}}){
 if(!googleConfigured()||!navigator.onLine)return;
 try{
  await loadGIS();
  await signInGoogle("");
  setToken("active");
  const user=await googleUser();
  const meta=await db.get("meta","google");
  if(meta){meta.currentUserEmail=user.email;await db.put("meta",meta);}
 }catch(error){onError(error);return false;}
 return true;
}
