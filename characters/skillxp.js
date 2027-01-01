// N.js SkillStats, skillstats2, ChanceToHarvest, HourlyKillRate and AFK claim.
// The selected resource stays fixed across gear and deck comparisons.
(function(root,factory){
  if(typeof module!=="undefined"&&module.exports)
    module.exports=factory(require("./skills-data"),require("./fishing-data"),require("./harvest"));
  else root.SkillXP=factory(SKILLS_DATA,FISHING_DATA,Harvest);
})(globalThis,(data,fish,H)=>{
  "use strict";
  const ids={mining:1,chopping:3,fishing:4,catching:6,trapping:7,worship:9,cooking:10,lab:12,spelunking:19};
  const types={mining:"MINING",chopping:"CHOPPIN",catching:"CATCHING",spelunking:"SPELUNKING"};
  const n=x=>Number.isFinite(+x)?Number(x):0,pct=x=>1+x/100;
  const parse=x=>{if(typeof x==="string")try{return JSON.parse(x)}catch{}return x};
  const at=(obj,...keys)=>keys.reduce((a,k)=>parse(a?.[k]),obj);
  const mastery=(e,def)=>e/def<.25?0:Math.min(1,1.512*(e/def-.0763)/(e/def+5));
  function targets(skill,ru){
    if(skill==="fishing")return H.spots.flatMap((list,k)=>list.map(([name],j)=>{
      const side=k===0?[0,2,0,1,2][j]:j;
      return [k+"-"+j,name+(list.length===1?"":" · "+(ru?["слева","центр","справа"]:["left","middle","right"])[side])];
    }));
    return Object.entries(data.nodes).filter(([,row])=>row[0]===types[skill]).map(([key,row])=>[key,row[1]]);
  }
  function selected(save,i,skill,choice){
    const choices=targets(skill),last=parse(save["AFKtarget_"+i]);
    if(!choices.length)return "";
    if(choices.some(([key])=>key===choice))return choice;
    if(skill==="fishing"){
      const k=["FishSmall","FishMed","FishBig","FishEquinox","MotherlodeFISH"].indexOf(last);
      return Math.max(k,0)+"-0";
    }
    return choices.find(([key])=>key===last)?.[0]||choices[0][0];
  }
  function prepare(save,i,skill,base,efficiency,choice){
    const id=ids[skill],M=base.model;
    const v=(key,...args)=>n(M[key]?.(...args)),tal=t=>v("tal",1,t),box=k=>v("box",k);
    const bubble=k=>v("bubble",k),stamp=k=>v("stamp",k),level=k=>n(at(save,"Lv0_"+i,k));
    const a=(...path)=>n(at(save,...path)),lv=level(id);
    const total=Array(20).fill(0);
    for(let j=0;j<32&&save["Lv0_"+j];j++)for(let k=1;k<20;k++)total[k]+=a("Lv0_"+j,k);
    const rift=a("Rift",0)>=15;
    const rank=25*(rift&&total[id]>=150);
    const allRift=14+(rift?total.slice(1,19).reduce((s,x)=>s+10*(x>=400)+25*(x>=1000),0):0);
    const world=M.world,mod=H.modifiers(M,save,i,lv);
    const common=v("sign","SkillEXP")+2*v("cardLv","springEvent2")+5*v("cardLv","w5a4")+v("arcade",18)
      +v("shrine",5)+v("statue",17)+v("prayer",2,0)+v("prayer",17,0)-v("prayer",1,1)-v("prayer",9,1)
      +v("buff",40,1)+v("salt",3)+box("20c")+10*v("ach",283)+25*v("ach",284)+10*v("ach",294)+15*v("ach",359)
      +allRift+n(world?.shiny[2])+v("comp",9)+v("win",12)+v("guild",14)+v("owl",3)+v("set","CHIZOAR_SET");
    const global=pct(v("merit",10))*(1+v("comp",32));
    const double=bubble("DubEXP")+v("bribe",7)+v("guild",15)+box("14a")+15*v("superBit",10);
    const goldMult=v("gfoodMult");
    const slope=goldMult?pct(v("set","SECRET_SET")+50*v("comp",174))/100/goldMult:0;
    const goldXP=v("gfood","SkillExp"),goldAFK=v("gfood","AllAFK"),goldCave=v("gfood","SpelunkEXPz");
    const prowess=Math.max(0,Math.min(.1,(bubble("ProwessMulti")-1)/10+.001*v("sign","SkillProw")+.0005*v("meal","Sprow")));
    const target=selected(save,i,skill,choice),node=data.nodes[target];
    const hard=skill==="mining"&&/^Ore\d+$/.test(target);
    const manual=skill==="trapping"||skill==="worship";
    const [group,spot]=target.split("-").map(Number);
    const kit=skill==="fishing"?H.tackle(...fish.kits.map((list,j)=>{
      const x=a("PVFishingToolkit_"+i,j);return list[x]?x:0;
    })):null;
    const req=kit?fish.pools[group].req.slice():null;
    if(group===4)req[2]=500000*1.8**(1+a("Holes",11,7))+200;
    const slot={mining:0,chopping:1,fishing:2,catching:3}[skill];
    const tool=n(data.speeds[at(save,"EquipOrder_"+i,1,slot)]);
    const speedStat={mining:34,chopping:37,catching:75,fishing:45}[skill];
    let food=kit?mod.food:0;
    const effect={mining:"MiningSpeedBoosts",chopping:"ChoppinSpeedBoosts",catching:"CatchingSpeedBoosts"}[skill];
    if(effect)for(let k=0;k<Math.min(16,a("FoodSlO_"+i)||6);k++){
      const boost=data.boosts[at(save,"EquipOrder_"+i,2,k)];
      if(boost?.[0]===effect&&a("EquipQTY_"+i,2,k)>0)food+=boost[1];
    }
    const delay=5.7-.9*Math.sqrt(lv)/(Math.sqrt(lv)+250)-.6*lv/(lv+40)
      +(tool<3&&!hard?(4-tool)**2.2:-.2*tool**1.3);
    const chapter=(k,x,y)=>x*a("Spelunk",8,k)/(a("Spelunk",8,k)+y)*pct(30*a("Sailing",3,35));
    const speedBase=mod.speed+(skill==="catching"&&tool<3?5*v("ach",113):0)
      +(skill==="spelunking"?v("vial","7spelunkspd")+chapter(2,30,2000)+v("getbonus2",237):0);
    const minFish=bubble("MinFishEXP")*(lv<level(id===1?4:1)?2:1);
    let fixed=rank+v("maestro",42,id-1)+tal(75),mult=global,afk=mod.common;
    const fund=k=>data.fund.reduce((s,[kind,value],j)=>s+(kind===k&&a("ResFund",0,j)===1?value:0),0);
    switch(skill){
      case "mining":
        fixed+=tal(104)+stamp("MinExp")+minFish+v("arcade",3)+v("ach",27);
        mult*=pct(fund(6))*pct(v("arcade",74))*pct(a("DailyGift",0,1));
        for(const [k,x] of [[2,.8],[5,1.5],[8,2.5],[10,3],[12,5]])mult*=1+x*v("cardLv","Ore"+k);
        for(const k of [0,2,4])mult*=pct(data.ore[k]*a("Research",20,5*k));
        afk+=tal(89)+box("MinAFK")+bubble("MinFshAFK")+fund(7)+a("DailyGift",0,3);
        break;
      case "chopping":
        fixed+=tal(464)+stamp("ChopExp")+bubble("ChopAlchEXP")+v("ach",4);
        afk+=tal(449)+box("ChopAFK")+bubble("ChoppinAFK");break;
      case "fishing":
        fixed+=tal(117)+tal(104)+minFish+stamp("FishExp")+v("arcade",4)+v("ach",117)+25*v("bribe",29)+v("roo",2)+v("vault",30);
        afk=mod.afk;break;
      case "catching":
        fixed+=tal(265)+tal(297)+stamp("CatchExp")+v("arcade",9)+v("ach",107)+v("vault",29);
        afk+=tal(298)+box("CatchAFK")+bubble("CatchinAFK");break;
      case "trapping":
        fixed+=tal(312)+stamp("TrappingExp")+tal(265)+box("16b")+5*(v("ola",99)>=25)+5*(v("ola",99)>=100)+v("arcade",14);break;
      case "worship":fixed+=lv/3+tal(477)+tal(464)+v("sign","WorshExp");break;
      case "cooking":
        fixed+=v("meal","CookExp")+box("19b")+tal(104)+v("statue",20)+efficiency.chow-tal(75);
        mult*=pct(v("vault",60));afk+=tal(89)+tal(147);break;
      case "lab":
        fixed=rank+box("15b")+v("chipVal","labexp")+tal(538)+n(world?.lab.gems[2])+v("meal","Lexp")
          +stamp("LabExp")+v("vial","LabXP")+bubble("LabXpACTIVE")+v("sigil",19)+v("sign","60")
          +v("arcade",29)+v("vault",55)+v("set","MAGMA_SET")+n(world?.palette(27));
        mult*=(1+v("comp",16))*pct(n(world?.rogue(43)));break;
      case "spelunking":
        fixed=rank+n(world?.exotic(47))+chapter(5,30,500)+chapter(13,50,600)+chapter(24,80,1000);
        mult*=pct(v("arcade",56))*Math.max(1,v("getbonus2",236))*pct(Math.min(100,v("set","PREHISTORIC_SET")));
        afk=50+v("comp",28)+v("vial","7skillw7afk");break;
    }
    const cave=v("meal","SplkExp")+stamp("spelunkxp")+v("statue",30);
    const labTalent=tal(464);
    const expStat={mining:25,chopping:28,fishing:31,catching:40,trapping:58,cooking:85,lab:79,spelunking:97}[skill];
    const afkStat={mining:33,chopping:36,fishing:39,catching:41,spelunking:99}[skill];
    const relevant=[5,7,9,30,24,27,32,57,82,84,98,50,expStat,...(manual?[]:[46,47,48,afkStat,speedStat])].filter(Boolean);
    function explain(s,rig=kit,place=spot,rod=tool,override){
      const g=k=>n(s.gear[k]),c=k=>n(s.cards[k]),set=k=>n(s.sets[k]);
      const eff=override?.eff??efficiency.evaluate(s);
      const gold=1+slope*(g("%_GOLD_FOOD_EFFECT")-n(base.gear["%_GOLD_FOOD_EFFECT"]));
      const all=common+goldXP*gold+c(50)+set(3)+g("%_SKILL_EXP");
      let xp=mult*pct(set(10)),bonus=fixed+c(expStat);
      const ratio=eff/1000;
      if(skill==="lab"){
        const tier=ratio<1?ratio**.25:Math.floor(ratio**(.25+prowess));
        xp*=tier*pct(bonus+g("%_LAB_EXP")+(ratio>=1?labTalent:0));
      }else if(skill==="spelunking"){
        xp=Math.max(1,xp*pct(bonus)*pct(cave+goldCave*gold)*pct(all/10));
      }else{
        if(skill==="mining"){xp*=pct(g("%_MINING_XP_MULTI"));bonus+=g("%_MINING_XP_GAIN")}
        if(rig)bonus+=rig[5]+g("%_FISHING_XP_GAIN");
        xp*=(skill==="cooking"?Math.min(1,ratio**(.25+prowess)):1)+(all+bonus)/100;
      }
      xp=Math.max(.1,xp);
      if(manual)return {xp,eff,value:xp};
      const extra=skill==="spelunking"?0:c(46)+set(5)+g("%_ALL_AFK_GAIN")+g("%_SKILL_AFK_GAIN")+goldAFK*(gold-1);
      const unique={mining:"%_MINING_AFK_GAIN",fishing:"%_FISH_AFK_GAIN",catching:"%_CATCH_AFK_GAIN"}[skill];
      let away=Math.max(.01,(afk+extra+c(afkStat)+g(unique))/100*pct(g("%_AFK_GAINS_MULTI")));
      if(hard&&away>1)away=1+(away-1)**.2;
      const claim=1+Math.ceil(Math.min(90,double+Math.min(20,c(47))))/101;
      let actions=1,unit=skill==="lab"?25:100,chance=1;
      const speed=speedBase+c(speedStat)+g("%_ALL_SKILL_SPEED")+food*pct(mod.foodEffect+g("%_FOOD_EFFECT")+c(48)+set(1));
      if(node){
        unit=node[2];chance=mastery(eff,node[3]);
        if(skill==="mining"&&chance<=.05)chance=0;
        const seconds=skill==="spelunking"?Math.max(2,40/pct(speed)):.4+(skill==="catching"?
          2*Math.max(delay,.57)/pct(speed):Math.max(delay/pct(speed),hard?1.995:.57));
        actions=Math.round(3600/seconds*chance*(id===1?mod.pick:1)/([1,3].includes(id)?1.15:1));
      }else if(rig){
        const shares=override?.shares??H.odds(eff,req,H.spots[group][place],rig,s.gear);
        unit=shares.reduce((sum,x,j)=>sum+x*fish.pools[group].xp[j]/100,0);
        actions=override?.actions??Math.round(3600/H.speed(eff,lv,rod,speed+rig[6])*mod.worm);
      }
      if(override?.away)away=override.away;
      return {value:actions*unit*away*xp*claim,eff,xp,away,actions,unit,claim,chance};
    }
    return {evaluate:s=>explain(s).value,explain,relevant,target,kind:manual?"xpAction":"xpHour"};
  }
  // DivPTSPerHr has no equipment or card term. Compare base style rates.
  function meditation(save,i,xp){
    const lv=n(at(save,"Lv0_"+i,14)),current=n(at(save,"Divinity",i));
    const names=["Kinesis","Chakra","Focus","Mantra","Vitalic","TranQi","Zen","Mindful"];
    const values=xp?[1,2,1,1,7,3,8,10]:[1,2,4,0,2,0,8,15];
    let best=0;
    for(let k=1;k<8;k++){
      const req=5*k+5*Math.floor(k/4)+10*Math.floor(k/5)+Math.max(0,15*(k-5));
      if(lv>=req && values[k]>values[best])best=k;
    }
    return {name:names[best],rate:values[best],before:values[current]||0};
  }
  return {ids,targets,selected,prepare,mastery,meditation};
});
