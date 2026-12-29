// The client caches Tome points in GenInfo. Rebuild the unlocked rows from the save.
(function(root,factory){
  if(typeof module!=="undefined"&&module.exports)module.exports=factory(require("./skills-data"));
  else root.CharacterTome=factory(SKILLS_DATA);
})(globalThis,data=>{
  "use strict";
  const n=x=>Number.isFinite(+x)?+x:0;
  const sum=a=>a.reduce((s,x)=>s+n(x),0);
  const log=x=>Math.log(Math.max(1,n(x)))/2.30259;
  function points([x,type,weight,j],value,level){
    const threshold=350+40*j+5*Math.max(0,j-35)+10*Math.max(0,j-60)+10*Math.max(0,j-80)+15*Math.max(0,j-100);
    if(value==null||level<threshold||!Number.isFinite(+value)||value<0)return 0;
    const v=+value;
    let score=0;
    if(type===0)score=(1.7*v/(v+x))**.7;
    if(type===1)score=2.4*log(v)/(2*log(v)+x);
    if(type===2)score=Math.min(1,v/x);
    if(type===3&&v<=5*x)score=(1.2*(6*x-v)/(7*x-v))**5;
    if(type===4)score=(2*Math.min(x,v)/(Math.min(x,v)+x))**.7;
    return Math.ceil(n(weight*score));
  }
  function score(M,w,chars,state){
    const {list,v,get}=w, opt=M.ola;
    const total=(...p)=>sum(list(...p)),positive=a=>sum(a.filter(x=>x>0));
    const max=a=>a.reduce((m,x)=>Math.max(m,n(x)),0);
    const slab=list("Cards1"),count=key=>slab.filter(id=>String(id).startsWith(key)).length;
    const highest={},q=[];
    for(const c of chars)for(const [id,x] of Object.entries(get("SM_"+c.n)||{}))
      if(/^\d+$/.test(id))highest[id]=Math.max(n(highest[id]),n(x));
    const levels=chars.map(c=>list("Lv0_"+c.n));
    q[0]=sum([0,1,2].map(i=>total("StampLv",i)));
    // Statues and star talent points vary by character. Add them below.
    q[2]=state?sum([...new Map([...state.pool,...state.passive]).values()].map(c=>c.lv)):0;
    q[3]=sum(Object.values(highest));q[4]=M.quests();q[5]=sum(levels.map(row=>row[0]));
    q[6]=sum(list("TaskZZ1").map(row=>sum(row?.slice?.(0,8)||[])));
    q[7]=list("AchieveReg").filter(x=>+x===-1).length;
    q[10]=count("Trophy");q[11]=sum(levels.map(row=>positive(row.slice(1,22))));
    q[13]=v("TaskZZ0",0,2);
    if(opt(202)>0)q[16]=1/opt(202);
    if(get("OptLacc",71)!=null)q[17]=Math.max(1,data.dungeonRanks.findIndex(x=>opt(71)<x));
    q[19]=list("SSprog").filter(row=>+row?.[1]===1).length;
    q[21]=count("Obol");q[22]=sum([0,1,2,3].map(i=>total("CauldronInfo",i)));
    q[23]=total("CauldronInfo",4);
    q[24]=sum(list("CauldronP2W",4).map((x,i)=>i%2?n(x)+1:0));
    q[26]=sum(["Complete","Streak","Misc"].map(k=>v("CYDeliveryBox"+k)));
    for(const [id,key] of [[30,207],[47,220],[56,218]])if(get("OptLacc",key)!=null)q[id]=1000-opt(key);
    q[37]=total("TotemInfo",0);
    const digits=a=>sum(a.map(x=>Math.ceil(log(x))));
    q[38]=digits(w.death.flat())+w.emporium(7)*digits(list("Ninja",105));
    q[39]=w.clouds;q[40]=sum(list("Refinery").slice(3,9).map(r=>r?.[1]));
    q[41]=total("Atoms");q[42]=sum(list("Tower").slice(0,27));
    q[43]=sum(list("ChestOrder").map((id,i)=>id==="Critter11A"?v("ChestQuantity",i):0));
    q[45]=v("Rift",0);q[46]=max([...list("Pets"),...list("PetsStored")].map(r=>r?.[2]));
    q[48]=sum(list("Cooking").slice(0,10).map(r=>sum(r?.slice?.(6,9)||[])));
    q[49]=w.shinyLevels;q[50]=total("Meals",0);
    // Breedability starts at one for every unlocked species.
    q[51]=sum(data.shiny.map((ids,w)=>sum(ids.slice(0,v("Breeding",1,w)).map((_,i)=>
      Math.min(9,1+Math.floor((.725*Math.log(1+Math.max(0,v("Breeding",13+w,i))))**.8))))));
    q[52]=positive(list("Lab",15));q[53]=total("FamValColosseumHighscores");
    q[55]=list("StuG").filter(x=>x>=2).length;
    q[57]=sum(list("Boats").map(r=>n(r?.[3])+n(r?.[5])));
    q[58]=Math.max(0,v("Divinity",25)-10);q[59]=v("GamingSprout",28,1);
    q[60]=total("Sailing",3);q[61]=v("Sailing",1,0);q[62]=max(list("Captains").map(r=>r?.[3]));
    q[63]=Math.max(v("GamingSprout",32,1),opt(210));q[64]=v("Gaming",8);q[65]=slab.length;
    q[66]=v("Gaming",0);if(get("OptLacc",219)!=null)q[67]=2**opt(219);
    q[68]=w.crops;q[69]=total("Ninja",104);q[70]=total("Summon",0);
    q[71]=list("Summon",1).length+opt(319);
    q[72]=opt(232)>0?12*opt(232):list("Ninja",103).filter(x=>x>0).length;
    let weight=1;
    q[73]=sum(list("Summon",4).map((x,i)=>{const a=n(x)*weight;weight*=i+3;return a}));
    q[74]=String(get("Ninja",102,9)||"").length;
    q[75]=sum(list("FamValMinigameHiscores").slice(0,4))+opt(99);
    q[76]=total("PrayOwned");q[77]=total("FarmRank",0);q[80]=total("ArcadeUpg");
    q[81]=Math.min(1500,M.vault(57));q[82]=sum(list("Holes",11).slice(65,71));
    q[83]=digits(list("Holes",9));q[84]=positive(list("Holes",1));
    for(let i=0;i<3;i++)q[87+i]=v("Holes",11,73+i);
    q[91]=v("Holes",11,8);q[92]=sum([1,3,5,7].map(i=>v("Holes",11,i)));
    q[93]=total("Holes",7);q[94]=Math.min(12,opt(353))+1;
    q[96]=sum(Array.from({length:9},(_,i)=>v("KRbest","SummzTrz"+i)));
    q[97]=total("Spelunk",13);q[98]=max(list("Spelunk",1));q[99]=total("Ninja",103);
    q[102]=max(list("Spelunk",2));q[103]=positive(list("Spelunk",5));
    q[104]=list("Spelunk",6).length;q[105]=max(levels.map(r=>r[19]));
    q[107]=count("EquipmentNametag");q[108]=v("Bubba",1,8);q[109]=list("Spelunk",46).length;
    q[110]=v("Research",7,4);q[111]=list("Research",11).length;q[112]=total("Research",9);
    q[114]=total("Research",0);q[115]=positive(list("Research",12));
    q[116]=0;for(const x of list("Sushi",5)){if(!(x>=0))break;q[116]++}
    q[118]=total("RoyalG",0);q[119]=list("RoyalMaps").filter(r=>r?.length>=3).length;
    q[120]=total("RoyalG",5);q[121]=v("Research",7,9);q[122]=v("Menagerie",0,2);q[123]=total("Menagerie",3);
    const options={8:198,9:208,12:201,14:172,18:200,20:203,25:199,27:204,28:205,29:206,
      31:211,32:212,33:213,34:214,35:215,36:209,44:224,54:217,78:221,79:222,85:262,86:279,
      90:356,95:369,100:445,101:446,106:443,113:498,117:594};
    for(const [id,key] of Object.entries(options))q[id]=opt(key);
    return {shared:sum(data.tome.map((row,i)=>points(row,q[i],q[5]))),level:q[5]};
  }
  function forPlayer(M,w){
    const {v,list,tomeBase:{level,shared}}=w, t=id=>M.tal(1,id);
    const star=M.lv-1+sum(list("Lv0_"+M.n).slice(1,10))+Math.round(t(275))+t(8)+v("CYTalentPoints",5)
      +M.fam(64)+t(622)+M.stamp("TalentS")+t(17)+Math.floor(M.guild(11))+v("DungUpg",5,1)
      +Math.min(50,5*M.cardLv("w4b2"))+Math.min(100,15*M.cardLv("Boss2C"))+Math.min(100,4*M.cardLv("fallEvent1"))
      +M.sigil(9)+10*M.ach(212)+20*M.ach(289)+20*M.ach(305)+w.shiny[14]+M.bribe(32)
      +(M.ola(184)>=20000?100:0)+M.vault(53)+M.comp(20);
    const totalPoints=shared+points(data.tome[1],sum(M.ch.statue.map(r=>r[0])),level)
      +points(data.tome[15],Math.floor(star),level);
    const mult=1+(M.grim(17)+M.set("TROLL_SET"))/100;
    return {points:totalPoints,bubble:Math.floor(Math.max(0,totalPoints-5000)/2000)*mult,damage:10*Math.floor(totalPoints/100)**.7*mult,
      skill:M.ola(196)===1?4*Math.floor(Math.max(0,totalPoints-4000)/100)**.7*mult:0,
      final:w.event(0)*4*Math.floor(totalPoints/1000)**.4*mult};
  }
  return {score,points,forPlayer};
});
