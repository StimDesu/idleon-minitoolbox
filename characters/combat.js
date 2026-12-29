// DamageDealed("Max") in the normal world. Resolve the save's constant terms once.
// Effects unavailable outside the client stay out of the estimate (see README).
(function(root,factory){
  if(typeof module!=="undefined" && module.exports)module.exports=factory(require("./skills-data"));
  else root.Combat=factory(SKILLS_DATA);
})(globalThis, data=>{
  "use strict";
  const n=x=>Number.isFinite(+x)?+x:0;
  const pct=x=>1+x/100;
  const log=x=>Math.log(Math.max(x,1))/2.30259;
  function soften(v,steps){
    for(const [limit,p] of steps)if(v>limit)v=limit*(v/limit)**p;
    return v;
  }
  const cap=(x,limit,exp)=>x>limit?limit+(x-limit)**exp:x;
  const partCaps=[[2e6,.5],[1e8,.3]];
  const totalCaps=[[2e7,.8],[5e8,.6],[2e9,.45],[15e9,.36],[6e10,.28]];
  const parse=x=>{if(typeof x==="string"){try{return JSON.parse(x)}catch{}}return x};

  function prepare(save,player,activity,base){
    const M=base.model, i=player.index;
    const main=player.classId<6?"LUK":player.classId<18?"STR":player.classId<30?"AGI":"WIS";
    const read=(key,...path)=>path.reduce((v,k)=>parse(v?.[k]),M.A(key));
    const val=(...p)=>n(read(...p)), opt=M.ola, a=M.ach, b=k=>n(M.bubble(k)), t=k=>n(M.tal(1,k));
    const slot=k=>val("Research",7,4)>k ? data.minehead[k] : 0;
    const owl=M.owl,artifact=k=>val("Sailing",3,k);
    const fund=[0,0];
    data.damageFund.forEach(([kind,value],index)=>{
      if(kind<2 && val("ResFund",4,index)===1)fund[kind]+=value;
    });
    function vaultKills(map){
      let kills=0;
      for(let j=0;j<30;j++){
        const left=read("KLA_"+j,map,0);
        if(left!=null)kills+=Math.max(0,data.maps[map]-n(left));
      }
      return Math.floor(log(kills));
    }
    const boost={};
    for(let k=0;k<Math.min(16,val("FoodSlO_"+i)||6);k++){
      if(val("EquipQTY_"+i,2,k)<=0)continue;
      const food=data.boosts[read("EquipOrder_"+i,2,k)];
      if(food)boost[food[0]]=n(boost[food[0]])+food[1];
    }
    const food=M.box("PowerFoodEffect")+M.statue(3)+M.stamp("BFood")+M.sign("FoodEffect")+t(631);
    const goldMult=M.gfoodMult(), goldSlope=pct(M.set("SECRET_SET")+50*M.comp(174))/100;
    const goldBase=M.gfood("BaseDamage"), goldHP=M.gfood("MaxHPpct"), goldDmg=M.gfood("Damage");
    const flurbo=val("DungUpg",5,0);
    const flatWP=5+M.box("12a")+50*flurbo/(80+flurbo)+M.cardLv("w5b2")+M.guild(3)+M.sigil(17)
      +M.vial("WeaponPOW")+M.fam(16)+M.sign("WepPow")+M.arcade(17)+M.talentCalc(616)
      +t(365)*log(val("PetsStored",0,2))+[[140,10],[170,15],[320,13],[500,14],[530,12]]
        .reduce((v,[id,skill])=>v+t(id)*Math.floor(M.skill(skill)/10),0);
    const gearWP=pct(M.chipVal("weppow")+b("W1")+b("A1")+b("M1"));
    const damageWP=pct(t(97)+t(277)+t(457)+Math.floor(75*val("Holes",6,4)));
    const mainScale=pct(t(95)+t(455)+t(20)+b("W6")+b("A6")+b("M6"));
    const hp0=15+b("BaseHP")+M.stamp("BaseHP")+M.statue(4)+M.box("baseHP")+t(0)+t(642);
    const hp1=pct(M.shrine(1))*pct(M.box("pctHP"))*pct(M.sign("TotalHP"))*pct(-M.buff(108));
    const hp2=t(92)+t(272),hp3=M.fam(18),strBoost=pct(t(95));
    const mp0=10+b("BaseMP")+M.stamp("BaseMP")+t(1)+M.box("baseMP");
    const mp1=pct(t(452)+t(272)),mp2=M.box("pctMP");
    const speed0=t(266)+t(77)+M.buff(273)+M.stamp("PctMoveSpd")+opt(438)+M.statue(1)+M.sign("MoveSpd");
    const speed1=M.salt(7)+M.chipVal("move")+M.sigil(13);
    const crit=t(87)+M.statue(5)+M.tal(2,447)+M.stamp("CritDmg")+b("critDMG")-M.prayer(11,1)+t(76)+M.buff(167);
    const flatDamage=M.arcade(0)+owl(1)+M.vault(0)+M.vault(20)*vaultKills(24)+M.stamp("BaseDmg")
      +M.statue(0)+M.box("basedmg")+M.sigil(4)+M.cardLv("fallEvent2")+fund[0];
    const w=M.world, list=w.list, sum=arr=>arr.reduce((s,x)=>s+n(x),0);
    const slab=list("Cards1"), holes=k=>val("Holes",13,k)>0;
    const bubba=val("Bubba",1,8);
    const tiers=[1,3,6,9].filter(k=>bubba>k).length+Math.max(0,bubba-11);
    const bubbaDmg=Math.max(0,pct(20*tiers)*(1+M.comp(51))*15*Math.ceil((val("Bubba",1,3)-3)/7));
    const minSkill=Math.min(...[1,2,3,4,5,6,7,8,9].filter(k=>k!==9||val("KLA_"+i,100,0)<1).map(M.skill));
    const zow=Object.entries(data.maps).filter(([map,kills])=>read("KLA_"+i,map,0)!=null &&
      kills-val("KLA_"+i,map,0)>=1e5).length;
    const refinery=t(125)*sum(list("Refinery").slice(3,9).map(r=>r?.[1]));
    const needed=2.25*n(data.defence[read("AFKtarget_"+i)]);
    const div=val("Lv0_"+i,14);
    const god=M.god(2)?Math.max(1,b("Y2ACTIVE"))*pct(Math.round(opt(430)))*200*div/(60+div):0;
    const stamps=sum(list("StampLvM").slice(0,3).map(row=>Object.values(row||{}).filter(x=>x>.5).length));
    const percent0=M.vault(27)*vaultKills(13)+M.vault(15)*opt(338)+.4*M.vault(10)+M.bribe(30)+M.bribe(20)
      +M.stamp("PctDmg")+M.statue(22)+t(113)+owl(2)+M.roo(4)+M.vault(80)
      +M.farm(14)+bubbaDmg+4*Math.max(0,val("Spelunk",5,64));
    const percent1=pct(t(284)*Math.min(100,M.skill(2))/10)*pct(M.win(0));
    const percent2=M.tal(2,463)*Math.floor(val("FamValMinigameHiscores",0)/25)+b("W12")+b("A12")+b("M12")
      +log(opt(161))*t(649)+log(opt(71))*t(638)+Math.min(M.quests(),t(658))+fund[1]
      +t(31)*Math.floor(minSkill/5)+t(110)*Math.min(M.tal(2,110),zow)
      +t(485)*list("CauldronInfo",4).filter(x=>x>3).length
      +t(305)*slab.filter(id=>!/^Gem|^Cards/.test(id)).length/50+t(470)*stamps/10+t(656)*w.clouds
      +(holes(57)?20*Math.floor(log(val("Holes",9,1))):0)+god;
    const construction=sum(list("CogO").map((id,j)=>String(id).startsWith("Player_")?val("CogM",j,"a"):0));
    const building=val("Rift",0)>=40?2*Math.max(0,Math.floor((sum(list("Tower").slice(0,27))-750)/10)):0;
    const slabDmg=artifact(2)*Math.floor(Math.max(0,slab.length-500)/10)
      *pct(w.lab.nodes[15]?25+w.lab.gems[18]:0)*pct(15*val("Spelunk",18,28))*pct(M.vault(74))*pct(M.merit(23));
    const bubble0=b("pctDmg1")+b("pctDmg2")+b("pctDmg3")+opt(419)+slabDmg
      +6*artifact(8)*log(construction)+building+7+5*w.mastery+w.tome.damage+val("Compass",0,48)+w.exotic(41);
    const gearGroup=t(6)+M.salt(9)+M.prayer(15,0)+M.arcade(46)+opt(435)
      +w.lab.damage+(holes(84)?100*val("Holes",11,55):0)
      +artifact(27)*log(val("Sailing",1,0))+15*artifact(29)*log(val("Divinity",39));
    const artifactGroup=M.grim(35)+M.set("LUSTRE_SET")+M.shrine(0)+M.monument(0,6)+M.box("12c")+M.box("21c")
      +M.box("23c")+M.fam(20)+M.shimmer(178)+M.vault(41)*log(opt(346))
      +val("Atoms",9)*data.atomDmg+w.shiny[5]+(M.superBit(7)?Math.floor(sum(list("TotemInfo",0))/10):0)
      +w.emporium(27)*20*w.crops*pct(M.grim(22)+w.exotic(40)+M.vault(79));
    const perHundred=2*artifact(25);
    const cardGroup=M.comp(10)+M.comp(156);
    const achievements=2*a(58)+3*a(59)+5*a(60)+5*a(62)+2*a(119)+3*a(120)+5*a(121)+4*a(189)
      +2*a(185)+3*a(186)+5*a(187)+a(240)+a(280)+3*a(297)+2*a(303)+2*a(364)+4*a(354)+3*a(375);
    const royal=val("RoyalG",0,0);
    const statue=royal>0?(data.royal[0]+data.royal[1]*(royal-1))*pct(val("RoyalG",2,45)*data.royal[2]):0;
    const summon=2*val("Summon",0,79)*(list("Holes",28).some(x=>+x===79)?
      2+Math.max(0,M.getbonus2(597)/100-1)+val("Summon",0,78)/100:1);
    const arena=(opt(89)>=8?20:0)+(opt(89)>=200?40:0);
    const kilroy=sum(data.death.flat().map(([id])=>val("KRbest",id)));
    const sigils=list("CauldronP2W",4).slice(0,48).filter((x,j)=>j%2 && x>=4).length;
    const marble=val("Holes",32,1,16), fountain=Math.round((marble?1.5+.5*marble:1)*val("Holes",31,1,16)*data.fountain);
    const staticTotal=pct(M.vial("7dmg"))*(1+M.dream(6)/10)*pct(M.pristine(0))
      *pct(M.getbonus2(508)*log(opt(152)))*pct(M.getbonus2(208)*log(opt(329)))
      *pct(5*w.eclipse)*pct(w.palette(34))*pct(summon)*pct(opt(649)*data.eventDmg)
      *pct(w.rogue(37))*pct(statue)*pct(Math.round(opt(621)))**Math.max(0,val("Divinity",25)-35)
      *pct(M.buff(108,2)+w.friends[0]+M.sign("PctDmg")+Math.max(0,val("Divinity",25)-10)*M.getbonus2(507)+Math.floor(Math.max(0,M.lv-200)/50)*M.getbonus2(50))
      *pct(M.chipVal("dmg")+M.meal("TotDmg")+arena+achievements+val("Divinity",35)+val("Divinity",36))
      *Math.max(pct(-t(24))*pct(-M.buff(124,2))*Math.max(.01,pct(-M.prayer(6,1)-M.prayer(13,1))),.05)
      *pct(slot(0))*pct(Math.min(150,val("WeeklyBoss","g")));
    const final=pct(10*Math.floor((96+opt(232))/100))*pct(w.tome.final+a(371)+a(384))
      *pct(w.rogue(49))*pct(fountain)*pct(Math.min(200,Math.floor(Math.max(0,kilroy)**.4)))
      *pct(Math.min(100,sigils*w.grid(127)))*pct(M.merit(5))*pct(w.grid(47)>=1?w.grid(47)*sum(list("Research",9)):0)
      *(1+.1*M.superBit(64))
      *Math.max(1,(1+M.comp(12))*(1+M.comp(33))*(1+2*M.comp(160))*(1+.5*M.comp(168))*(1+M.comp(170)))
      *pct(Math.min(1.5*M.cardLv("Crystal6"),15))*pct(M.fam(80))*(val("BundlesReceived","bon_a")===1?1.5:1);
    const mine=slot(4);
    function explain(state){
      const {STR,AGI,WIS,LUK}=state.stats;
      const c=k=>n(state.cards[k]),g=k=>n(state.gear[k]);
      const foodScale=pct(food+g("%_FOOD_EFFECT")+c(48)+n(state.sets[1]));
      const gold=goldMult?1+goldSlope*(g("%_GOLD_FOOD_EFFECT")-n(base.gear["%_GOLD_FOOD_EFFECT"]))/goldMult:1;
      const weaponPower=flatWP+c(18)+g("Weapon_Power")*gearWP+n(boost.WeaponPowerBoosts)*foodScale;
      const mainStat=state.stats[main]*mainScale;
      const hp=(hp0+c(1)+(STR*strBoost)**1.05+n(boost.HpBaseBoosts)*foodScale)*hp1*pct(goldHP*gold)*pct(hp2+g("%_MAX_HP"))*pct(hp3+c(8));
      const mp=(mp0+c(3)+WIS)*mp1*pct(mp2+c(29));
      const agi=AGI<1000?((AGI+1)**.4-1)/40:(AGI-1000)/(AGI+2500)*.5+.371;
      let speed=pct(speed0+c(6)+g("%_MOVEMENT_SPEED")+n(boost.MoveSpdBoosts)*foodScale)+agi/2.2;
      if(speed<=2)speed=Math.min(speed>1.75?2:1.75,Math.floor(100*speed+t(641)+(speed>1.75?0:speed1))/100);
      speed=Math.floor(speed*100)/100;
      const str=STR<1000?((STR+1)**.37-1)/40:(STR-1000)/(STR+2500)*.5+.255;
      const critical=1.2+(crit+100*str/1.8+c(19)+g("%_CRIT_DAMAGE"))/100;
      const flat=((weaponPower*damageWP+t(5))/3)**2+mainStat+goldBase*gold+Math.min(150,2*weaponPower+mainStat)
        +flatDamage+g("_BASE_DAMAGE")+c(4)+b("bdmgHP")*log(hp-250)+b("bdmgMP")*log(mp-150)
        +b("bdmgSPD")*Math.log2(Math.max(1,speed-.1))/.25;
      const baseDamage=cap(cap(flat,4000,.91),15000,.84)+n(boost.BaseDmgBoosts)*foodScale;
      const salt=refinery && needed>0 && base.secondary("accuracy",state)>=needed?refinery:0;
      const rawPct=pct(mainStat**.7+percent0+log(hp)*t(86)+log(mp)*t(446))*percent1
        *pct(percent2+salt+t(290)*Math.floor(Math.min(speed-1,10)/.15))*pct(goldDmg*gold);
      const percent=soften(cap(rawPct,100,.86),partCaps);
      const uncappedTotal=staticTotal*pct(artifactGroup+perHundred*Math.floor(state.stats[main]/100))*pct(bubble0+b("W5")*Math.floor(Math.max(STR,LUK)/250)
        +b("A5")*Math.floor(AGI/250)+b("M5")*Math.floor(WIS/250))
        *pct(gearGroup+g("%_TOTAL_DAMAGE"))*pct(cardGroup+c(42)+n(state.sets[12]))*pct(mine*state.weaponPower);
      const total=soften(cap(uncappedTotal,100,.86),totalCaps);
      const finalMultiplier=final*pct(g("%_DAMAGE_MULTI"))*pct(g("%_DAMAGE_BONUS"))*pct(g("%_BIGGER_DAMAGE"))
        *Math.max(1,critical/5)*pct(c(96));
      const damage=baseDamage*percent*total*finalMultiplier;
      return {damage,weaponPower,mainStat,hp,mp,speed,baseDamage,percent,total,uncappedTotal,finalMultiplier};
    }
    return {evaluate:s=>explain(s).damage,explain};
  }
  return {prepare};
});
