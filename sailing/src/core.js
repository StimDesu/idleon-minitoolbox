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
    const vault=arr("UpgVault"),div=arr("Divinity"),ola=arr("OptLacc");
    const spells=rows("Spelunk"),legend=spells[18]||[],brew=rows("CauldronInfo"),vials=brew[4]||[];
    const get=(a,i)=>num(a?.[i]);
    const cards=decode(save.Cards0),rift=get(arr("Rift"),0);
    function stars(id,base){
      const count=get(cards,id);
      let lv=Number(count>0);
      for(let j=0;j<4+Number(rift>=45)+Number(get(spells[0],2)>0);j++){
        if(count>base*(j+1+Math.floor(j/3)+16*Math.floor(j/4)+100*Math.floor(j/5))**2)lv=j+2;
      }
      if(String(ola[603]).split(",").includes(id))return 7;
      if(String(ola[155]).split(",").includes(id))return Math.max(6,lv);
      return lv;
    }
    const arcade=arr("ArcadeUpg");
    function arcadeBonus(i,max){
      const lv=get(arcade,i);
      return max*lv/(100+lv)*(lv===101?2:lv===102?6:1);
    }
    const breeding=rows("Breeding");
    function shiny(world,index){
      const days=get(breeding[22+world],index);
      if(!days)return 0;
      let lv=1;
      const limit=rows("Menagerie")[2]?.[11]>0?30:20;
      while(lv<limit&&days>Math.floor((1+lv**1.6)*1.7**lv))lv++;
      return lv;
    }
    const legendPct=15*get(legend,11);
    const blessing=1+(emporium.includes("G") ? .05*Math.max(0,get(div,25)-10):0);
    const slab=(1+get(vault,74)/100)*(1+.15*get(legend,28));
    const tablet=4*get(levels,10)*slab*Math.floor(Math.max(0,arr("Cards1").length-500)/10);
    const vialScale=1+(10*get(vault,42)+(rift>34?2*vials.filter(v=>v>=13).length:0))/100;
    const bubble=get(brew[3],20),stamp=get(rows("StampLv")[1],42);
    const shipCards=4*stars("w5c1",80)+6*stars("Boss5A",3);
    const divine=(1+4*get(div,32)*blessing/100)*(1+3*get(div,34)*blessing/100);
    const speedA=shipCards+135*bubble/(bubble+70);
    const speedB=5*get(div,37)*blessing+tablet+stamp+.5*get(rows("StatueLevels_0")[24],0)
      +2*get(rows("Meals")[0],51)+2*get(vials,57)*vialScale+get(vault,62);
    const speedMulti=divine*(1+speedA/125)*(1+speedB/125);
    const lamp=2*level*get(levels,5);
    const lootMulti=1+(lamp+arcadeBonus(33,30)+2*get(vault,67))/100;
    const findExtra=2*(shiny(1,8)+shiny(2,6)+shiny(3,6))+(arr("BribeStatus")[34]===1?20:0)
      +arcadeBonus(32,50)+arcadeBonus(66,60)+get(vault,63);
    const findMulti=1+4*get(vials,74)*vialScale/100;
    const account={speedMulti,lootMulti,findExtra,findMulti,divine,speedA,speedB,tablet,lamp,shipCards};
    // EventShopOwned(55) = Number2Letter[53 + 2] from TournyStuff.
    const discount=String(arr("OptLacc")[311]||"").includes("\u8096");
    return {account,discount,research400:grid[105]>0,boats,caps,offers,islands,stock,level,maxTier,capacity,filter,extra:has(300),
      chestList:rows("SailChests").filter(r=>r.length>=4),davey:1+num(gems[8])*.5+legendPct/100,
      min:Math.round(Math.max(15,120/(1+(legendPct+shiny(3,5))/100)-4*num(gems[8]))),tusk:level*num(levels[3]),arrow:[0,0,25,50,70,90,110,150][num(levels[9])]||0,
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
    const baseSpeed=10+(5+Math.floor(b.speed/7)**2)*b.speed;
    const baseLoot=5+(2+Math.floor(b.loot/8)**2)*b.loot;
    const speedFactor=m*s.account.speedMulti*o.speed,lootFactor=m*s.account.lootMulti*o.loot;
    const findFactor=m*s.account.findMulti*o.find,findBase=s.tusk+s.account.findExtra;
    const speed=baseSpeed*(1+bonus[0]/100)*speedFactor;
    const loot=baseLoot*(1+bonus[1]/100)*lootFactor;
    const find=Math.max(1,(1+(findBase+bonus[3])/100)*findFactor);
    const rare=1+(bonus[4]+s.arrow)/200;
    const limits=[1,.2,.04,.006,.00023,1e-8,0].map(t=>Math.min(1,t*rare));
    const chances=limits.slice(0,6).map((t,j)=>t-limits[j+1]);
    return {speed,loot,find,chances,baseSpeed,baseLoot,speedFactor,lootFactor,findBase,findFactor};
  }
  function expectedLoot(st,extra){
    return st.loot*st.chances.reduce((v,p,j)=>v+p*(j===5?20:1.85**j)*(1+Math.min(4,j)+extra),0);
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
    const value=expectedLoot(st,s.extra);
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
  function seed(s,o,pins){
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
  // Evaluate every candidate against the same global chest queue. The original
  // voyage retains its head start only if both captain and destination match.
  function refine(s,o,pins,deep,work){
    const p=seed(s,o,pins);
    const original=new Map(p.current.map(t=>[t.b.id,t]));
    const movable=p.proposed.filter(t=>!pins.has(t.b.id));
    const pool=s.caps.filter(c=>!s.boats.some(b=>b.cap===c.id&&(pins.has(b.id)||(b.held>=0&&!o.clear))));
    const cache=new Map();
    function option(b,c,r){
      const k=(b.id*64+c.id)*32+r.i;
      if(!cache.has(k))cache.set(k,route(s,b,c,r,o));
      return cache.get(k);
    }
    function evaluate(routes){
      work.trials++;
      const results=simulate(routes,p.space);
      const m=summary(results,o);
      let loss=0;
      for(const t of routes){
        const prev=original.get(t.b.id);
        if(t.edits&&prev)loss+=prev.hours-prev.first;
      }
      return {results,score:m.score,loss,edits:m.edits};
    }
    const before=evaluate(p.current);
    let best=evaluate(p.proposed);
    function better(x,y){
      const eps=1e-12*Math.max(x.score,y.score);
      return x.score>y.score+eps||Math.abs(x.score-y.score)<=eps&&
        (x.loss<y.loss-1e-9||Math.abs(x.loss-y.loss)<=1e-9&&x.edits<y.edits);
    }
    if(!p.noArrival&&p.current.length===p.proposed.length&&better(before,best))best=before;
    if(!p.noArrival&&p.available.length&&movable.length){
      const improve=(pair)=>{
        const start=best,rows=start.results;
        const assigned=new Set(rows.map(t=>t.c.id));
        const spare=pool.filter(c=>!assigned.has(c.id));
        const mutable=rows.map((t,i)=>pins.has(t.b.id)?-1:i).filter(i=>i>=0);
        function trial(i,x,j,y){
          const copy=rows.slice();
          copy[i]=x;
          if(y)copy[j]=y;
          const val=evaluate(copy);
          if(better(val,best))best=val;
        }
        for(const i of mutable){
          const a=rows[i];
          if(!pair)for(const c of [a.c,...spare])for(const r of p.available){
            if(c.id!==a.c.id||r.i!==a.r.i)trial(i,option(a.b,c,r));
          }
          for(const j of mutable){
            if(j<=i)continue;
            const b=rows[j];
            if(!pair){
              trial(i,option(a.b,b.c,a.r),j,option(b.b,a.c,b.r));
              trial(i,option(a.b,a.c,b.r),j,option(b.b,b.c,a.r));
              trial(i,option(a.b,b.c,b.r),j,option(b.b,a.c,a.r));
            }else{
              // Simultaneous changes escape plateaus caused by arrival order.
              for(const r of p.available)for(const q of p.available){
                trial(i,option(a.b,b.c,r),j,option(b.b,a.c,q));
                trial(i,option(a.b,a.c,r),j,option(b.b,b.c,q));
              }
            }
          }
        }
        return best!==start;
      };
      function climb(){
        for(let n=0;n<40;n++){
          if(improve(false))continue;
          if(!deep||work.trials>180000||!improve(true))break;
        }
      }
      climb();
      if(deep){
        // Reproducible restarts. Keep the best configuration across all basins.
        let randomState=1739;
        const pick=n=>Math.floor(((randomState=Math.imul(randomState,1664525)+1013904223>>>0)/4294967296)*n);
        for(let seed=0;seed<32&&work.trials<145000;seed++){
          const incumbent=best;
          const crew=incumbent.results.filter(t=>!pins.has(t.b.id)).map(t=>t.c);
          const shuffled=incumbent.results.map(t=>{
            if(pins.has(t.b.id))return t;
            const c=crew.splice(pick(crew.length),1)[0];
            const r=seed%2===0?t.r:p.available[pick(p.available.length)];
            return option(t.b,c,r);
          });
          best=evaluate(shuffled);
          climb();
          if(!better(best,incumbent))best=incumbent;
        }
      }
    }
    return {...p,proposed:best.results,loss:best.loss};
  }

  function applyPlan(s,routes){
    const byId=new Map(routes.map(t=>[t.b.id,t]));
    return {...s,boats:s.boats.map(b=>{
      const t=byId.get(b.id);
      if(!t||!t.edits)return b;
      return {...b,cap:t.c.id,dest:t.r.i,scout:t.cloud,held:-1,done:0};
    })};
  }
  function plan(s,o,pins=new Set(),deep=false){
    const work={trials:0,passes:0};
    let state=s,initial,final,baseline,metric;
    function value(routes){
      if(!initial.noArrival)return summary(routes,o).score;
      // Beyond the selected interval, compare rates for the actual target only.
      let sum=0;
      for(const t of routes){
        if(!initial.available.some(r=>r.i===t.r.i))continue;
        const reward=t.cloud?t.explore/t.r.cloud:o.mode==="loot"?t.value:t.odds.reduce((v,a)=>v+a.chance,0);
        sum+=reward/Math.max(.00001,t.first);
      }
      return sum;
    }
    const visited=new Set();
    // Replay the whole assignment, including progress resets, before displaying it.
    for(let n=0;n<16;n++){
      work.passes++;
      const step=refine(state,o,pins,deep,work);
      if(!initial){
        initial=step;final=step.current;
        metric=baseline=value(final);
      }
      const signature=step.proposed.map(t=>[t.b.id,t.c.id,t.r.i].join("/")).join(",");
      if(visited.has(signature)||!step.proposed.some(t=>t.edits))break;
      visited.add(signature);
      const candidate=simulate(step.proposed.map(t=>{
        const b=s.boats.find(b=>b.id===t.b.id);
        return route(s,b,t.c,t.r,o);
      }),initial.space);
      const score=value(candidate);
      if(score<=metric*(1+1e-12))break;
      final=candidate;metric=score;
      state=applyPlan(s,final);
    }
    const gain=baseline>0?100*(metric/baseline-1):metric>0?Infinity:0;
    let loss=0;
    for(const t of final){
      const old=initial.current.find(x=>x.b.id===t.b.id);
      t.lost=t.edits&&old?old.hours-old.first:0;
      loss+=t.lost;
    }
    return withThreshold({...initial,final,gain,totalLoss:loss,work,deep},o.threshold);
  }
  function withThreshold(p,threshold){
    const blocked=p.gain>0&&p.gain+1e-9<num(threshold);
    return {...p,blocked,proposed:blocked?p.current:p.final,loss:blocked?0:p.totalLoss};
  }
  // Compare an offer at its listed level on each proposed route, holding the rest fixed.
  function hire(s,o,pins,p=plan(s,o,pins)){
    const base=summary(p.proposed,o).score;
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
  // BoatUpgCostType / BoatUpgCostQty. The game keeps fractions from 1M up.
  function upgradeCost(id,key,n,discount){
    const type=key==="loot"?(id<4?0:Math.min(30,1+2*(id-4))):
      id<2?id:id<5?1+2*(id-2):Math.min(30,2*(id-4));
    const [base,a,b]=type===0?[5+4*n,1.17,.12]:type%2?[5+2*n,1.15,.1]:[2+n,1.12,.07];
    const raw=base*Math.pow(a-b*n/(n+200),n)*(discount?1/1.43:1);
    return {type,cost:raw<1e6?Math.floor(raw):raw};
  }
  // NotateNumber("Big") on the in-game boat upgrade buttons rounds up.
  function gamePrice(x){
    if(x<1000)return String(Math.floor(x));
    if(x>=1e21){
      const power=Math.floor(Math.log10(x));
      return Math.floor(x/10**power*100)/100+"e"+power;
    }
    const units=["","K","M","B","T","Q","QQ"];
    let i=1;
    while(x>=1000**(i+1))i++;
    const scale=1000**i,places=x<10*scale?100:x<100*scale?10:1;
    return Math.ceil(x/(scale/places))/places+units[i];
  }
  function speedCheck(s,b,o){
    const c=s.caps.find(x=>x.id===b.cap),r=s.islands[b.dest];
    if(!c||!r?.open)return null;
    const next={...b,speed:b.speed+1};
    if(s.research400&&next.speed+next.loot>=400)next.frame=Math.max(6,b.frame);
    const minutes=boat=>Math.max(o.min,60*r.distance/stats(s,boat,c,o).speed);
    const {type,cost}=upgradeCost(b.id,"speed",b.speed,s.discount);
    const available=Math.max(0,num(s.stock[type]))*(o.spend??100)/100;
    return {now:minutes(b),after:minutes(next),type,cost,short:Math.max(0,cost-available)};
  }
  function upgrades(s,o){
    const goal=o.upgradeGoal||"routes",fraction=Math.max(0,Math.min(1,(o.spend??100)/100));
    const stock=Array.from({length:31},(_,i)=>Math.max(0,num(s.stock[i])));
    const left=stock.map(x=>x*fraction),steps=[],missing=[];
    const boats=s.boats.map(b=>({...b}));
    const jobs=[];
    for(const b of boats){
      const c=s.caps.find(x=>x.id===b.cap),r=s.islands[b.dest];
      if(goal==="routes"&&(!c||!r||!r.open))continue;
      const value=boat=>{
        const st=stats(s,boat,c||{bonus:[0,0,0,0,0]},o);
        if(goal!=="routes")return st[goal];
        return expectedLoot(st,s.extra)/Math.max(o.min/60,r.distance/st.speed);
      };
      jobs.push({b,value,start:value(b)});
    }
    const before=jobs.reduce((v,j)=>v+j.start,0);
    // Compare packages through the next stat jump and the research milestone.
    // Normalize by the initial budget so scarce and abundant currencies differ.
    for(;;){
      let best=null;
      missing.length=0;
      for(const {b,value} of jobs){
        const current=value(b),gap=400-b.loot-b.speed;
        for(const key of ["loot","speed"]){
          const jump=key==="loot"?8:7,from=b[key];
          const limit=Math.max(jump-from%jump,s.research400&&gap<=16?gap:0);
          let total=0;
          for(let n=1;n<=limit;n++){
            const {type,cost}=upgradeCost(b.id,key,from+n-1,s.discount);
            total+=cost;
            if(!Number.isFinite(total))break;
            const next={...b,[key]:from+n};
            if(s.research400&&n>=gap)next.frame=Math.max(6,b.frame);
            const gain=value(next)-current;
            if(gain>0){
              const step={id:b.id,key,from,to:from+n,type,total,gain,boost:next.frame>=6&&b.frame<6};
              if(total>left[type]){
                if(n===1)missing.push({...step,short:total-left[type]});
                break;
              }
              const score=gain*(stock[type]/total);
              if(!best||score>best.score)best={step,score,b,next};
            }
            if(total>left[type])break;
          }
        }
      }
      if(!best)break;
      const {step,b,next}=best;
      left[step.type]-=step.total;
      Object.assign(b,next);
      const last=steps.at(-1);
      if(last&&last.id===step.id&&last.key===step.key){
        last.to=step.to;last.total+=step.total;last.gain+=step.gain;last.boost||=step.boost;
      }else steps.push(step);
    }
    const after=jobs.reduce((v,j)=>v+j.value(j.b),0);
    missing.sort((a,b)=>a.short/a.total-b.short/b.total||a.short-b.short||b.gain-a.gain);
    return {before,after,steps,missing,left,stock,count:jobs.length};
  }
  return {gamePrice,speedCheck,upgradeCost,upgrades,read,stats,route,simulate,plan,applyPlan,withThreshold,summary,denominator,hire};
})();
if(typeof module!=="undefined")module.exports=Sailing;
