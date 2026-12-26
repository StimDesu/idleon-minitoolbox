// The supplied HTML is data only. Never run its scripts or upload the file.
function toolboxLogin({show,receive,clear}){
  const key="tb-firebase-v1";
  let state="idle",controller,unsubscribe,stopAuth,auth,sdk,busy=false;
  function update(next,code="",url=""){
    state=next;
    show({state,code,url});
  }
  function parse(text){
    const read=name=>{
      const match=text.match(new RegExp("\\b"+name+"\\s*[:=]\\s*[\"']([^\"'\\r\\n]+)[\"']"));
      if(!match)throw Error("file");
      return match[1];
    };
    const config={};
    for(const k of ["apiKey","authDomain","databaseURL","projectId","storageBucket"])config[k]=read(k);
    if(config.projectId!=="idlemmo"||config.authDomain!=="idlemmo.firebaseapp.com"||
       config.databaseURL!=="idlemmo.firebaseio.com"||config.storageBucket!=="idlemmo.appspot.com")throw Error("file");
    return {config,id:read("CLIENT_ID"),secret:read("CLIENT_SECRET")};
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
  async function connect(config,token){
    update("connecting");
    const [apps,identity,db]=await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js")
    ]);
    sdk=identity;
    const app=apps.initializeApp(config,"idleon-minitoolbox");
    auth=identity.getAuth(app);
    await identity.setPersistence(auth,identity.indexedDBLocalPersistence);
    await auth.authStateReady();
    if(token){
      localStorage.setItem(key,JSON.stringify(config));
      await identity.signInWithCredential(auth,identity.GoogleAuthProvider.credential(token,null));
    }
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
  async function run(file){
    if(busy||stopAuth)return;
    busy=true;
    controller=new AbortController();
    const signal=controller.signal;
    try{
      if(file){
        update("request");
        if(file.size>1024*1024)throw Error("file");
        const params=parse(await file.text());
        const token=await google(params,signal);
        signal.throwIfAborted();
        await connect(params.config,token);
      }else{
        const saved=localStorage.getItem(key);
        if(saved)await connect(JSON.parse(saved));
      }
    }catch(error){
      if(file&&auth&&!auth.currentUser&&state==="connecting"){try{localStorage.removeItem(key)}catch{}}
      if(signal.aborted)update("idle");
      else if(["file","google","expired","denied"].includes(error.message))update(error.message);
      else update(state==="connecting"?"firebase":"network");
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
