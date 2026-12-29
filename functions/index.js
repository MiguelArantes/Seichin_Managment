const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue}=require("firebase-admin/firestore");
const {getAuth}=require("firebase-admin/auth");
initializeApp();
const db=getFirestore();
const region="europe-west1";
async function callerRole(dojoId,uid){
 const snap=await db.doc(`dojos/${dojoId}/members/${uid}`).get();
 return snap.exists?snap.data().role:null;
}
exports.setDojoMember=onCall({region},async request=>{
 if(!request.auth)throw new HttpsError("unauthenticated","Inicia sessão.");
 const {dojoId,email,role="editor"}=request.data||{};
 if(typeof dojoId!=="string"||!dojoId||dojoId.includes("/")||typeof email!=="string"||!email.trim())throw new HttpsError("invalid-argument","Dojo e email são obrigatórios.");
 if(!["reader","editor","admin"].includes(role))throw new HttpsError("invalid-argument","Permissão inválida.");
 const actorRole=await callerRole(dojoId,request.auth.uid);
 if(!["owner","admin"].includes(actorRole)||(role==="admin"&&actorRole!=="owner"))throw new HttpsError("permission-denied","Não tens permissão para atribuir este acesso.");
 let target;try{target=await getAuth().getUserByEmail(email.trim());}catch{throw new HttpsError("not-found","A pessoa precisa de iniciar sessão na aplicação pelo menos uma vez com esta conta Google.");}
 if(target.uid===request.auth.uid)throw new HttpsError("failed-precondition","Já és membro deste dojo.");
 const dojo=await db.doc(`dojos/${dojoId}`).get();if(!dojo.exists())throw new HttpsError("not-found","Dojo não encontrado.");
 const batch=db.batch();
 batch.set(db.doc(`dojos/${dojoId}/members/${target.uid}`),{uid:target.uid,email:target.email||email.trim(),role,createdAt:FieldValue.serverTimestamp(),addedBy:request.auth.uid});
 batch.set(db.doc(`users/${target.uid}/memberships/${dojoId}`),{dojoId,dojoName:dojo.data().name,role,createdAt:FieldValue.serverTimestamp()});
 await batch.commit();
 return {ok:true,email:target.email||email.trim(),role};
});
exports.removeDojoMember=onCall({region},async request=>{
 if(!request.auth)throw new HttpsError("unauthenticated","Inicia sessão.");
 const {dojoId,uid}=request.data||{};
 if(typeof dojoId!=="string"||!dojoId||typeof uid!=="string"||!uid)throw new HttpsError("invalid-argument","Dojo e utilizador são obrigatórios.");
 const actorRole=await callerRole(dojoId,request.auth.uid);
 if(!["owner","admin"].includes(actorRole))throw new HttpsError("permission-denied","Não tens permissão para remover membros.");
 if(uid===request.auth.uid)throw new HttpsError("failed-precondition","Não podes remover a tua própria conta.");
 const target=await db.doc(`dojos/${dojoId}/members/${uid}`).get();
 if(!target.exists)throw new HttpsError("not-found","Membro não encontrado.");
 if(target.data().role==="owner")throw new HttpsError("permission-denied","O proprietário não pode ser removido.");
 if(actorRole!=="owner"&&target.data().role==="admin")throw new HttpsError("permission-denied","Só o proprietário pode remover administradores.");
 const batch=db.batch();batch.delete(db.doc(`dojos/${dojoId}/members/${uid}`));batch.delete(db.doc(`users/${uid}/memberships/${dojoId}`));await batch.commit();
 return {ok:true};
});
