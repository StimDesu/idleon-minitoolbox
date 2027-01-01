// Client rules: TrappingStuffs, TalentCalc(57), ActorEvents_481 ("s"), Refinery.
(function(root,factory){
  if(typeof module!=="undefined")module.exports=factory(require("./data"),require("./kits"),require("./talents"),require("../shared/profile"),require("../characters/impact"),require("../characters/cards"),require("../characters/skillxp"),require("../characters/harvest"));
  else root.TrapPlan=factory(TRAPS,TrapKits,TrapTalents,ToolboxProfile,Impact,CardsOptimizer,SkillXP,Harvest);
})(globalThis,(D,Kits,Talents,P,Impact,Cards,XP,H)=>{
  "use strict";
  const n=x=>Number.isFinite(+x)?+x:0, pct=x=>1+x/100;
  const keys=Object.keys(D.critters);
  const modes=D.rows.flatMap((rows,type)=>rows.map(([sec,q,b,rare],index)=>({
    type,index,sec,q,x:rare?1:b,r:rare?b:1,days:Math.ceil(sec/86400)
  })));
  const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
  function refinery(M){
    const {v,list,grid,lab,shiny}=M.world;
    const mastery=v("Rift",0)<40?0:Math.floor(sum(list("Tower").slice(0,27),n)/10);
    const speed=pct(M.vial("RefSpd")+M.salt(2)+M.fam(24)+M.sigil(10)+M.stamp("RefinerySpd")+
      shiny[15]+mastery+M.arcade(25)+grid(49))*(lab.nodes[2]?3:1)*pct(v("Spelunk",18,19)*D.legend);
    const seconds=[1,2].map(i=>Math.max(1,Math.ceil(900*4**i*25**(i-1)/speed/
      (i===2?pct(M.meal("PolyRefSpd")+grid(48)):1))));
    return D.refs.map(([i,key,base,salt])=>{
      const rank=v("Refinery",i+3,1),tab=Math.floor(i/3);
      return {key,salt,rank,tab,on:v("Refinery",i+3,3)===1&&rank>0,
        cost:base*Math.floor(rank**1.5),seconds:seconds[tab-1]};
    });
  }
  function load(raw,lang="en"){
    const save=P.parse(raw),players=P.players(save,lang);
    const cardState=Cards.read(save,players),engine=Impact.create({save,players,cardState});
    const heroes=[],stock={};
    const beginner=Math.max(0,...players.filter(p=>p.classId<6).map(p=>{
      const lv=P.decode(save["Lv0_"+p.index]);return n(lv[7])+n(lv[9])-100;
    }));
    for(const p of players){
      const metric=engine.forPlayer(p,"trapping");
      if(!metric)continue;
      const i=p.index,{base}=metric,M=base.model,w=M.world,{get,v,list}=w;
      const tool=get("EquipOrder_"+i,1,4),tier=D.tools[tool]?.[0]||0;
      const slots=Math.min(8,tier+(v("CauldronInfo",1,11)>.5?1:0));
      const mg=k=>v("OptLacc",99)>=25*(k+1)?D.mg[k]:0;
      const lv=v("Lv0_"+i,7);
      const quests=sum(Array.from({length:10},(_,j)=>j+2),j=>Math.max(0,v("QuestComplete_"+i,"Lord_of_the_Hunt"+j)));
      const flesh=v("Bubba",1,8);
      const bubba=Math.max(0,pct(20*([1,3,6,9].filter(j=>flesh>j).length+Math.max(0,flesh-11)))*
        (1+M.comp(51))*D.bubba*Math.ceil((v("Bubba",1,3)-1)/7));
      const crop=w.emporium(29)?Math.min(20,.1*w.crops*pct(M.grim(22)+w.exotic(40)+M.vault(79))):0;
      const compass=v("Compass",0,42);
      const qty=Math.floor(10+v("Tower",6)+quests+M.vial("CritterBASED")+M.sign("pctCritter")+
        mg(4)+mg(7)+(M.box("16c")+bubba)/10+w.shiny[23]+crop+compass);
      const bonus=pct(M.meal("Critter"))*pct(M.getbonus2(57)*beginner)*pct(M.arcade(23))*pct(M.vault(50));
      const xp=XP.prepare(save,i,"trapping",base,metric).evaluate(base);
      const shiny=pct(M.stamp("ShinyChance")+2*v("TaskZZ1",2,5))*Math.max(1,M.bubble("CritShiny"))*
        pct(M.vial("Shiny1")+M.vial("Shiny2"))*Math.max(1,M.tal(1,313))**(1+Math.floor(lv/10));
      const food=list("EquipOrder_"+i,2).slice(0,v("FoodSlO_"+i)||6).filter((id,j)=>
        id==="FoodTrapping1"&&v("EquipQTY_"+i,2,j)>0).length*D.food;
      const effect=food?H.modifiers(M,save,i,lv).foodEffect+n(base.cards[48])+n(base.sets[1])+n(base.gear["%_FOOD_EFFECT"]):0;
      const open=pct(food*pct(effect)+M.card(53)+mg(2)+mg(5)+M.arcade(13))/Math.round(1+M.prayer(3,1));
      // Superbits grant part of each unlocked prayer without its curse when no prayer is equipped.
      const passive=M.ch.prayers.length&&M.ch.prayers.every(id=>id===-1)&&(M.superBit(9)||M.superBit(39))&&v("PrayOwned",3)>0;
      const snitch=passive?Math.round(.2*(M.superBit(9)+M.superBit(39)+M.superBit(53))*D.snitch*
        Math.max(1,1+(v("PrayOwned",3)-1)/10)):M.prayer(3,0);
      const pack=Math.round((1+snitch)*pct(M.merit(4))*pct(D.menagerie*v("Menagerie",3,13)));
      const eagle=M.tal(1,310)||Math.max(...players.map(x=>M.tal(1,310,x.index)));
      const eagleXP=M.tal(2,310)||Math.max(...players.map(x=>M.tal(2,310,x.index)));
      const extra=M.vial("TrapOvision")+compass+M.set("DEMENTIA_SET")+w.palette(12);
      const rate=Math.max(50,eagle+extra),currentRate=Math.max(50,eagle+extra+v("Atoms",11)*v("OptLacc",363));
      heroes.push({...p,metric,extra,food,tool,tier,slots,lv,quests,eff:metric.before,qty,bonus,xp,shiny,open,pack,rate,currentRate,
        expRate:Math.max(40,Math.min(99,eagleXP)),placed:get("PldTraps_"+i)||[],accessible:XP.available(save,i,"trapping"),M});
    }
    if(!heroes.length)throw Error("profile");
    const {M}=heroes[0],{v,get}=M.world;
    const order=get("ChestOrder")||{};
    for(const i of Object.keys(order)){
      if(/^Critter\d+A?$/.test(order[i]))stock[order[i]]=(stock[order[i]]||0)+v("ChestQuantity",i);
    }
    const unlocked=keys.slice(0,Math.max(0,v("OptLacc",47)));
    const account={save,cardState,heroes,stock,unlocked,refs:refinery(M),v,get,drone:v("Tower",6),auto:v("Rift",0)>=5,
      days:v("OptLacc",363),atom:v("Atoms",11)};
    Kits.prepare(account);
    Talents.prepare(account);
    return account;
  }
  function award(q,x,r,c,days){
    const chance=Math.min(1,r*c.open/100);
    return {Q:Math.floor(Math.min(2e9,q*c.rate/100))/days,X:x*c.expRate/100/days,S:chance*c.pack/days,chance};
  }
  function score(key,mode,h,c){
    const d=D.critters[key],eff=h.eff;
    const gain=eff<d.threshold?0:Math.floor(100*(eff/(10*d.threshold))**.25);
    const q=h.bonus*h.qty*pct(gain)*mode.q;
    const x=(h.qty+.01)*(mode.x+.01)*d.xp*h.xp;
    const r=Math.max(.001,d.chance*mode.r*h.shiny);
    return {key,mode,h,...award(q>1e6?q:Math.floor(q),x,r,c,mode.days)};
  }
  function compare(goal){
    return (a,b)=>b[goal]-a[goal]||b.Q-a.Q||b.S-a.S||b.X-a.X||a.mode.sec-b.mode.sec;
  }
  function placed(account,c){
    const rows=[];
    for(const owner of account.heroes)for(let i=0;i<8;i++){
      const a=owner.placed[i];
      if(!a||!Object.hasOwn(D.critters,a[3])||a[6]<=50||a[0]<0)continue;
      const days=Math.ceil(a[6]/86400);
      rows.push({owner,slot:i+1,key:a[3],mode:{type:n(a[5]),sec:n(a[6]),days},left:Math.max(0,a[6]-a[2]),
        ...award(n(a[4]),n(a[7]),n(a[8]),{...c,rate:c.currentRate},days)});
    }
    return rows;
  }
  function plan(a,o={}){
    const hero=id=>a.heroes.find(h=>String(h.index)===String(id));
    const goal=["mix","ref","Q","S","X"].includes(o.goal)?o.goal:"mix",buffer=Math.max(0,n(o.buffer??15));
    const setter=hero(o.setter);
    const owners=a.heroes.filter(h=>!hero(o.owner)||hero(o.owner)===h);
    const setters=setter?[setter]:a.heroes;
    const preferred=o.xpOwner==null?a.heroes.find(h=>h.classId===4)||a.heroes.find(h=>[3,5].includes(h.classId)):hero(o.xpOwner);
    const focus=["mix","X"].includes(goal)&&owners.includes(preferred)?preferred:null;
    const prepare=(h,g,owner)=>{
      h=Talents.project(a,h,g,o);
      if(!o.kits)return h;
      const role=g==="X"?"X":"Q",kit=Kits.build(a,h,role);
      // A drone cannot borrow the owner's equipped trap and still use all their slots.
      return kit.donor!=null&&kit.donor===owner?.index?Kits.build(a,h,role,kit.donor):kit;
    };
    // Choose a single reset character. Evaluate capped shiny rewards for the requested species.
    const species=a.unlocked.includes(o.key)&&goal==="S"?[o.key]:a.unlocked;
    const pool=(a.drone?setters:owners).map(h=>prepare(h,goal==="S"?"S":"Q"));
    const rare=pool.flatMap(h=>modes.filter(m=>m.type<h.tier).map(m=>[h.shiny*m.r,m.days]));
    const collectors=hero(o.collector)?[hero(o.collector)]:a.heroes;
    const scores=collectors.map(h=>Talents.project(a,h,"open",o)).flatMap(h=>o.kits?Kits.build(a,h,"open"):[h]).map(h=>{
      const yields=species.map(key=>Math.max(0,...rare.map(([power,days])=>
        Math.min(1,D.critters[key].chance*power*h.open/100)*h.pack/days)));
      return {h,Q:h.rate,X:h.expRate,S:goal==="S"?Math.max(0,...yields):sum(yields,x=>x)};
    });
    const relative=(x,k)=>x[k]/(Math.max(...scores.map(s=>s[k]))||1);
    const utility=x=>goal==="mix"?2*relative(x,"Q")+2*relative(x,"X")+relative(x,"S"):x[goal==="ref"?"Q":goal];
    const who=scores.sort((x,y)=>utility(y)-utility(x)||y.Q-x.Q||y.X-x.X||y.S-x.S)[0].h;
    const c={...who,rate:n(o.rate)||who.rate,expRate:n(o.expRate)||who.expRate};
    if(n(o.rate))c.currentRate=c.rate+a.atom*a.days;
    const slots=[];
    for(const owner of owners)for(let slot=1;slot<=owner.slots;slot++)slots.push({owner,slot});
    slots.sort((a,b)=>Number(a.owner===focus)-Number(b.owner===focus)||a.slot-b.slot||a.owner.lv-b.owner.lv);
    const current=placed(a,{...c,open:hero(c.index).open,pack:hero(c.index).pack,expRate:n(o.expRate)||hero(c.index).expRate}).filter(r=>owners.includes(r.owner));
    const cache=new Map();
    function options(key,g,owner){
      const candidates=a.drone?setters:owner.accessible.includes(key)?[owner]:[];
      const conflict=o.kits&&candidates.some(h=>prepare(h,g).donor===owner.index);
      const id=[key,g,a.drone&&!conflict?"all":owner.index].join("/");
      if(!cache.has(id)){
        const pool=candidates.map(h=>prepare(h,g,owner));
        const rows=modes.map(mode=>pool.filter(h=>h.tier>mode.type)
          .map(h=>score(key,mode,h,c)).sort(compare(g))[0]).filter(Boolean).sort(compare(g));
        cache.set(id,rows);
      }
      return cache.get(id);
    }
    const rows=[],open=a.unlocked;
    const refs=a.refs.map(r=>{
      const seconds=n(o["sec"+r.tab])||r.seconds;
      const cycles=86400/seconds+n(o["extra"+r.tab]);
      const use=r.on?r.cost*cycles:0;
      const target=Math.ceil(use*pct(buffer)),stock=a.stock[r.key]||0;
      const now=sum(current.filter(t=>t.key===r.key),x=>x.Q);
      return {...r,seconds,cycles,use,target,stock,now,assigned:0};
    });
    function assign(slot,row,purpose){
      if(!row)return;
      rows.push({...slot,...row,purpose});
      slots.splice(slots.indexOf(slot),1);
    }
    const reserve=goal==="ref"||goal==="mix";
    if(reserve){
      // Service the shortest runway first. Prefer faster delivery when it costs no extra slot.
      const needs=refs.filter(r=>r.target&&open.includes(r.key)).sort((x,y)=>x.stock/x.use-y.stock/y.use);
      for(const r of needs){
        let left=r.target;
        while(slots.length&&left>0){
          const best=slots.map(s=>({s,list:options(r.key,"Q",s.owner)})).filter(x=>x.list[0]?.Q>0)
            .sort((x,y)=>Number(x.s.owner===focus)-Number(y.s.owner===focus)||y.list[0].Q-x.list[0].Q)[0];
          if(!best)break;
          const min=Math.ceil(left/best.list[0].Q);
          const fast=best.list.filter(x=>x.Q>0&&Math.ceil(left/x.Q)===min)
            .sort((x,y)=>x.mode.days-y.mode.days||compare("Q")(x,y))[0];
          const row=r.stock<r.use*best.list[0].mode.days?fast:best.list[0];
          assign(best.s,row,"ref");
          left-=row.Q;r.assigned++;
        }
      }
    }
    const counts={Q:{},S:{}};
    const priority=(key,g)=>{
      const item=key+(g==="S"?"A":""),uses=D.critters[key].uses[item];
      const vial=uses.vial?.[0],lv=vial==null?13:a.v("CauldronInfo",4,vial);
      const quest=(uses.quest||[]).some(id=>!a.v("QuestComplete_"+c.index,id));
      const weight=(lv===0?5:lv<13?2:1)+(quest?2:0)+(uses.bub?.length?1:0)+(!a.stock[item]?2:0);
      return weight/(1+(counts[g][key]||0));
    };
    let cursor=0;
    if(goal!=="ref"&&open.length){
      for(const s of [...slots]){
        const g=s.owner===focus?"X":goal==="mix"?["X","Q","S","X","Q"][cursor++%5]:goal;
        const species=open.includes(o.key)&&goal!=="mix"?[o.key]:open;
        const ranked=species.map(key=>options(key,g,s.owner)[0]).filter(Boolean);
        if(goal==="mix"&&g!=="X")ranked.sort((x,y)=>priority(y.key,g)-priority(x.key,g)||compare(g)(x,y));
        else ranked.sort(compare(g));
        const top=ranked[0];
        if(!top)continue;
        if(g!=="X")counts[g][top.key]=(counts[g][top.key]||0)+1;
        assign(s,top,g);
      }
    }
    for(const r of refs){
      const supply=rows.filter(t=>t.key===r.key&&t.Q>0);
      r.output=sum(supply,x=>x.Q);
      const period=Math.max(1,...supply.map(t=>t.mode.days));
      r.bridge=0;
      for(let day=1;day<=period;day++){
        const delivered=sum(supply,t=>Math.floor((day-1)/t.mode.days)*t.Q*t.mode.days);
        r.bridge=Math.max(r.bridge,Math.ceil(day*r.use-r.stock-delivered));
      }
    }
    rows.sort((a,b)=>a.owner.index-b.owner.index||a.slot-b.slot);
    const totals=list=>Object.fromEntries(["Q","S","X"].map(k=>[k,sum(list,t=>t[k])]));
    return {rows,refs,focus,free:slots.length,c,current,now:totals(current),total:totals(rows),options,owners};
  }
  return {load,plan,modes,score,compare,award,keys};
});
