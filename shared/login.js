function toolboxLogin({show,receive,clear}){
  const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAU62kOE6xhSrFqoXQPv6_WHxYilmoUxDk",
  authDomain: "idlemmo.firebaseapp.com",
  databaseURL: "idlemmo.firebaseio.com",
  projectId: "idlemmo",
  storageBucket: "idlemmo.appspot.com",
};
  const key="tb-firebase-v1";
  let unsubscribe,stopAuth,auth,sdk,controller,busy=false;
  const update=(state,code="",url="")=>show({state,code,url});
  async function settings(signal){
    // Public device client parameters supplied by the Pages build. No user tokens.
    const response=await fetch("./shared/device.json",{signal,credentials:"omit",cache:"no-store",redirect:"error"});
    if(!response.ok)throw Error("setup");
    const params=await response.json();
    if(!params.id||!params.secret)throw Error("setup");
    return params;
  }
  async function google({id,secret},signal){
    async function post(path,fields){
      const response=await fetch("https://oauth2.googleapis.com/"+path,{
        method:"POST",body:new URLSearchParams(fields),signal,credentials:"omit",
        cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"
      });
      return response.json();
    }
    signal.throwIfAborted();
    const device=await post("device/code",{client_id:id,scope:"email profile"});
    if(!device.device_code||!device.user_code||!device.expires_in)throw Error("google");
    const link=new URL(device.verification_url||device.verification_uri);
    if(!["https://www.google.com/device","https://google.com/device"].includes(link.href))throw Error("google");
    const end=Date.now()+device.expires_in*1000;
    let delay=Math.max(1,Number(device.interval)||5);
    signal.throwIfAborted();
    update("code",device.user_code,link.href);
    while(Date.now()<end){
      await new Promise(resolve=>{
        const finish=()=>{clearTimeout(timer);signal.removeEventListener("abort",finish);resolve()};
        const timer=setTimeout(finish,delay*1000);
        signal.addEventListener("abort",finish,{once:true});
      });
      signal.throwIfAborted();
      if(Date.now()>=end)break;
      const token=await post("token",{client_id:id,client_secret:secret,device_code:device.device_code,
        grant_type:"urn:ietf:params:oauth:grant-type:device_code"});
      if(token.id_token)return token.id_token;
      if(token.error==="authorization_pending")continue;
      if(token.error==="slow_down"){delay+=5;continue}
      throw Error(token.error==="access_denied"?"denied":"google");
    }
    throw Error("expired");
  }
  async function connect(token){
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
    if(token){
      const credential=identity.GoogleAuthProvider.credential(token,null);
      await identity.signInWithCredential(auth,credential);
    }
    if(auth.currentUser)localStorage.setItem(key,"1");
    if(!auth.currentUser){localStorage.removeItem(key);update("expired");return}
    const firestore=db.getFirestore(app);
    stopAuth=identity.onAuthStateChanged(auth,user=>{
      unsubscribe?.();
      clear();
      if(!user){stopAuth?.();stopAuth=null;localStorage.removeItem(key);update("idle");return}
      update("loading");
      // IdleOn stores roster order separately from the Firestore save.
      // CogO contains names, whereas equipment and levels are indexed by roster slot.
      let alive=true,stopNames,data,names,receivedAt,failed=false;
      const publish=()=>{
        if(!alive||!data||names===undefined)return;
        const save=names.length?{...data,playerNames:names}:data;
        receive(JSON.stringify(save),receivedAt,!save.playerNames?.length&&!save.charNames?.length);
        update(failed?"readError":"online");
      };
      const roster=value=>{
        if(!alive)return;
        names=Object.values(value||{}).map(name=>typeof name==="string"?name:"");
        publish();
      };
      // A blocked Realtime Database must not prevent the rest of the tools loading.
      const timeout=setTimeout(()=>roster(null),5000);
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js").then(rt=>{
        if(!alive)return;
        const database=rt.getDatabase(app,"https://"+FIREBASE_CONFIG.databaseURL);
        stopNames=rt.onValue(rt.ref(database,"_uid/"+user.uid),snapshot=>{
          clearTimeout(timeout);
          roster(snapshot.val());
        },()=>{clearTimeout(timeout);roster(null)});
      }).catch(()=>{clearTimeout(timeout);roster(null)});
      const stopSave=db.onSnapshot(db.doc(firestore,"_data",user.uid),{includeMetadataChanges:true},snap=>{
        if(!alive||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
        data=snap.exists()?snap.data():null;
        if(!data||typeof data!=="object"||!Object.keys(data).length){data=null;clear();update("empty");return}
        receivedAt=Date.now();
        publish();
      },()=>{if(alive){failed=true;update("readError")}});
      unsubscribe=()=>{alive=false;clearTimeout(timeout);stopNames?.();stopSave()};
    });
  }
  async function run(interactive=false){
    if(busy||stopAuth)return;
    busy=true;
    controller=new AbortController();
    const signal=controller.signal;
    let connecting=false;
    try{
      let token=null;
      if(interactive){
        update("request");
        token=await google(await settings(signal),signal);
        signal.throwIfAborted();
      }else if(!localStorage.getItem(key))return;
      connecting=true;
      await connect(token);
    }catch(error){
      if(signal.aborted)update("idle");
      else if(["google","setup","expired","denied"].includes(error.message))update(error.message);
      else update(connecting?"firebase":"network");
    }finally{busy=false;controller=null}
  }
  async function logout(){
    if(controller){controller.abort();return}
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
