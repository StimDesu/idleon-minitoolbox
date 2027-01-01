// Build a snapshot once. Candidate equipment, card decks and sets never mutate it.
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports)
    module.exports = factory(require("./base"),require("../library/src/core"),require("./combat"),require("./skills"),require("./bonuses"),require("./skillxp"));
  else root.Impact = factory(CharacterBase, Library, Combat, Skills, CharacterBonuses, SkillXP);
})(globalThis, (data, library, combat, skills, bonuses, training) => {
  "use strict";
  const {GM,f5}=data;
  const n=x=>Number.isFinite(+x)?+x:0;
  const parse=x=>{if(typeof x==="string"){try{return JSON.parse(x)}catch{}}return x};
  const names=["STR","AGI","WIS","LUK"];
  const add=(o,k,x)=>{if(x && k && k!=="0" && k!=="__proto__")o[k]=n(o[k])+x};
  const sum=group=>group.terms.reduce((s,t)=>s+n(t[2]),0);
  const primary=new Set(["fight","afk","mining","chopping","fishing","catching","trapping","worship","cooking","lab","spelunking"]);
  const secondaryKinds={
    accuracy:["Меткость","Accuracy"],defence:["Защита","Defence"],drop:["Дроп ×","Drop ×"],
    classxp:["Опыт класса ×","Class EXP ×"],money:["Монеты ×","Coins ×"],afkrate:["АФК-бой ×","Fight AFK ×"],
    skillxp:["Опыт навыков ×","Skill EXP ×"]
  };
  const labels={...secondaryKinds,xpRate:["Опыт/ч","EXP/h"],xpHour:["Опыт/ч АФК","AFK EXP/h"],xpAction:["Опыт за действие ×","EXP per action ×"],damage:["Макс. удар","Max hit"],skill:["Эффективность","Efficiency"],divinity:["Опыт/ч при сборе","EXP/h on claim"]};
  const label=(m,ru)=>labels[m.kind][ru?0:1];
  function format(x,ru){
    const digits=Math.floor(Math.log10(Math.abs(x))/3);
    if(digits>4)return x.toExponential(4).replace("e+","e").replace(".",ru?",":".");
    const scale=digits>=2?digits:0;
    return (x/1000**scale).toLocaleString(ru?"ru":"en",{maximumFractionDigits:scale?3:Math.abs(x)>100?1:4})+
      ["","","M","B","T"][scale];
  }
  const percent=(x,ru)=>(x>0?"+":"")+(Math.abs(x)<.001 && x!==0?x.toPrecision(2).replace(".",ru?",":"."):x.toLocaleString(ru?"ru":"en",{maximumFractionDigits:3}))+"%";
  const summary=(r,ru)=>format(r.before,ru)+" → "+format(r.after,ru)+" ("+percent(r.percent,ru)+")";
  function talents(M,book){
    const c=book?.chars.find(p=>p.i===M.n), points=c?.points[0] || M.ch.sl;
    const levels={};
    const symbols=[149,374,539].reduce((a,k)=>a+library.symbol(n(points[k])),0);
    const at=(k,...indices)=>n(indices.reduce((x,i)=>parse(x?.[i]),M.A(k)));
    const minor=c && bonuses.god(M,1) ?
      Math.ceil(15*M.skill(14)/(60+M.skill(14))*(1+Math.round(M.ola(430))/100)*Math.max(1,M.bubble("Y2ACTIVE"))):0;
    const common=c ? Math.floor(M.set("KATTLEKRUK_SET")+c.base+book.slug+symbols+minor) : 0;
    const superLevel=50+10*at("Spelunk",18,7)+at("Spelunk",45,5);
    const oldBest=M.getbonus2, best=new Map();
    M.getbonus2=id=>{
      if(!c||id<100||!GM.tal[id])return oldBest(id);
      if(!best.has(id)){
        const [x,y,curve]=GM.tal[id];
        const max=Math.max(0,...book.chars.map(hero=>{
          const lv=n(hero.points[0]?.[id]);
          return lv>0?lv+library.talentBonus(hero,id,common,hero.super.some(preset=>preset.includes(id))?superLevel:0):0;
        }));
        best.set(id,max?f5(curve,x,y,max):0);
      }
      return best.get(id);
    };
    for(const [key,v] of Object.entries(points)){
      if(!(n(v)>0) || !/^\d+$/.test(key)) continue;
      levels[key]=n(v)+(c?library.talentBonus(c,+key,common,c.super[c.active].includes(+key)?superLevel:0):0);
    }
    const original=M.tal;
    if(c)M.tal=(w,id,index)=>{
      if(index!=null)return original(w,id,index);
      const curve=GM.tal[id], o=w===1?0:3;
      return levels[id] && curve ? f5(curve[o+2],curve[o],curve[o+1],levels[id]) : 0;
    };
    return levels;
  }

  function equipment(M,source){
    const gear={},other={},kla=M.A("KLA_"+M.n);
    let weaponPower=0;
    function consume([ids,mods],kind,limit=ids.length){
      ids.slice(0,limit).forEach((id,slot)=>{
        if(!id || id==="Blank" || String(id).startsWith("ObolLocked"))return;
        const gate=kind===0 && ({8:50,12:100,10:250,14:250})[slot];
        if(gate && +parse(kla?.[gate])?.[0]<=0)return;
        const def=GM.gear[id] || {}, u=parse(mods?.[slot]) || {};
        for(const k of [...names,"Weapon_Power","Defence","Speed"]){
          if(kind===1 && k==="Weapon_Power")continue;
          const v=n(def[k])+n(u[k]);
          add(gear,k,v);
          if(kind===2)add(other,k,v);
          if(kind===0 && slot===1 && k==="Weapon_Power")weaponPower=v;
        }
        const chip=kind===0 && ({3:"pend",9:"key1",10:"troph"})[slot];
        for(const q of ["UQ1","UQ2"]){
          const key=u[q+"txt"] && u[q+"txt"]!=="0" ? u[q+"txt"] : def[q+"txt"];
          add(gear,key,(n(def[q+"val"])+n(u[q+"val"]))*(chip && M.chip(chip)?2:1));
        }
      });
    }
    consume(M.ch.worn[0],0,16);consume(M.ch.worn[1],1,8);
    consume(M.ch.worn[2],2);consume(source.family,2);
    M.gearStat=k=>n(gear[k])-n(other[k]);
    M.obolStat=k=>n(other[k]);
    M.etc=i=>n(gear[GM.idEtc[i]]);
    return {gear,weaponPower};
  }

  function collection(state,i){
    const deck=state?.chars.find(c=>c.index===i)?.deck;
    const passive={};
    const bonus=(card,dbl)=>Math.min(card.stat===47?20:Infinity,card.value*(dbl?2:1)*state.multiplier);
    for(const card of state?.passive.values() || []) add(passive,card.stat,bonus(card,false));
    function fromDeck(ids){
      const cards={...passive},used=new Set();
      ids.forEach((id,index)=>{
        const c=state?.pool.get(id);
        if(!c || used.has(id) || state.passive.has(id))return;
        used.add(id);
        add(cards,c.stat,bonus(c,deck.doubles.includes(index)));
      });
      return cards;
    }
    const current=state?.sets[deck?.current];
    return {fromDeck,cards:fromDeck(deck?.equipped||[]),sets:current?{[current.id]:current.value}:{}};
  }

  function accountBonuses(M){
    const sigils=parse(M.A("CauldronP2W")?.[4]), sigil=M.sigil;
    M.sigil=id=>sigils?.[1+2*id]==null?0:sigil(id);
    const buffs=new Set(Object.values(M.A("BuffsActive_"+M.n)||{}).map(v=>n(parse(v)?.[0])));
    M.buff=(id,w=1)=>buffs.has(id)?M.tal(w,id):0;
    const at=(k,...indices)=>n(indices.reduce((x,i)=>parse(x?.[i]),M.A(k)));
    const table=data.books.summon, wins=Array(32).fill(0);
    for(const id of Object.values(parse(M.A("Summon")?.[1])||{})){
      const j=table.name.indexOf(id);
      if(j>=0 && !String(id).startsWith("rift") && +table.bonus[j]>0)
        wins[+table.bonus[j]-1]+=n(table.val[j]);
    }
    for(let j=0;j<Math.min(1e5,M.ola(319));j++){
      const k=n(table.endBonus[j%40])-1;
      if(k>=0)wins[k]+=n(table.endVal[j%40]);
    }
    const emperor=bonuses.emperor(M,at);
    const mult=3.5*(1+M.pristine(8)/100)*(1+at("GemItemsPurchased",11)/10)*
      (1+(25*at("Sailing",3,32)+Math.min(10,at("TaskZZ2",5,4))+M.ach(379)+M.ach(373)+wins[31]+emperor+50*at("BundlesReceived","ban_i")+M.set("GODSHARD_SET"))/100);
    M.win=i=>wins[i]*([20,22,24,31].includes(i)?1:i>=20?mult/3.5:mult);
    const friends=1+2*at("Spelunk",18,26),owl=M.owl;
    M.owl=k=>owl(k)*friends;
    const feather=M.ola(279);
    const rooBonus=50*[1,3,6,8,11].filter(i=>feather>i).length+25*Math.max(0,feather-12);
    M.roo=k=>[3,3,5,2,2,.5,3][k]*friends*(1+M.comp(51))*(1+rooBonus/100)*Math.max(0,Math.ceil((M.ola(271)-k)/7));
    return 15*M.comp(0)*Math.floor(at("Holes",6,0))+10*at("Sailing",3,28)+M.win(18);
  }

  function snapshot(source,book,player,state,baseline){
    const i=player.index, {model:M,statFormula,secondary}=data.forPlayer(source,i);
    const companion=M.comp;
    M.comp=id=>id===0 && M.skill(14)<2?0:companion(id);
    const set=M.set,shimmer=Math.min(10,1+n(parse(M.A("Sailing")?.[3])?.[31]));
    M.set=k=>set(k)*shimmer;
    const levels=talents(M,book), eq=equipment(M,source), deck=collection(state,i);
    if(state){
      const original=M.cardLv;
      M.card=k=>n(deck.cards[k]);
      M.cardLv=id=>(state.pool.get(id)||state.passive.get(id))?.lv ?? original(id);
    }
    const extraPercent=accountBonuses(M)+bonuses.apply(M,source,state);
    const saved=M.A("PVStatList_"+i), stats={}, gear=eq.gear, cards=deck.cards;
    const gold=M.gfoodMult(), goldSlope=gold?M.gfood("AllStatz")/gold*(1+(M.set("SECRET_SET")+50*M.comp(174))/100)/100:0;
    // TotalStats: equipment multiplier, flat effects, percent group, post-percent additions.
    // Keep the save's total when available. Resolve its unexplained flat remainder at
    // the current multiplier so an unchanged loadout reproduces PVStatList exactly.
    const rawStats={};
    const scales=names.map((key,j)=>{
      const {groups}=statFormula(key);
      const [flat,percent,after]=groups.map(sum);
      const mult=Math.max(.01,1+(percent+Math.floor(10*extraPercent)/10)/100);
      rawStats[key]=flat*mult+after;
      const change=baseline?Math.floor(rawStats[key])-Math.floor(baseline[key]):0;
      const current=n(saved?.[j])>0 ? Math.max(0,n(saved[j])+change) : Math.max(0,Math.floor(rawStats[key]));
      stats[key]=current;
      const direct=1+(M.tal(1,[96,276,456,21][j])+M.stamp("Pct"+key))/100;
      const base=n(saved?.[j])>0 ? (current-after)/mult : flat;
      const id=[9,7,5,2][j];
      const unique="_"+key, pct="%_"+key;
      return (g,c,all)=>{
        const diff=direct*(n(g[key])-n(gear[key]))+n(g[unique])-n(gear[unique])+n(c[id])-n(cards[id]);
        const change=n(g[pct])-n(gear[pct])+all;
        if(!diff && !change)return current;
        return Math.max(0,Math.floor((base+diff)*(mult+change/100)+after+1e-8));
      };
    });
    const base={stats,secondary,model:M,talents:levels,...eq,cards,sets:deck.sets};
    const doubled={3:M.chip("pend"),9:M.chip("key1"),10:M.chip("troph")};
    function change(g,slot,values,sign){
      for(const [k,v] of Object.entries(values))
        add(g,k,v*sign*(doubled[slot] && /^[_%]/.test(k)?2:1));
    }
    function loadout(rows=[],stones=true){
      if(!rows.length)return eq;
      const g={...gear};
      let wp=eq.weaponPower,toolSpeed,toolDelta,toolId;
      for(const {slot,current,item,stone} of rows){
        if(item && current!==item){
          if(slot>=16&&slot<22){
            toolId=item.id;
            toolSpeed=n(item.values.Speed);
            toolDelta=n(item.values.Weapon_Power)-n(current.values.Weapon_Power);
            for(const [part,sign] of [[current,-1],[item,1]]){
              for(const [key,value] of Object.entries(part.values)){
                if(key!=="Weapon_Power")add(g,key,value*sign);
              }
            }
          }else{
            change(g,slot,current.values,-1);change(g,slot,item.values,1);
          }
          if(slot===1)wp=n(item.values.Weapon_Power);
        }
        if(stones && stone){
          change(g,slot,stone.effect,stone.hits);
          if(stone.random)for(const k of names)add(g,k,stone.random*stone.hits/4);
          if(slot===1)wp+=n(stone.effect.Weapon_Power)*stone.hits;
        }
      }
      return {gear:g,weaponPower:wp,toolDelta,toolSpeed,toolId};
    }
    function project(eq,c=cards,sets=deck.sets,foodAll=0){
      const g=eq.gear, all=n(g["%_ALL_STATS"])-n(gear["%_ALL_STATS"])+
        (Math.floor(10*(n(c[82])+foodAll+goldSlope*(n(g["%_GOLD_FOOD_EFFECT"])-n(gear["%_GOLD_FOOD_EFFECT"])))+1e-8)-Math.floor(10*n(cards[82])+1e-8))/10;
      const stats={};
      for(let j=0;j<4;j++)stats[names[j]]=scales[j](g,c,all);
      return {gear:g,weaponPower:eq.weaponPower,toolDelta:eq.toolDelta,toolSpeed:eq.toolSpeed,toolId:eq.toolId,stats,cards:c,sets,model:M,talents:levels};
    }
    return {base,rawStats,project,loadout,secondary,fromDeck:deck.fromDeck,saved:!!n(saved?.[0])};
  }

  function create(context){
    const save=parse(context.save?.data)||context.save||{};
    const state=context.cardState;
    const cache=new Map(), metrics=new Map();
    if(!save.Lv0_0)return {forPlayer:()=>null};
    const source=data.parseSave(JSON.stringify(save));
    const read=source.A, values=new Map();
    source.A=k=>{
      if(!values.has(k))values.set(k,read(k));
      return values.get(k);
    };
    let book;
    try{book=library.read(save,data.books)}catch{/* Partial profiles can omit talent books. */}
    function forPlayer(player,activity){
      const i=player.index,key=i+"-"+activity;
      if(metrics.has(key))return metrics.get(key);
      if(!source.chars[i])return null;
      if(!cache.has(i))cache.set(i,snapshot(source,book,player,state,context.statBaselines?.[i]));
      const snap=cache.get(i),{base,loadout,project,fromDeck}=snap;
      if(activity==="dungeon")return null;
      const other=activity==="crystal"?"drop":Object.hasOwn(secondaryKinds,activity)?activity:null;
      const skill=skills.prepare(save,player,activity,base);
      const setting=context.training?.[i];
      const train=skill && Object.hasOwn(training.ids,activity) && setting?.skill===activity && setting.xp;
      let xp=null;
      if(train){
        const measured=n(context.observed?.get(i+"-"+activity));
        const rawEff=skill.evaluate(base);
        const scale=measured>skill.offset&&rawEff>skill.offset?(measured-skill.offset)/(rawEff-skill.offset):1;
        const model=scale===1?skill:{...skill,evaluate:s=>skill.offset+(skill.evaluate(s)-skill.offset)*scale};
        xp=training.prepare(save,i,activity,base,model,setting.target);
      }
      const formula=xp || (other?{evaluate:s=>snap.secondary(other,s)}:skill || combat.prepare(save,player,"fight",base));
      if(!formula)return null;
      const raw=formula.evaluate(base),offset=n(formula.offset);
      if(!(raw>0) || !Number.isFinite(raw))return null;
      const kind=xp?.kind || other || (activity==="divinity"?"divinity":skill?"skill":"damage");
      const anchor=i+"-"+(xp?activity+"-xp-"+xp.target:other || (skill?activity:"fight")), observed=n(context.observed?.get(anchor));
      const factor=observed>offset && raw>offset ? (observed-offset)/(raw-offset) : 1;
      const before=offset+(raw-offset)*factor;
      const evaluate=s=>offset+(formula.evaluate(s)-offset)*factor;
      function compare(rows=[],cards,sets,stones=true){
        const after=evaluate(project(loadout(rows,stones),cards,sets));
        return {before,after,delta:after-before,percent:100*(after-before)/before};
      }
      const m={...snap,raw,anchor,observed,before,offset,kind,activity,compare,evaluate,
        ranking:xp?.rank,training:!!xp,relevant:xp?.relevant,target:xp?.target,primary:primary.has(activity)||!!skill||Object.hasOwn(secondaryKinds,activity),explain:formula.explain};
      metrics.set(key,m);
      return m;
    }
    return {forPlayer(player,activity){
      try{return forPlayer(player,activity)}catch(error){
        console.warn("Could not model character",player.index,activity,error.message);
        return null;
      }
    }};
  }
  function parseAmount(value){
    const text=String(value).trim().replace(/\s+/g,"").replace(",",".");
    const match=/^(\d+\.?\d*|\.\d+)(e[+-]?\d+|[kmbt])?$/i.exec(text);
    if(!match)return 0;
    const suffix=match[2]?.toLowerCase();
    const unit=({k:1e3,m:1e6,b:1e9,t:1e12})[suffix];
    return n(unit?Number(match[1])*unit:text);
  }
  return {create,collection,format,label,summary,percent,parseAmount};
});
