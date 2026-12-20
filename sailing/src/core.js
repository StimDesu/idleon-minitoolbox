const Sailing=(()=>{
  function decode(v){
    if(typeof v==="string"){try{return JSON.parse(v)}catch{return v}}
    return v;
  }
  function list(v){
    v=decode(v);
    if(Array.isArray(v))return v;
    if(!v||typeof v!=="object")return [];
    const n=Object.keys(v).reduce((max,k)=>/^\d+$/.test(k)?Math.max(max,+k+1):max,0);
    return Array.from({length:Math.min(4096,n)},(_,i)=>v[i]);
  }
  const num=x=>Number.isFinite(+x)?+x:0;
  function read(input,data){
    const raw=decode(input), save=raw?.data?.Sailing?raw.data:raw;
    if(!save?.Sailing)throw Error("Sailing");
    const arr=k=>list(save[k]), rows=k=>arr(k).map(list);
    const [fog=[],stock=[],slots=[],levels=[]]=rows("Sailing");
    const gems=arr("GemItemsPurchased"),ach=arr("AchieveReg"),grid=rows("Research")[0]||[];
    const has=i=>Number(ach[i])===-1?1:0;
    const emporium=String(rows("Ninja")[102]?.[9]||"");
    const tiers=[true,true,arr("Rift")[0]>=30,emporium.includes("I"),rows("Spelunk")[0]?.[0]>=1,
      grid[109]>=1,rows("Menagerie")[2]?.[0]>=1];
    const maxTier=Math.min(7,Math.max(tiers.lastIndexOf(true)+1,...levels.map(num)));
    let offset=0;
    const reachable=new Set();
    data.isles.forEach((r,i)=>{if(+fog[i]===-1)r.next.forEach(j=>reachable.add(j))});
    const islands=data.isles.map((r,i)=>{
      const arts=Array.from({length:r.count},()=>{
        const id=offset++;
        return {...data.arts[id],id,level:num(levels[id]),locked:id>=30&&id<=32&&!emporium.includes("H")&&!levels.slice(30,33).some(v=>+v>0)};
      });
      return {...r,i,arts,open:+fog[i]===-1,progress:Math.max(0,num(fog[i])),
        scout:i<15&&reachable.has(i)&&fog[i]!=null&&+fog[i]>=0};
    });
    const caps=[],offers=[],boats=[];
    rows("Captains").forEach((r,id)=>{
      if(!(r[0]>=0&&r[3]>0))return;
      const bonus=Array.from({length:5},(_,g)=>num(r[3])*((+r[1]===g?num(r[5]):0)+(+r[2]===g?num(r[6]):0)));
      const price=8**(1+num(r[0]))*(1+(2*num(r[1])+2*num(r[2])+num(r[5])+num(r[6]))**2/100);
      const c={id,rarity:num(r[0]),level:num(r[3]),bonus,price};
      if(id>=30)offers.push(c);
      else if(slots[0]==null||id<=+slots[0])caps.push(c);
    });
    rows("Boats").forEach((r,id)=>{
      if(!(r[3]>0)||id>=20||slots[1]!=null&&id>+slots[1])return;
      const loot=num(r[3]),speed=num(r[5]),sum=loot+speed;
      const frame=sum>=600&&grid[105]>0&&rows("Menagerie")[2]?.[13]>0?7:
        sum>=400&&grid[105]>0?6:[25,50,100,200,300].filter(t=>sum>=t).length;
      const held=+r[2]>=2?Math.round((r[2]-2)*100):-1;
      boats.push({id,cap:+r[0],dest:held>=0?held:+r[1],held,scout:+r[2]===1,done:num(r[4]),loot,speed,frame});
    });
    const capacity=Math.min(99,5+num(gems[129])+num(levels[19])+num(rows("TaskZZ2")[4]?.[2])+has(287)+has(290));
    const level=Math.max(0,...Object.keys(save).filter(k=>/^Lv0_\d+$/.test(k)).map(k=>num(arr(k)[13])));
    const filter=Math.max(0,num(arr("OptLacc")[127]));
    return {boats,caps,offers,islands,stock,level,maxTier,capacity,filter,extra:has(300),
      chestList:rows("SailChests").filter(r=>r.length>=4),davey:1+num(gems[8])*.5,
      min:Math.max(15,120-4*num(gems[8])),tusk:level*num(levels[3]),arrow:[0,0,25,50,70,90,110,150][num(levels[9])]||0,
      incomplete:!fog.length||!levels.length||!save.Boats||!save.Captains};
  }
  // Denominators in Sailing(AncientChances ... VerisimilitudeChances).
  function denominator(a,i,o){
    const d=o.odd,p=1+o.pct/100;
    switch(a.level){
      case 0:return a.odds;
      case 1:return i<3?850:(1000+(i-3)*d)/p;
      case 2:return i<3?900+250*i:4*(1000+(i-3)*d)/p;
      case 3:return i<5?9000+2000*i:180*(1000+1.25*(i-3)*d)/p;
      case 4:return i<6?120000+40000*i:1e4*(1+.5*(i-5))*(3000+3*(i-5)*d)/p;
      case 5:return i<6?4e7+6e7*i:1e6*(i-4)*1.7**Math.max(0,i-7)*(1+.5*Math.max(0,i-9))*(1e4+5000*(i-5)*d/960)/p;
      case 6:return i<6?5e14*3**i:1e16*(1+.1*(i-5))*1.4**Math.max(0,i-7)*(1+.1*Math.max(0,i-9))*(1e4+1000*(i-5)*d/960)/p;
      default:return Infinity;
    }
  }
  function stats(s,b,c,o){
    const bonus=c.bonus, m=s.davey*(b.frame>=6?3:1);
    const speed=(10+(5+Math.floor(b.speed/7)**2)*b.speed)*(1+bonus[0]/100)*m*o.speed;
    const loot=(5+(2+Math.floor(b.loot/8)**2)*b.loot)*(1+bonus[1]/100)*m*o.loot;
    const find=Math.max(1,(1+(s.tusk+bonus[3])/100)*m*o.find);
    const rare=1+(bonus[4]+s.arrow)/200;
    const limits=[1,.2,.04,.006,.00023,1e-8,0].map(t=>Math.min(1,t*rare));
    const chances=limits.slice(0,6).map((t,j)=>t-limits[j+1]);
    return {speed,loot,find,chances};
  }
  function route(s,b,c,r,o){
    const st=stats(s,b,c,o),cloud=!r.open;
    const hours=Math.max(cloud?0:o.min/60,r.distance/st.speed);
    const same=b.cap===c.id&&b.dest===r.i&&cloud===b.scout&&b.held<0;
    const first=hours*(1-(same?Math.min(1,b.done/r.distance):0));
    const trips=first>o.hours?0:1+Math.floor((o.hours-first)/hours+1e-9);
    // A chest stops on the first successful roll, in island order.
    const remaining=st.chances.slice();
    const arts=r.arts.filter(a=>!a.locked&&a.level<o.tier);
    const odds=arts.map(a=>{
      const den=denominator(a,r.i,o);
      const chance=remaining.reduce((v,p,j)=>{
        const hit=p*Math.min(1,st.find*(j===5?30:1.4**j)/den);
        remaining[j]-=hit;
        return v+hit;
      },0);
      return {id:a.id,chance};
    }).filter(a=>o.mode!=="art"||a.id===o.target);
    const value=st.loot*st.chances.reduce((v,p,j)=>v+p*(j===5?20:1.85**j)*(1+Math.min(4,j)+s.extra),0);
    const explore=r.distance*(1+c.bonus[2]/100);
    return {b,c,r,st,cloud,hours,first,trips,odds,value,explore,same,
      edits:Number(b.cap!==c.id)+Number(b.dest!==r.i||b.scout!==cloud)};
  }
  function simulate(routes,space){
    const results=routes.map(t=>({...t,stored:0,waiting:0}));
    // Merge ordered departures; once full, a boat can hold one extra chest.
    for(let n=0;n<space;n++){
      let best=null,at=Infinity;
      for(const t of results){
        const time=t.first+t.stored*t.hours;
        if(!t.cloud&&t.stored<t.trips&&(time<at||time===at&&t.b.id<best?.b.id)){best=t;at=time}
      }
      if(!best)break;
      best.stored++;
    }
    for(const t of results)if(!t.cloud&&t.stored<t.trips)t.waiting=1;
    return results;
  }
  function summary(routes,o){
    const logFail={},clouds={};
    let loot=0,stored=0,waiting=0,edits=0,trips=0;
    for(const t of routes){
      edits+=t.edits;trips+=t.trips;
      if(t.cloud){
        const i=t.r.i;
        if(o.target<0||o.target===i)clouds[i]=Math.min(1-t.r.progress/t.r.cloud,(clouds[i]||0)+t.explore*t.trips/t.r.cloud);
        continue;
      }
      stored+=t.stored;waiting+=t.waiting;
      const n=t.stored+t.waiting;
      if(o.target<0||t.r.i===o.target)loot+=n*t.value;
      if(n)for(const a of t.odds)logFail[a.id]=(logFail[a.id]??0)+n*Math.log1p(-Math.min(1,a.chance));
    }
    const sum=x=>Object.values(x).reduce((a,b)=>a+b,0);
    const score=o.mode==="loot"?loot:o.mode==="cloud"?sum(clouds):Object.values(logFail).reduce((n,f)=>n-Math.expm1(f),0);
    return {score,stored,waiting,edits,trips};
  }
  function plan(s,o,pins=new Set()){
    const held=s.boats.filter(b=>b.held>=0).length;
    const space=o.clear?o.capacity:Math.max(0,o.capacity-s.chestList.length-held);
    const base=[],choices=[],busy=new Set(),used=new Set();
    const available=s.islands.filter(r=>{
      if(o.mode==="cloud")return r.scout&&r.progress<r.cloud&&(o.target<0||o.target===r.i);
      if(!r.open)return false;
      if(o.mode==="loot")return o.target<0||o.target===r.i;
      return r.arts.some(a=>!a.locked&&a.level<o.tier&&(o.mode==="auto"||o.target===a.id));
    });
    for(const b of s.boats){
      const c=s.caps.find(x=>x.id===b.cap),r=s.islands[b.dest];
      const current=c&&r&&(r.open||r.scout)?route(s,b,c,r,o):null;
      if(current&&(b.held<0||o.clear))base.push(current);
      if(pins.has(b.id)||b.held>=0&&!o.clear){
        busy.add(b.id);used.add(b.cap);
        if(current&&(b.held<0||o.clear))choices.push(current);
      }
    }
    const candidates=[];
    for(const b of s.boats)if(!busy.has(b.id))for(const c of s.caps)if(!used.has(c.id))
      for(const r of available)candidates.push(route(s,b,c,r,o));
    const noArrival=candidates.length>0&&candidates.every(t=>!t.trips);
    const missed={},charted={};
    function weight(t){
      const n=t.cloud?t.trips:Math.min(space+1,t.trips);
      if(noArrival){
        const rate=t.cloud?t.explore/t.r.cloud:o.mode==="loot"?t.value:t.odds.reduce((v,a)=>v+a.chance,0);
        return rate/Math.max(.00001,t.first);
      }
      if(!n)return 0;
      if(t.cloud)return Math.min(Math.max(0,t.r.cloud-t.r.progress-(charted[t.r.i]||0)),n*t.explore)/t.r.cloud;
      if(o.mode==="loot")return n*t.value;
      return t.odds.reduce((v,a)=>v+(missed[a.id]??1)*(-Math.expm1(n*Math.log1p(-Math.min(1,a.chance)))),0);
    }
    function account(t){
      const n=Math.min(space+1,t.trips);
      if(t.cloud)charted[t.r.i]=(charted[t.r.i]||0)+t.trips*t.explore;
      else for(const a of t.odds)missed[a.id]=(missed[a.id]??1)*(Math.max(0,1-a.chance))**n;
    }
    choices.forEach(account);
    while(true){
      let best=null,score=0;
      for(const t of candidates){
        if(busy.has(t.b.id)||used.has(t.c.id))continue;
        const v=weight(t);
        if(v>score||v>0&&v===score&&t.edits<best.edits){best=t;score=v}
      }
      if(!best)break;
      choices.push(best);busy.add(best.b.id);used.add(best.c.id);account(best);
    }
    // Preserve remaining assignments where possible, including long voyages.
    for(const t of base)if(!busy.has(t.b.id)&&!used.has(t.c.id)){
      choices.push(t);busy.add(t.b.id);used.add(t.c.id);
    }
    for(const b of s.boats)if(!busy.has(b.id)){
      const opt=candidates.filter(t=>t.b===b&&!used.has(t.c.id)).sort((a,b)=>a.first-b.first||a.edits-b.edits)[0];
      if(opt){choices.push(opt);used.add(opt.c.id)}
    }
    const current=simulate(base,space);
    let proposed=simulate(choices.sort((a,b)=>a.b.id-b.b.id),space);
    // Compare using the shared pile, not a separate capacity for each boat.
    let best=summary(proposed,o);
    function consider(routes){
      const trial=simulate(routes,space),metric=summary(trial,o);
      if(metric.score>best.score||metric.score===best.score&&metric.edits<best.edits){
        proposed=trial;best=metric;
      }
    }
    if(!noArrival&&current.length===proposed.length)consider(current);
    for(let i=0;!noArrival&&i<proposed.length;i++){
      const left=proposed[i];
      if(pins.has(left.b.id))continue;
      for(const r of available){
        const trial=proposed.slice();
        trial[i]=route(s,left.b,left.c,r,o);
        consider(trial);
      }
      // Also consider an unassigned captain when storage changes the ranking.
      for(const spare of s.caps){
        if(used.has(spare.id)||proposed.some(t=>t.c.id===spare.id))continue;
        const t=proposed[i],trial=proposed.slice();
        trial[i]=route(s,t.b,spare,t.r,o);
        consider(trial);
      }
      for(let j=i+1;j<proposed.length;j++){
        const a=proposed[i],b=proposed[j];
        if(pins.has(b.b.id))continue;
        const trial=proposed.slice();
        trial[i]=route(s,a.b,b.c,a.r,o);
        trial[j]=route(s,b.b,a.c,b.r,o);
        consider(trial);
      }
    }
    return {current,proposed,space,available,held,noArrival};
  }
  // Compare an offer at its listed level on each proposed route, holding the rest fixed.
  function hire(s,o,pins){
    const p=plan(s,o,pins),base=summary(p.proposed,o).score;
    return s.offers.map(c=>{
      let gain=0,boat=null;
      for(const [i,t] of p.proposed.entries()){
        if(pins.has(t.b.id))continue;
        const copy=p.proposed.slice();
        copy[i]=route(s,t.b,c,t.r,o);
        const delta=summary(simulate(copy,p.space),o).score-base;
        if(delta>gain){gain=delta;boat=t.b.id}
      }
      return {c,gain,boat};
    }).sort((a,b)=>b.gain-a.gain);
  }
  return {read,stats,route,simulate,plan,summary,denominator,hire};
})();
if(typeof module!=="undefined")module.exports=Sailing;
