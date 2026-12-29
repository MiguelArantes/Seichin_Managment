// Tenant-aware Firestore access. All dojo data is scoped below /dojos/{dojoId}.
import {collection,doc,getDoc,getDocs,setDoc,deleteDoc,query,where,serverTimestamp,writeBatch} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {db,auth,functions} from "./client.js";
import {httpsCallable} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";

const DATA_COLLECTIONS=["students","attendance","events","registrations","debts","payments","schedules","graduations","settings"];
const requireUser=()=>{if(!auth.currentUser)throw new Error("Inicia sessão para continuar.");return auth.currentUser;};
const dojoRef=dojoId=>{if(!dojoId||typeof dojoId!=="string"||dojoId.includes("/"))throw new Error("Dojo inválido.");return doc(db,"dojos",dojoId);};
const memberRef=(dojoId,uid)=>doc(db,"dojos",dojoId,"members",uid);

export async function listMyDojos(){
 const user=requireUser();
 const memberships=await getDocs(query(collection(db,"users",user.uid,"memberships")));
 const results=[];
 for(const membership of memberships.docs){
  const dojo=await getDoc(dojoRef(membership.id));
  if(dojo.exists())results.push({id:dojo.id,...dojo.data(),role:membership.data().role});
 }
 return results;
}
export async function createDojo({name,location=""}){
 const user=requireUser();
 if(!name?.trim())throw new Error("Indica o nome do dojo.");
 const ref=doc(collection(db,"dojos"));
 const batch=writeBatch(db);
 batch.set(ref,{name:name.trim(),location:location.trim(),ownerUid:user.uid,createdAt:serverTimestamp(),schemaVersion:1});
 batch.set(memberRef(ref.id,user.uid),{uid:user.uid,email:user.email||"",role:"owner",createdAt:serverTimestamp()});
 batch.set(doc(db,"users",user.uid,"memberships",ref.id),{dojoId:ref.id,dojoName:name.trim(),role:"owner",createdAt:serverTimestamp()});
 await batch.commit();
 return {id:ref.id,name:name.trim(),role:"owner"};
}
export async function getMyRole(dojoId){
 const user=requireUser(),snap=await getDoc(memberRef(dojoId,user.uid));
 return snap.exists()?snap.data().role:null;
}
export async function listRecords(dojoId,table){
 if(!DATA_COLLECTIONS.includes(table))throw new Error("Coleção não permitida.");
 if(!await getMyRole(dojoId))throw new Error("Não tens acesso a este dojo.");
 const rows=await getDocs(collection(db,"dojos",dojoId,table));
 return rows.docs.map(s=>({id:s.id,...s.data()}));
}
export async function saveRecord(dojoId,table,record){
 const user=requireUser();
 if(!DATA_COLLECTIONS.includes(table))throw new Error("Coleção não permitida.");
 const role=await getMyRole(dojoId);
 if(!["owner","admin","editor"].includes(role))throw new Error("Não tens permissão para editar este dojo.");
 if(!record?.id)throw new Error("O registo precisa de um identificador.");
 const {id,...data}=record;
 await setDoc(doc(db,"dojos",dojoId,table,id),{...data,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true});
 return {id,...data};
}
export async function deleteRecord(dojoId,table,id){
 if(!DATA_COLLECTIONS.includes(table))throw new Error("Coleção não permitida.");
 const role=await getMyRole(dojoId);
 if(!["owner","admin","editor"].includes(role))throw new Error("Não tens permissão para editar este dojo.");
 await deleteDoc(doc(db,"dojos",dojoId,table,id));
}
export async function listMembers(dojoId){
 const currentRole=await getMyRole(dojoId);if(!["owner","admin"].includes(currentRole))throw new Error("Não tens permissão para gerir membros.");
 const snap=await getDocs(collection(db,"dojos",dojoId,"members"));return snap.docs.map(d=>({uid:d.id,...d.data()}));
}
export async function inviteMember(dojoId,email,role="editor"){
 const call=httpsCallable(functions,"setDojoMember");return (await call({dojoId,email,role})).data;
}
export async function removeMember(dojoId,uid){
 const call=httpsCallable(functions,"removeDojoMember");return (await call({dojoId,uid})).data;
}
/* export async function inviteMember_DISABLED(dojoId,email,role="editor"){
 // Membership must be provisioned by a trusted server/Cloud Function after identity verification.
 // Deliberately do not create arbitrary memberships from the public client.
 throw new Error("Os convites serão ativados através de uma Cloud Function segura; não é seguro conceder acesso apenas com um email.");
}
*/
