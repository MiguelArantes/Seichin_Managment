// Firebase client for the Seichin Dojo multi-tenant application.
// Firebase web config is public by design. Security is enforced by Firestore Rules,
// Firebase Authentication and per-dojo membership documents — never by hiding this config.
import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {getFunctions} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";

export const firebaseConfig={
 apiKey:"AIzaSyALdI7vDWVnNBtG9Lxi-6WRaxWM3ZdNByU",
 authDomain:"seichin-dojo-3a1ae.firebaseapp.com",
 projectId:"seichin-dojo-3a1ae",
 storageBucket:"seichin-dojo-3a1ae.firebasestorage.app",
 messagingSenderId:"879211637745",
 appId:"1:879211637745:web:e99cff97fd40412dca7250"
};
export const app=getApps().length?getApps()[0]:initializeApp(firebaseConfig);
export const auth=getAuth(app);
export const functions=getFunctions(app,"europe-west1");
export const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const provider=new GoogleAuthProvider();
provider.setCustomParameters({prompt:"select_account"});
export const signIn=()=>signInWithPopup(auth,provider);
export const signOutUser=()=>signOut(auth);
export const watchAuth=callback=>onAuthStateChanged(auth,callback);
