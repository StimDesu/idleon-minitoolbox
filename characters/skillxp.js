// N.js SkillStats, skillstats2, ChanceToHarvest, HourlyKillRate and AFK claim.
// Auto mode scores all accessible nodes for every candidate loadout.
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
    if(skill==="trapping"||skill==="worship")return Object.entries(data.actions)
      .filter(([,row])=>row[0]===skill).map(([key,row])=>[key,row[1]]);
    if(skill==="fishing")return H.spots.flatMap((list,k)=>list.map(([name],j)=>{
      const side=k===0?[0,2,0,1,2][j]:j;
      return [k+"-"+j,name+(list.length===1?"":" · "+(ru?["слева","центр","справа"]:["left","middle","right"])[side])];
    }));
    return Object.entries(data.nodes).filter(([,row])=>row[0]===types[skill]).map(([key,row])=>[key,row[1]]);
  }
  const fishMaps=[54,61,72,120,216];
  const layers={Motherlode:0,Bug14:1,MotherlodeTREE:2};
  function available(save,i,skill){
    const kla=at(save,"KLA_"+i),map=n(at(save,"CurrentMap_"+i)),last=at(save,"AFKtarget_"+i);
    const open=(k,slot=0)=>at(kla,k,slot)!=null && +at(kla,k,slot)<=0;
    let world=1;
    for(let w=2;w<=7;w++)if(open(50*(w-2)))world=w;
    if(map>0&&map<350)world=Math.max(world,1+Math.floor(map/50));
    const dream=n(at(save,"Dream",2))>=1||map===120?n(at(save,"Dream",3)):0;
    const cave=n(at(save,"Holes",1,0));
    const mining=n(at(save,"Lv0_"+i,1)),fishing=n(at(save,"Lv0_"+i,4));
    // MapsUnlocked uses SceneTransitions[1..] and KLA of the source map.
    // RegionLockMulticharProg counts heroes who cleared that same portal.
    function portal([src,slot,level]){
      if(level===0)return true;
      if(!open(src,slot))return skill==="mining"&&src<50&&level>0&&mining>=level;
      const need=slot===0?data.multi[src]:0;
      if(!need)return true;
      let count=0;
      for(let j=0;j<32;j++){
        const left=at(save,"KLA_"+j,src,0);
        if(left!=null&&+left<=0)count++;
      }
      return count>=need;
    }
    return targets(skill).map(([key])=>key).filter(key=>{
      const group=skill==="fishing"?Number(key[0]):-1;
      const dest=group===0&&Number(key[2])>=2?55:fishMaps[group]??data.places[key];
      if(dest==null)return false;
      const action=data.actions[key];
      if(action){
        const [,,,j,level]=action;
        if(skill==="trapping"&&n(at(save,"OptLacc",47))<=j)return false;
        if(skill==="worship"&&(n(at(save,"TotemInfo",0,j))<=0||n(at(save,"Lv0_"+i,9))<level))return false;
      }
      if(last===key&&group<0)return true;
      if(map===dest&&dest!==120&&dest!==216&&dest!==72)return true;
      if(dest>=world*50)return false;
      if(dest===120)return dream>=({Marble:1,Tree11:2,Bug11:4}[key]||3);
      if(dest===216)return cave>({Motherlode:1,Bug14:7,MotherlodeTREE:11}[key]??16);
      if(dest===72)return String(at(save,"OptLacc",169)||"").includes("c")||last==="FishBig";
      if(dest===55)return open(54)||fishing>=15;
      if(dest===61)return open(55)||fishing>=30;
      if([1,6,8,51,54,101].includes(dest))return true;
      return data.portals[dest]?.some(portal);
    });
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
    const manual=skill==="trapping"||skill==="worship";
    const auto=choice==="auto"&&(manual||skill==="fishing"||types[skill]);
    const target=auto?"auto":selected(save,i,skill,choice);
    const keys=auto?available(save,i,skill):[target];
    const candidates=keys.map(key=>{
      const node=data.nodes[key],hard=skill==="mining"&&/^Ore\d+$/.test(key);
      const [group,spot]=key.split("-").map(Number);
      const defense=Object.hasOwn(layers,key)?2e4*1.8**(1+a("Holes",11,1+2*layers[key])):node?.[3];
      const req=skill==="fishing"?fish.pools[group].req.slice():null;
      if(group===4&&req)req[2]=500000*1.8**(1+a("Holes",11,7))+200;
      return {key,node,hard,group,spot,defense,req};
    });


    const kit=skill==="fishing"?H.tackle(...fish.kits.map((list,j)=>{
      const x=a("PVFishingToolkit_"+i,j);return list[x]?x:0;
    })):null;

    const slot={mining:0,chopping:1,fishing:2,catching:3,trapping:4,worship:5}[skill];
    const equippedTool=at(save,"EquipOrder_"+i,1,slot);
    const tool=n(data.speeds[equippedTool]);
    const speedStat={mining:34,chopping:37,catching:75,fishing:45}[skill];
    let food=kit?mod.food:0;
    const hourly=manual&&keys.length>0&&(auto||data.actions[choice]?.[0]===skill);
    let trapUnit,chargeBonus,chargeSpeed,active,waves,recharge;
    if(hourly&&skill==="trapping"){
      let quests=0;
      for(let j=2;j<=11;j++)quests+=Math.max(0,a("QuestComplete_"+i,"Lord_of_the_Hunt"+j));
      const mg=a("OptLacc",99),[,bonus,first,second]=data.trap;
      const qty=Math.floor(10+a("Tower",6)+quests+v("vial","CritterBASED")+v("sign","pctCritter")
        +(mg>=125?first:0)+(mg>=200?second:0)+box("16c")/10+n(world?.shiny[23]));
      trapUnit=(qty+.01)*(bonus+.01);
    }
    if(hourly&&skill==="worship"){
      waves=at(save,"TotemInfo",0);
      recharge=stamp("WorshipCharge");
      active=Math.max(bubble("worshipACTIVE"),1);
      chargeSpeed=6*active*Math.max(tal(478),1);
      chargeBonus=box("18b")+v("buff",475,2)+stamp("WorshipMax")+bubble("maxCharge")*Math.floor(lv/10);
    }
    const effect={mining:"MiningSpeedBoosts",chopping:"ChoppinSpeedBoosts",catching:"CatchingSpeedBoosts"}[skill];
    if(effect)for(let k=0;k<Math.min(16,a("FoodSlO_"+i)||6);k++){
      const boost=data.boosts[at(save,"EquipOrder_"+i,2,k)];
      if(boost?.[0]===effect&&a("EquipQTY_"+i,2,k)>0)food+=boost[1];
    }
    const baseTime=5.7-.9*Math.sqrt(lv)/(Math.sqrt(lv)+250)-.6*lv/(lv+40);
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
    const relevant=[5,7,9,30,24,27,32,57,82,84,98,50,expStat,...(manual?(skill==="worship"&&hourly?[52,54]:[]):[46,47,48,afkStat,speedStat])].filter(Boolean);
    function explain(s,rig=kit,place,rod=s.toolSpeed??tool,override,results){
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
      if(manual){
        if(!hourly)return {xp,eff,value:xp};
        let best;
        const skull=s.toolId??equippedTool;
        for(const key of keys){
          const [,,amount,j]=data.actions[key];
          let actions,unit;
          if(skill==="trapping"){
            actions=3600/data.trap[0];
            unit=trapUnit*amount*xp;
          }else{
            const max=Math.floor(Math.max(50,c(52)+chargeBonus+Math.round(n(data.charges[skull]))*active));
            const wave=n(waves?.[j]);
            const delay=Math.max(.57,baseTime+(rod<3?(4-rod)**2.2:-.2*rod**1.3));
            actions=max<amount?0:chargeSpeed*pct(c(54)+recharge)/delay/amount;
            unit=wave>0?Math.floor(15*(j+1)**2*xp*(((5+wave)/10)**2.6)**.9):0;
          }
          const result={key,xp,eff,actions,unit,value:actions*unit};
          if(results)results.push(result);
          if(!best||result.value>best.value)best=result;
        }
        return best;
      }
      const extra=skill==="spelunking"?0:c(46)+set(5)+g("%_ALL_AFK_GAIN")+g("%_SKILL_AFK_GAIN")+goldAFK*(gold-1);
      const unique={mining:"%_MINING_AFK_GAIN",fishing:"%_FISH_AFK_GAIN",catching:"%_CATCH_AFK_GAIN"}[skill];
      const normalAway=Math.max(.01,(afk+extra+c(afkStat)+g(unique))/100*pct(g("%_AFK_GAINS_MULTI")));

      const claim=1+Math.ceil(Math.min(90,double+Math.min(20,c(47))))/101;

      const speed=speedBase+c(speedStat)+g("%_ALL_SKILL_SPEED")+food*pct(mod.foodEffect+g("%_FOOD_EFFECT")+c(48)+set(1));
      let best;
      for(const {key,node,hard,defense,group,spot,req} of candidates){
        let actions=1,unit=skill==="lab"?25:100,chance=1;
        const away=override?.away??(hard&&normalAway>1?1+(normalAway-1)**.2:normalAway);
        if(node){
          const delay=baseTime+(rod<3&&!hard?(4-rod)**2.2:-.2*rod**1.3);
          unit=node[2];chance=mastery(eff,defense);
          if(skill==="mining"&&chance<=.05)chance=0;
          const seconds=skill==="spelunking"?Math.max(2,40/pct(speed)):.4+(skill==="catching"?
            2*Math.max(delay,.57)/pct(speed):Math.max(delay/pct(speed),hard?1.995:.57));
          actions=Math.round(3600/seconds*chance*(id===1?mod.pick:1)/([1,3].includes(id)?1.15:1));
        }else if(rig){
          const shares=override?.shares??H.odds(eff,req,H.spots[group][place??spot],rig,s.gear);
          unit=shares.reduce((sum,x,j)=>sum+x*fish.pools[group].xp[j]/100,0);
          actions=override?.actions??Math.round(3600/H.speed(eff,lv,rod,speed+rig[6])*mod.worm);
        }
        const value=actions*unit*away*xp*claim;
        if(results||!best||value>best.value){
          const result={key,value,eff,xp,away,actions,unit,claim,chance};
          if(results)results.push(result);
          if(!best||value>best.value)best=result;
        }
      }
      return best||{value:0};
    }
    function ranking(s){
      const rows=[];
      explain(s,kit,undefined,undefined,null,rows);
      return rows.sort((a,b)=>b.value-a.value);
    }
    return {evaluate:s=>explain(s).value,explain,rank:auto&&(!manual||hourly)?ranking:null,relevant,target:manual&&!hourly?"action":target,kind:manual?(hourly?"xpRate":"xpAction"):"xpHour"};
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
  return {ids,targets,selected,available,prepare,mastery,meditation};
});
