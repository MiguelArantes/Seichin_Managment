import {signInGoogle,token} from "./oauth.js";
export async function api(url,options={},retry=true){
 if(!token())throw new Error("É necessário ligar a conta Google para sincronizar.");
 const response=await fetch(url,{...options,headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json",...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(response.status===401&&retry){await signInGoogle("");return api(url,options,false);}
 if(!response.ok)throw new Error(data.error?.message||"Não foi possível comunicar com o Google.");
 return data;
}
