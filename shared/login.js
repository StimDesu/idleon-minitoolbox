// Browser sign-in uses the Firebase web config, never OAuth device credentials.
function toolboxLogin({show,receive,clear}){
  const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAU62kOE6xhSrFqoXQPv6_WHxYilmoUxDk",
  authDomain: "idlemmo.firebaseapp.com",
  databaseURL: "idlemmo.firebaseio.com",
  projectId: "idlemmo",
  storageBucket: "idlemmo.appspot.com",
};
  const key="tb-firebase-v1";
  let unsubscribe,stopAuth,auth,sdk,busy=false;
  const update=state=>show({state});
  async function connect(interactive){
    update("connecting");
    const [apps,identity,db]=await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js")
    ]);
    sdk=identity;
    const app=apps.initializeApp(FIREBASE_CONFIG,"idleon-minitoolbox");
    auth=identity.getAuth(app);
    await identity.setPersistence(auth,identity.indexedDBLocalPersistence);
    await auth.authStateReady();
    if(!auth.currentUser&&interactive){
      update("popup");
      await identity.signInWithPopup(auth,new identity.GoogleAuthProvider());
    }
    if(auth.currentUser)localStorage.setItem(key,"1");
    if(!auth.currentUser){localStorage.removeItem(key);update("expired");return}
    const firestore=db.getFirestore(app);
    stopAuth=identity.onAuthStateChanged(auth,user=>{
      unsubscribe?.();
      clear();
      if(!user){stopAuth?.();stopAuth=null;localStorage.removeItem(key);update("idle");return}
      update("loading");
      unsubscribe=db.onSnapshot(db.doc(firestore,"_data",user.uid),snap=>{
        if(!snap.exists()){clear();update("empty");return}
        const data=snap.data();
        if(!data||typeof data!=="object"||!Object.keys(data).length){update("empty");return}
        receive(JSON.stringify(data));
        update("online");
      },()=>update("readError"));
    });
  }
  async function run(interactive=false){
    if(busy||stopAuth)return;
    busy=true;
    try{
      if(interactive||localStorage.getItem(key))await connect(interactive);
    }catch(error){
      const reason={
        "auth/unauthorized-domain":"domain",
        "auth/popup-blocked":"blocked",
        "auth/popup-closed-by-user":"denied",
        "auth/cancelled-popup-request":"denied",
        "auth/network-request-failed":"network"
      };
      update(reason[error.code]||"firebase");
    }finally{busy=false}
  }
  async function logout(){
    try{
      if(!auth&&localStorage.getItem(key))throw Error("offline");
      if(auth)await sdk.signOut(auth);
      unsubscribe?.();stopAuth?.();unsubscribe=stopAuth=null;
      localStorage.removeItem(key);
      clear();
      update("idle");
    }catch{update("logoutError")}
  }
  return {run,logout};
}
