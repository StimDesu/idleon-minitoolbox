const Master=(()=>{
  const lib=typeof module==="undefined"?Library:require("../../library/src/core");
  const decode=v=>{if(typeof v==="string")try{return JSON.parse(v)}catch{}return v};
  const num=v=>Number.isFinite(+v)?+v:0;
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const log=x=>Math.log(Math.max(1,x))/2.30259;
  const roots=[1,13,27,40];
  const discounts={45:[151,152,153],43:[154,156],48:[155,157,158],57:[159,160,161,168],51:[162,163,164,166,167],54:[165,169]};
  const fixed=[[3,7,8,10,13,16,20,25,26,28,33,35,39,40,43,45,48,57,58],[],[9,11,26,36,39,17,32,45]];
  function read(input,D){
    const src=decode(input),r=decode(src?.data)||src;
    const get=(k,...idx)=>idx.reduce((v,i)=>decode(v)?.[i],decode(r?.[k]));
    const n=(...args)=>num(get(...args)), opt=i=>n("OptLacc",i);
    if(!["Arcane","Compass","Grimoire","RoyalG"].some(k=>typeof get(k)==="object"&&get(k)))throw Error("profile");
    const player={...r,playerNames:src.playerNames||r.playerNames,companions:src.companions||r.companions};
    for(let i=0;i<12;i++){
      player["SL_"+i]??={};player["SM_"+i]??={};
    }
    const profile=Array.from({length:12},(_,i)=>n("CharacterClass_"+i)).some(Boolean)?lib.read(player,D):{chars:[],slug:0};
    const chars=profile.chars;
    const cheap=Math.max(0,8*n("Spelunk",18,23)-opt(480));
    const discount=(n("BundlesReceived","bon_p")===1 ? .25 : 1)/(1+opt(499)/100)/
      (1+n("RoyalG",3,2)*n("RoyalG",2,79)/100)/(1+Math.floor(10*n("RoyalG",23,7))/100);
    const trees=D.trees.map(({rows,currencies},k)=>{
      const key=["Arcane","Compass","Grimoire","RoyalG"][k],offset=[388,357,330][k];
      const levels=rows.map((_,i)=>k===1?n(key,0,i):n(key,i));
      const owners=chars.filter(c=>c.c===[40,29,14,16][k]).map(c=>{
        const gear=[1,5,7].map(j=>{
          const item=D.equip[get("EquipOrder_"+c.i,0,j)];
          if(!item||item.tree!==k)return null;
          return {...item,extra:item.extra+n("EMm0_"+c.i,j,"UQ2val"),wp:item.wp+n("EMm0_"+c.i,j,"Weapon_Power"),base:item.base+n("EMm0_"+c.i,j,"UQ1val")};
        }).filter(Boolean);
        const builds=c.points.map((p,j)=>{
          const sym=lib.symbol(num(p[[539,374,149,149][k]]));
          const div=c.arctis||num(p[505])%10===1?c.minor:0;
          const bonus=c.base+profile.slug+sym+div;
          const lv={};
          for(const id of Object.keys(D.talents))lv[id]=+p[id]>0?+p[id]+lib.talentBonus(c,+id,bonus,c.super[c.active^j].includes(+id)?50:0):0;
          return {lv,bonus,preset:c.active^j,points:p};
        });
        return {gear,builds,royalCap:c.royalCap,name:c.name,i:c.i,cap:c.cap};
      });
      if(k===3)return royalState({k,rows,currencies,owners,cheap},D,n,get);
      return {k,rows,currencies,levels,total:sum(levels),owners,paths:D.paths,known:get(key,0)!=null,
        cash:currencies.map((_,i)=>Math.max(0,opt(offset+i))),cheap,discount,dust:Math.max(6.2,n("servervars","DustCost")),
        titans:rows.map((_,i)=>n("Compass",1,i)),medals:Object.keys(get("Compass",3)||{}).filter(x=>/^\d+$/.test(x)).length,
        maps:k===0?D.maps.map((name,i)=>({name,i,kills:[0,1,2].map(j=>n("MapBon",i,j))})).filter(m=>sum(m.kills)>0):[],
        ko:[opt(334),opt(335),opt(336)],mastery:opt(232),equipped:get("OptLacc")!=null,unknown:profile.unknown};
    });
    return {trees};
  }
  function royalPoints(D,n,get){
    const jelly=i=>n("Research",7,9)>i?D.royal.jelly[i]:0;
    const pet=num((get("companions")||[]).find?.(p=>+p.id===20)?.level);
    return 1+n("RoyalG",23,2)+Math.max(0,n("Spelunk",5,62))+(n("Spelunk",0,9)>=1?50:0)
      +5*n("TaskZZ2",5,0)+n("Grimoire",45)+n("Compass",0,46)+(pet>1?40:pet?30:0)
      +sum([46,47,48,49].map(i=>n("RoyalG",2,i)))+jelly(6)+jelly(59);
  }
  function royalState(t,D,n,get){
    const jelly=i=>n("Research",7,9)>i?D.royal.jelly[i]:0;
    const points=royalPoints(D,n,get);
    const maps=[],worlds=1+sum([2,3,4,5,6,7,8].map(i=>n("RoyalG",2,i)));
    D.maps.forEach((name,i)=>{
      const map=get("RoyalMaps",i);
      if(!map||map[3]==null)return;
      const nodes=[map[8],map[9]].filter(x=>x!=null&&+x>=0&&D.royal.nodes[x]>=0).map(Number);
      maps.push({name,i,nodes,slots:Math.min(7,1+num(map[0]))});
    });
    const order=t.rows.map(r=>r.id);
    return {...t,points,maps,worlds,known:get("RoyalG",2)!=null,equipped:get("RoyalG",1)!=null,
      levels:t.rows.map(r=>n("RoyalG",2,r.id)),total:sum(Object.values(get("RoyalG",2)||{}).map(num)),
      cash:t.currencies.map((_,i)=>n("RoyalG",1,i)),
      discount:(n("BundlesReceived","bon_p")===1 ? .25:1)/(1+Math.floor(10*n("RoyalG",23,7))/100),
      reductions:t.rows.map(({pos})=>{
        const i=order.indexOf(pos);
        return 1+(Math.max(0,Math.ceil((5-i)/5))*jelly(11)+Math.max(0,Math.ceil((10-i)/10))*jelly(26))/100;
      })};
  }
  function royalPlan(t){
    const priority=[30,58,31,70,9,41,37,78,32,2,3,4,5,6,7,8];
    const open=t.rows.filter(r=>r.req<=t.total).length;
    const options=t.rows.slice(0,open).flatMap(r=>{
      const {id,pos,currency}=r,from=t.levels[pos],money=t.cash[currency];
      if(from>=r.cap)return [];
      const price=id===46&&from<3?2:id===58&&!from?3:
        25*t.discount*(t.cheap>0 ? .2:1)*1.24**pos*(3+5*pos)*r.base*r.rate**from/t.reductions[pos];
      const rank=!from&&priority.includes(id)?priority.indexOf(id):[46,47,48,49].includes(id)?20:30;
      return [{r,from,to:from+1,after:r.value*(from+1),money,price,rank}];
    }).sort((a,b)=>a.rank-b.rank||a.price-b.price);
    return {options,next:t.rows[open],row:options.find(x=>x.money>=x.price),wait:options.find(x=>x.money<x.price)};
  }
  // Common first points unlock core effects, then specialize.
  function royalOrder(mode){
    return [[231,229,228,227,234,230,225,226,232,239,235,203,236,237,238],
      [230,225,226,231,232,239,235,203,234,228,229,227,236,237,238],
      [236,237,238,230,225,226,231,232,235,239,203,234,227,228,229]][mode];
  }
  function royalSteps(mode){
    const order=royalOrder(mode);
    const first=mode===0?[225,226,227,228,229,234,230,231,232]:mode===1?[225,226,230,231,232]:[236,237,238,225,226,230];
    return [...first.map(i=>[i,1]),...order.slice(0,3).map(i=>[i,10]),...order.map(i=>[i,Infinity])];
  }
  function gearStats(gear){
    const val=key=>sum(gear.filter(x=>x.stat.includes(key)).map(x=>x.base));
    return {wp:sum(gear.map(x=>x.wp)),atk:val("ARCANIST DMG")+val("TEMPEST DAMAGE"),aim:val("ARCANIST ACC"),
      loot:val("EXTRA DUST")+sum(gear.filter(x=>x.tree===0).map(x=>x.extra))};
  }
  function bonus(s,i){
    const val=j=>s.levels[j]*s.rows[j].value;
    if(s.k===1)return val(i)*(s.rows[i].boost?1+(val(39)+val(80))/100:i===45?2**Math.floor(s.levels[i]/50):1);
    return val(i)*(fixed[s.k].includes(i)?1:1+val(s.k===0?39:36)/100);
  }
  function open(s,i){
    const r=s.rows[i];
    if(r.missing)return false;
    if(s.k!==1)return s.total>=r.req;
    if(i===0)return true;
    if(roots.includes(i)||i===170)return s.levels[0]>=1;
    if(i===171||i===172)return s.levels[i-168]>0;
    if(i>=60&&i<106)return s.titans[i-60]===1;
    const pos=s.paths[r.branch].indexOf(i);
    return pos>=0&&pos<s.levels[roots[r.branch]];
  }
  function cost(s,i){
    const r=s.rows[i],l=s.levels[i],b=j=>bonus(s,j);
    const factor=s.discount*(s.cheap>0 ? .2 : 1);
    if(s.k!==1)return factor*3*(s.k===0?1.04:1.05)**i*(l+(r.base+l)*(r.rate+.01)**l)/
      (s.k===0?1+b(49)*log(s.cash[4])/100:1);
    const path=s.paths[r.branch],pos=path.indexOf(i);
    return factor*s.dust*r.base/2*Math.max(1,(3.69-path.length/27)**pos)*r.rate**l/
      (1+(b(36)+b(77))/100)/(1+sum((discounts[i]||[]).map(b))/100);
  }
  function talent(D,lv,id,second=false){
    const p=D.talents[id].params,j=second?3:0,a=+p[j],b=+p[j+1],n=lv[id]||0;
    if(!n)return 0;
    switch(p[j+2]){
      case "intervalAdd":return a+Math.floor(n/b);
      case "bigBase":return a+n*b;
      case "decayMulti":return 1+a*n/(n+b);
      case "decay":return a*n/(n+b);
      default:return a*n;
    }
  }
  function mapBonus(t){
    if(t<1)return 0;
    return (2*Math.max(0,log(t)-3.5)+Math.max(0,Math.log2(t)-12))*log(t)/2.5+
      Math.min(2,t/1000)+Math.max(5*(log(t)-5),0);
  }
  function stats(s,D,lv){
    const b=i=>bonus(s,i),bs=(...ids)=>sum(ids.map(b)),t=(id,j)=>talent(D,lv,id,j);
    const scale=i=>1+t(i)*s.total/10000;
    if(s.k===0){
      const wave=t(588),extra=wave?Math.min(3,b(26)/100):0;
      return {damage:1.04**(s.wp||0)*(1+(s.atk||0)/100)*(5+bs(0,6,15,36,50))*scale(590)*(1+t(585)/100)*(1+(b(12)*log(s.cash[0])+bs(4,24,31,42,53))/100),
        wave,extra,charge:Math.ceil(Math.max(50,200-Math.min(100,b(13))-Math.min(10,t(599,true)))),
        chance:Math.min(b(7),t(483)),seconds:Math.min(4,t(483,true)),radius:t(529),
        cap:100*Math.max(0,t(589)-1)+Math.min(10,b(58)),
        acc:(1+(s.aim||0)/100)*(2+bs(1,9,19,38,52))*scale(591)*(1+bs(22,44,55)/100)*(1+b(27)*log(s.cash[1])/100),
        yield:(1+((s.loot||0)+b(17)+t(586)+b(34)*log(s.cash[2])+b(56)*log(s.cash[5]))/100)*Math.max(1,t(599))};
    }
    if(s.k===1){
      const hp=(10+bs(28,87))*(1+bs(140,146,92)/100);
      return {damage:5+(1+(s.atk||0)/100)*bs(14,15,24,60,81)*1.05**(s.wp||0)*(1+b(23)*log(s.cash[3])/100)*(1+b(26)/100)**s.mastery*
          (1+b(6)*s.medals/100)*(1+(bs(119,10,121,122,123,126,127,129,130,132,135,64,85,94)+b(78)*log(hp)+t(420))/100),
        acc:(3+bs(17,19,25,61))*scale(425)*(1+b(22)*log(s.cash[0])/100)*(1+b(6)*s.medals/100)*
          (1+(bs(120,124,125,128,131,133,134,136,147,79,90)+b(84)*log(hp))/100),
        element:1+(bs(8,74)+scale(426)*100-100)/100,medals:b(6)*s.medals,
        yield:(1+(s.loot||0)/100)*(1+(b(31)+b(34)*log(s.cash[2]))/100)*(1+b(38)/100)*(1+(bs(139,142,145,148,150,68,93,89)+t(421))/100),stack:t(423)};
    }
    return {damage:(5+bs(0,6,16,33,46))*(1+t(195)/100)*(1+bs(8,28,43,50)/100)*
        (1+sum([13,21,31].map((id,j)=>s.ko[j]*b(id)))/100)*(1+b(18)*log(s.cash[0])/100)*scale(200),
      acc:(2+bs(1,12,25,37,47))*(1+bs(7,38)/100)*(1+b(41)*log(s.cash[2])/100)*scale(200),
      stack:t(198),respawn:t(198,true),yield:(1+t(196)/100)*(1+(b(23)+b(48)*log(s.cash[3]))/100)};
  }
  // Editorial weights are separate from the game's cost and attribute formulas.
  const groups=[
    [[7,13,17,26,34,56],[1,9,19,22,27,38,44,52,55],[0,2,4,5,6,8,11,12,14,15,21,24,29,31,36,42,46,50,53],[3,10,20,39,49,57,58]],
    [[31,34,38,68,89,93,139,142,145,148,150],[17,19,22,25,61,120,124,125,128,131,133,134,136,147,79,90],[8,10,14,15,16,18,21,24,28,29,32,35,60,62,119],[0,2,3,4,5,7,12,36,39,77,80,170,171,172]],
    [[23,48],[1,7,12,25,37,38,41,47],[0,2,3,6,8,10,13,15,16,18,19,20,21,28,33,34,40,42,43,46],[4,9,11,26,36,39,45,51]]
  ];
  function candidates(s,D,lv,mode){
    const base=stats(s,D,lv),out=[];
    s.rows.forEach((r,i)=>{
      if(s.levels[i]>=r.cap||!open(s,i))return;
      const price=cost(s,i),money=s.cash[r.currency];
      if(!Number.isFinite(price)||price<=0)return;
      const path=s.k===1&&roots.includes(i),type=path?4:groups[s.k].findIndex(g=>g.includes(i));
      const after={...s,levels:s.levels.slice(),total:s.total+1};
      after.levels[i]++;
      const next=stats(after,D,lv);
      const gain=type===1?next.acc/base.acc-1:type===0?next.yield/base.yield*(s.k===0?base.charge/next.charge:1)-1:next.damage/base.damage-1;
      const hoard=[[12,27,34,41,49,56],[22,30,34,23],[18,-1,41,48]][s.k].indexOf(i);
      if(hoard>=0&&s.cash[hoard]<=1)return;
      if(s.k===2&&[13,21,31].includes(i)&&!s.ko[[13,21,31].indexOf(i)])return;

      const chance=s.k===0&&i===7, capped=chance&&lv[483]&&next.chance===base.chance;
      if(capped)return;
      // A purchase can lower hoarding bonuses. Price the net change, keeping structural unlocks.
      after.cash=s.cash.slice();
      after.cash[r.currency]=Math.max(0,money-price);
      const net=stats(after,D,lv);
      const loss=Math.max(0,1-net.damage/base.damage,1-net.acc/base.acc,1-net.yield/base.yield);
      if(price<=money&&loss>.10&&type!==4&&r.cap!==1)return;
      if(mode===2&&net.acc<base.acc||mode===3&&net.damage<base.damage||mode===1&&net.yield<base.yield)return;
      const focus=mode===0?1:(mode-1===type||mode===4&&type===-1?5:.65);
      const weight=[7,2.4,3,6,7][type]||1.6;
      const impact=chance&&lv[483]?next.chance-base.chance:Math.max(0,gain)*100;
      const efficiency=1+Math.min(3,Math.max(0,Math.log10(money/price))*.5);
      const score=focus*weight/(1+loss*12)*(1+Math.min(2,impact))*(r.cap===1?2:1)*efficiency/(1+Math.min(4,price/Math.max(1,money)));
      out.push({i,r,type,score,price,money,from:s.levels[i],to:after.levels[i],before:bonus(s,i),after:bonus(after,i),
        unlock:path?s.paths[r.branch][s.levels[i]]:null,impact,cheap:s.cheap>0});
    });
    return out.sort((a,b)=>b.score-a.score||a.i-b.i);
  }
  function plan(original,D,lv,mode=0,steps=40,reserve=0){
    const s={...original,levels:original.levels.slice(),cash:original.cash.slice()};
    const queue=[],counts={};
    for(let n=0;n<steps;n++){
      const allowed=candidates(s,D,lv,mode).filter(x=>x.price<=x.money-original.cash[x.r.currency]*reserve/100);
      const priority=x=>x.score/(1+.08*(counts[x.i]||0));
      const best=allowed.sort((a,b)=>priority(b)-priority(a))[0];
      // Keep short runs together while the same upgrade is still competitive.
      const prev=queue.at(-1),repeat=allowed.find(x=>x.i===prev?.i);
      const row=repeat&&prev.to-prev.from<5&&priority(repeat)>=.80*priority(best)?repeat:best;
      if(!row)break;
      const before=stats(s,D,lv);
      s.cash[row.r.currency]-=row.price;
      counts[row.i]=(counts[row.i]||0)+1;
      s.total++;s.levels[row.i]++;s.cheap=Math.max(0,s.cheap-1);
      const last=queue.at(-1);
      if(last&&last.i===row.i&&row.type!==4&&last.cheap===row.cheap){
        last.price+=row.price;last.to++;last.after=row.after;
      }else queue.push(row);
      const current=queue.at(-1);
      current.left=s.cash[row.r.currency];
      current.start??=before;
      current.end=stats(s,D,lv);
    }
    const future=candidates(s,D,lv,mode);
    return {queue,s,future,missing:future.filter(x=>x.money<x.price)};
  }
  return {read,royalPoints,royalOrder,royalSteps,royalPlan,gearStats,stats,open,bonus,cost,plan,candidates,mapBonus,talent,roots};
})();
if(typeof module!=="undefined")module.exports=Master;
