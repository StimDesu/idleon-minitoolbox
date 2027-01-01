// A placement and a reset are sequential. Gear and food can be returned between them.
(function(root,factory){
  if(typeof module!=="undefined")module.exports=factory(require("./data"),require("../characters/gear"),
    require("../characters/cards"),require("../characters/skills"),require("../characters/skillxp"),
    require("../characters/harvest"),require("../characters/base").GM,require("../characters/gear-data"),
    require("../characters/fishing-data").extras,require("../characters/skills-data").toolGear);
  else root.TrapKits=factory(TRAPS,GearOptimizer,CardsOptimizer,Skills,SkillXP,Harvest,CharacterBase.GM,
    GEAR_DATA,FISHING_DATA.extras,SKILLS_DATA.toolGear);
})(globalThis,(D,Gear,Cards,Skills,XP,H,GM,gear,extras,tools)=>{
  "use strict";
  const n=x=>Number.isFinite(+x)?+x:0;
  const item=id=>gear.gear[id]||extras[id]||tools[id];
  const pct=x=>1+x/100;
  const part=q=>{const x=Math.log10(1+q);return .05*x*(1+x/2.14)};
  function foods(a,h){
    const choices={},M=h.M,w=M.world;
    const base=w.v("MaxCarryCap_"+h.index,"Foods")+M.vault(11)+
      1000*["bon_w","bon_x","bon_y"].reduce((q,k)=>q+w.v("BundlesReceived",k),0);
    const cap=Math.max(1,Math.floor(Math.min(2050000000,base*pct(25*w.v("GemItemsPurchased",58))*
      pct(M.stamp("AllCarryCap")+M.sign("CarryCap"))*pct(M.guild(2)+M.tal(1,634))*pct(M.comp(18))*
      pct(M.shrine(3))*Math.max(.4,1-M.prayer(4,1)/100)*pct(M.prayer(12,0)+M.bribe(23)+
        30*Number(w.list("companions").some(x=>x?.id===2&&x.level>=2))))));
    function add(id,qty,owner,index,worn=false){
      if(!["FoodG5","FoodG9","FoodTrapping1"].includes(id)||qty<=0)return;
      if(id==="FoodTrapping1")qty=1;
      else if(!worn||owner!==h.index)qty=Math.min(qty,cap);
      if(choices[id]?.qty>=qty)return;
      choices[id]={id,qty,source:{owner,index,worn}};
    }
    const ids=[h,...a.heroes.filter(x=>x!==h)];
    function scan(list,count,owner,worn){
      for(const i of Object.keys(list||{}))if(i!=="length")add(list[i],n(count?.[i]),owner,+i,worn);
    }
    for(const x of ids){
      scan(w.get("EquipOrder_"+x.index,2),w.get("EquipQTY_"+x.index,2),x.index,true);
      if(x===h)scan(w.get("ChestOrder"),w.get("ChestQuantity"),-1,false);
      scan(w.get("InventoryOrder_"+x.index),w.get("ItemQTY_"+x.index),x.index,false);
    }
    return choices;
  }
  function prayer(h,ids,id,side){
    const lv=h.M.world.v("PrayOwned",id);
    if(!lv)return 0;
    const passive=!ids.length&&(h.M.superBit(9)||h.M.superBit(39));
    const scale=ids.includes(id)?1:passive&&!side&&id!==5?.2*(h.M.superBit(9)+h.M.superBit(39)+h.M.superBit(53)):0;
    return Math.round(D.prayers[id][1+side]*Math.max(1,1+(lv-1)/10)*scale);
  }
  function combos(a,h,role){
    const available=(role==="open"?[3]:[1,2,17]).filter(k=>a.v("PrayOwned",k)>0);
    const combos=[[]];
    for(const id of available)for(const set of combos.slice())if(set.length<a.prayerSlots)combos.push([...set,id]);
    return combos;
  }
  function model(a,h,role){
    const m=h.metric,M=h.M,{base}=m;
    const collector=role==="open",choices=foods(a,h),capacity=a.v("FoodSlO_"+h.index)||1;
    const food=(collector?["FoodTrapping1"]:role==="X"?["FoodG5","FoodG9"]:["FoodG9","FoodG5"])
      .map(k=>choices[k]).filter(Boolean).slice(0,capacity);
    const delta=key=>{
      const id=key==="SkillExp"?"FoodG5":"FoodG9";
      const chosen=food.find(f=>f.id===id);
      const eq=M.world.get("EquipOrder_"+h.index,2)||{};
      const slot=Object.keys(eq).find(j=>eq[j]===id)??-1;
      return (part(chosen?.qty||0)-part(M.world.v("EquipQTY_"+h.index,2,slot)))*GM.gfood[id][1]*M.gfoodMult();
    };
    const effect=H.modifiers(M,a.save,h.index,h.lv).foodEffect;
    const open=s=>pct((food.length?D.food:0)*pct(effect+n(s.gear["%_FOOD_EFFECT"])+n(s.cards[48])+n(s.sets[1]))+
      n(s.cards[53])+D.mg[2]*(M.ola(99)>=75)+D.mg[5]*(M.ola(99)>=150)+M.arcade(13));
    const all=collector?0:delta("AllStatz"),ham=collector?0:delta("SkillExp");
    const factor=pct(M.set("SECRET_SET")+50*M.comp(174))/100/Math.max(.0001,M.gfoodMult());
    const project=(eq,cards,sets)=>m.project(eq,cards,sets,all*(1+factor*(n(eq.gear["%_GOLD_FOOD_EFFECT"])-n(base.gear["%_GOLD_FOOD_EFFECT"]))));
    const relevant=collector?[48,53]:role==="X"?[50,58]:[5,7,9,24,27,30,57,82,84,98];
    const variants=combos(a,h,role).map(ids=>{
      const model=Object.create(M);
      model.prayer=(id,side)=>prayer(h,ids,id,side);
      model.gfood=k=>M.gfood(k)+(k==="SkillExp"?ham:k==="AllStatz"?all:0);
      if(collector){
        const pack=Math.round((1+model.prayer(3,0))*pct(M.merit(4))*pct(D.menagerie*a.v("Menagerie",3,13)));
        return {ids,pack,open:s=>open(s)/Math.round(1+model.prayer(3,1)),evaluate:open};
      }
      const b={...base,model},save=Object.create(a.save);
      // Supply the prayer scenario explicitly, including the empty-superbit case.
      save["Prayers_"+h.index]=[];
      const eff=Skills.prepare(save,h,"trapping",b);
      const xp=XP.prepare(save,h.index,"trapping",b,eff);
      return {ids,eff,xp,evaluate:role==="X"?xp.evaluate:eff.evaluate};
    });
    const pick=s=>variants.reduce((x,y)=>y.evaluate(s)>x.evaluate(s)?y:x);
    const evaluate=s=>pick(s).evaluate(s);
    const start=evaluate(project(m.loadout([])));
    const metric={...m,project,relevant,training:true,primary:true,evaluate,
      compare(rows,cards,sets){
        const after=evaluate(project(m.loadout(rows),cards,sets));
        const tool=rows.find(r=>r.slot===20)?.item.id;
        const unlock=tool?Math.max(0,(D.tools[tool]?.[0]||0)-h.tier):0;
        return {after,before:start,percent:100*(after/start-1)+unlock*10000};
      }};
    return {food,variants,pick,metric};
  }
  function build(a,h,role,ban){
    const cache=a.kitCache,key=[h.index,h.talentKey,role,ban].join("/");
    if(cache.has(key))return cache.get(key);
    const {food,variants,pick,metric}=model(a,h,role);
    const hold=new Set();
    if(ban!=null)hold.add(ban+"-20");
    if(role==="open")hold.add(h.index+"-20");
    const context={save:a.save,players:a.heroes,selected:[h.index],activities:{[h.index]:"trapping"},
      ownedOnly:true,engine:{forPlayer:()=>metric}};
    const rows=Gear.optimize(context,{minGain:0,replaceSpecial:true,hold}).rows.filter(r=>r.item!==r.current);
    const player=a.cardState?.chars.find(p=>p.i===h.index);
    const deck=player&&Cards.plan(a.cardState,player,"trapping",metric,rows);
    const s=metric.project(metric.loadout(rows),deck?.plannedCards,deck?.plannedSet);
    function result(v){
      const kit={role,rows,deck,food,prayers:v.ids};
      if(role==="open")return {...h,kit,open:v.open(s),pack:v.pack};
      const tool=s.toolId||h.tool;
      const source=rows.find(r=>r.slot===20)?.item.source;
      const donor=source?.worn?source.owner:null;
      return {...h,kit,tool,tier:D.tools[tool]?.[0]||0,donor,eff:v.eff.evaluate(s),xp:v.xp.evaluate(s)};
    }
    const out=role==="open"?variants.map(result):result(pick(s));
    cache.set(key,out);
    return out;
  }
  function prepare(a){
    const level=Math.max(0,...a.heroes.filter(x=>[32,34,35].includes(x.classId)).map(x=>x.level));
    a.prayerSlots=Math.max(D.prayerLevels.filter(x=>x<=level).length+a.v("GemItemsPurchased",114),
      ...a.heroes.map(h=>h.M.ch.prayers.filter(id=>id>=0).length));
    a.kitCache=new Map();
  }
  return {prepare,build,item,prayer};
});
