// Shared fishing and AFK rules. No dependency on either optimizer.
(function(root,factory){
  if(typeof module!=="undefined" && module.exports)module.exports=factory(require("./fishing-data"));
  else root.Harvest=factory(FISHING_DATA);
})(globalThis,data=>{
  "use strict";
  const {kits}=data;
  const n=x=>Number.isFinite(+x)?+x:0;
  function read(x){
    if(typeof x==="string" && /^\s*[\[{]/.test(x))try{return JSON.parse(x)}catch{}
    return x;
  }
  const arr=x=>Object.values(read(x)||{});
  const at=(obj,...path)=>path.reduce((v,k)=>read(v?.[k]),obj);
  const spots=[
    [["Salty Shores",0,25,5,0],["Salty Shores",30,5,0,0],["Faraway Piers",0,0,0,40],
      ["Faraway Piers",0,0,15,30],["Faraway Piers",0,0,35,0]],
    [["Deepwater Docks",0,0,0,70],["Deepwater Docks",0,0,0,54],["Deepwater Docks",0,0,45,0]],
    [["Seasalt Island",0,0,0,0]],[["Equinox Valley",0,0,0,0]],[["The Hole · Trench",0,0,0,0]]
  ];
  function odds(e,req,spot,kit,g){
    const green=spot[1]+kit[1];
    const y=Math.max(0,spot[2]+kit[2]+n(g._YELLOW_DEPTH)-green/3);
    const r=Math.max(0,spot[3]+kit[3]+n(g._RED_DEPTH)-green/3);
    const p=Math.max(0,spot[4]+kit[4]+n(g._PURPLE_DEPTH)-green/3);
    const f=x=>Math.floor(100*x)/100;
    const purple=e>=req[2]?f(3*e/(e+800)*(4*p/(p+100)+1)):0;
    const red=e>=req[1]?f(2*e/(e+200)*6*(2*r/(r+100)+1)-purple/5):0;
    const yellow=e>=req[0]?f(1.5*e/(e+10)*20*(2*y/(y+100)+1)-(red/3+purple/5)):0;
    return [f(100-(yellow+(red+purple))),yellow,red,purple];
  }
  function tackle(a,b){
    const row=kits[0][a].map((x,i)=>i?x+kits[1][b][i]:0);
    return Object.assign(row,{a,b});
  }
  function speed(e,lv,rod,bonus){
    const base=5.7-Math.min(e/(e+300)*1.7,.8)-Math.min(e/(e+1000)*2,1.7);
    const level=.9*Math.sqrt(lv)/(Math.sqrt(lv)+250)+.6*lv/(lv+40);
    return .4+Math.max(.57,base-level+(rod<3?(4-rod)**2.2:-.2*rod**1.3))*15/(1+bonus/100);
  }
  function modifiers(M,save,i,level){
    const v=(key,...args)=>n(M[key]?.(...args)),tal=id=>v("tal",1,id);
    const bubble=v("bubble","FishingACTIVE"),prow=v("box","FishProw")/100;
    const collection=new Set(arr(save.Cards1));
    let food=0;
    for(let k=0;k<Math.min(16,n(save["FoodSlO_"+i])||6);k++){
      if(at(save,"EquipQTY_"+i,2,k)>0)food+=n(data.food[at(save,"EquipOrder_"+i,2,k)]);
    }
    const foodEffect=v("box","PowerFoodEffect")+v("statue",3)+v("stamp","BFood")+v("sign","FoodEffect")+tal(631);
    const common=52+(at(save,"TaskZZ2",1,2)>i?2:0)+v("fam",50)+v("guild",7)+v("sigil",16)+v("chipVal","safk")
      +v("prayer",4,0)-v("prayer",12,1)+v("arcade",6)+v("set","VOID_SET")+v("comp",6)+v("comp",25)
      +v("shrine",8)+tal(650)*data.collection.filter(id=>collection.has(id)).length+v("win",11)+v("gfood","AllAFK")+1.5*v("cardLv","w6d3")
      +v("roo",5)+v("vault",23)+(at(save,"BundlesReceived","bun_u")?30:0)
      +tal(621)+v("sign","SkillAFK")+v("bribe",24)+(at(save,"OptLacc",99)>=225?1:0);
    const afk=common+tal(89)+tal(118)+v("box","FishAFK")+v("bubble","MinFshAFK");
    function attack(id){
      let value=1+Math.min(tal(624),25)/100;
      const lv=n(at(save,"SL_"+i,id));
      for(const row of arr(save["AttackLoadout_"+i])){
        if(arr(row).some(x=>+x===id))value*=1.4*(1+lv/(lv+100));
      }
      return Math.max(1,Math.min(3,value));
    }
    return {pick:attack(100),worm:attack(115),afk,common,level,food,foodEffect,tool:1+v("bubble","ToolW")/100,
      speed:tal(637)+Math.round(n(M.world?.lab.gems[12])/20),
      multi:v("stamp","DoubleFish")+15*level/(level+40)+bubble+v("sign","MultiFish"),
      cap:(bubble<20?100:300)+100*n(at(save,"Holes",6,2)),
      exponent:.25+prow*.1/(prow+10)+Math.max(0,Math.min(.1,(v("bubble","ProwessMulti")-1)/10
        +.001*v("sign","SkillProw")+.0005*v("meal","Sprow")))};
  }
  return {spots,odds,tackle,speed,modifiers};
});
