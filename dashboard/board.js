// Pure presentation model. Only explicit preferences and manual completions are stored.
const Board = (() => {
  const periods=["daily","weekly","other"];
  function read(value){
    const prefs={hidden:[],pinned:[],tasks:[],marks:{},hideDone:true,compact:false,weeklyFirst:false};
    if(!value || typeof value!=="object")return prefs;
    for(const key of ["hideDone","compact","weeklyFirst"])if(typeof value[key]==="boolean")prefs[key]=value[key];
    for(const key of ["hidden","pinned"]){
      if(Array.isArray(value[key]))prefs[key]=value[key].filter(id=>typeof id==="string" && /^[\w-]{1,60}$/.test(id));
    }
    if(Array.isArray(value.tasks))for(const task of value.tasks){
      if(!/^local-\d+$/.test(task?.id) || !["daily","weekly"].includes(task.period) || typeof task.title!=="string")continue;
      prefs.tasks.push({id:task.id,title:task.title.slice(0,100),period:task.period});
    }
    for(const [id,time] of Object.entries(value.marks||{}))if(Number.isFinite(time) && /^[a-z][\w-]*$/.test(id))prefs.marks[id]=time;
    return prefs;
  }
  function model(rules,resets,prefs,now,editing){
    const all=[...rules,...prefs.tasks.map(task=>({...task,custom:true,done:false}))].map(row=>{
      const period=row.period==="other"?"daily":row.period;
      const until=row.resetAt || resets[period];
      const manual=prefs.marks[row.id]>now && row.done!==true;
      return {...row,until,manual,completed:manual || row.done===true,
        hidden:prefs.hidden.includes(row.id),pinned:prefs.pinned.includes(row.id)};
    });
    const active=all.filter(r=>!r.hidden);
    const groups={};
    for(const period of periods){
      const inGroup=active.filter(r=>r.period===period);
      const shown=all.filter(r=>r.period===period && (editing || !r.hidden && !(r.completed && prefs.hideDone)));
      const rank=r=>r.hidden?4:r.completed?3:r.pinned?0:r.stale?2:1;
      groups[period]={rows:shown.sort((a,b)=>rank(a)-rank(b)),total:inGroup.length,done:inGroup.filter(r=>r.completed).length};
    }
    return {groups,all,active,done:active.filter(r=>r.completed).length};
  }
  function countdown(when,now,lang){
    if(!when)return "—";
    const seconds=Math.max(0,Math.ceil((when-now)/1000)),days=Math.floor(seconds/86400);
    const pad=n=>String(Math.floor(n)).padStart(2,"0");
    return (days?days+(lang==="ru"?" д ":"d "):"")+pad(seconds/3600%24)+":"+pad(seconds/60%60)+":"+pad(seconds%60);
  }
  return {read,model,countdown};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=Board;
