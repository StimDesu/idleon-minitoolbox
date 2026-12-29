// Account-wide effects reconstructed from the current save. Cached only within Impact.create.
(function(root,factory){
  if(typeof module!=="undefined" && module.exports)
    module.exports=factory(require("./skills-data"),require("./base"),require("./tome"));
  else root.CharacterBonuses=factory(SKILLS_DATA,CharacterBase,CharacterTome);
})(globalThis,(data,base,tome)=>{
  "use strict";
  const {GM}=base;
  const n=x=>Number.isFinite(+x)?+x:0, pct=x=>1+x/100;
  const parse=x=>{
    if(typeof x==="string" && /^\s*[[{]/.test(x))try{return JSON.parse(x)}catch{}
    return x;
  };
  const sum=a=>a.reduce((s,x)=>s+n(x),0);
  const distance=([x,y],[a,b])=>{
    const dx=Math.abs(x-a),dy=Math.abs(y-b);
    return .9604339*Math.max(dx,dy)+.397824735*Math.min(dx,dy);
  };
  function god(M,id,i=M.n,major=false){
    const row=(k,j)=>parse(M.A(k)?.[j]);
    const holes=(r,k)=>n(row("Holes",r)?.[k]);
    const pocket=[0,1].some(k=>holes(6,0)>k && holes(11,29+k)===id);
    const link=row("Divinity",12+i);
    const extra=n(M.A("SL_"+i)?.[505]);
    return M.comp(0)===1 || pocket || (major && M.ola(425)===id+1) ||
      (id===1 && n(row("Research",0)?.[173])>=1) || +link===id ||
      (+link>=0 && extra>0 && extra%10===id && n(row("Divinity",25))>id);
  }
  function emperor(M,at){
    const rank=M.ola(369);
    const stacks=Math.floor(rank/48)+(rank%48>31);
    return Math.floor(stacks*pct(at("Arcane",48)+M.arcade(51)+(at("Research",7,9)>28?data.rogue[28]:0)));
  }
  function laboratory(M,chars,{v,get,list,shiny,emporium}){
    const {origin,bonuses,jewels,values}=data.lab;
    const levels=sum(chars.map(c=>v("Lv0_"+c.n,12)));
    const owns=i=>v("Lab",14,i)===1 || (i>=18&&i<=20&&emporium(37)&&levels>=700*(i-17));
    const points=chars.map(({n:i})=>[v("Lab",0,2*i),v("Lab",0,2*i+1)]);
    const purple=chars.map(c=>n(c.sl[535])), lv=Math.max(0,...purple);
    const start=points[purple.findLastIndex(x=>x>0)]?.[0]??Infinity;
    const flat=2*(M.cardLv("Crystal3")+v("Meals",0,11)+v("Meals",0,25));
    let tubes=2*v("GemItemsPurchased",123);
    const width=chars.map(({n:i,chips})=>{
      const active=get("AFKtarget_"+i)==="Laboratory";
      const tube=active && tubes>0;
      if(tube)tubes--;
      if(get("Lab",0,2*i)==null || get("Lab",0,2*i+1)==null ||
        !(active || god(M,1,i,true)))return 0;
      const base=(50+2*v("Lv0_"+i,12))*(owns(5)&&distance(points[i],jewels[5])<150?1.25:1);
      const bonus=shiny[19]+(M.ola(89)>=150?20:0)+v("Meals",0,40)+12*chips.filter(x=>x===6).length+
        (tube?30:0)+(points[i][0]>=start?40*lv/(100+lv):0);
      return Math.floor((base+flat)*pct(bonus));
    });
    const first=points.findIndex((p,i)=>distance(p,origin)<width[i]);
    const linked=first<0?[]:[first];
    const near=(p,r)=>linked.some(i=>distance(p,points[i])<r);
    // Each incoming character must reach an already linked character with their own line.
    for(let k=0;k<linked.length;k++)
      points.forEach((p,i)=>{
        if(!linked.includes(i)&&distance(p,points[linked[k]])<width[i])linked.push(i);
      });
    const gemScale=near(bonuses[8],80)?(owns(19)&&near(jewels[19],80)?1.6:1.5):1;
    const extra=(near(bonuses[13],80)?50:0)+(owns(9)&&near(jewels[9],80)?30*gemScale:0);
    const radius=Math.floor(80*pct(extra)+v("TaskZZ2",3,4)+v("Dream",8)+M.win(4));
    const nodes=bonuses.map((p,i)=>(i<14||!!emporium(i-6))&&near(p,i===8||i===13?80:radius));
    const gems=jewels.map((p,i)=>owns(i)&&near(p,i>=21?100:i===9||i===19?80:radius)?values[i]*gemScale:0);
    if([7,8,9].every(i=>gems[i]))gems[10]*=2;
    if([11,13,14,15].every(i=>gems[i]))gems[12]*=2;
    const damage=(nodes[0]?(1+gems[1])*sum(list("Breeding",1).slice(0,4)):0)
      +(nodes[11]?(2+gems[17])*list("GreenStacks").length:0)+gems[10];
    return {linked,nodes,gems,damage};
  }

  function account(M,chars,state){
    const get=(key,...p)=>p.reduce((x,k)=>parse(x?.[k]),M.A(key));
    const v=(...p)=>n(get(...p));
    const list=(...p)=>{
      const row=get(...p);
      return !row || typeof row!=="object"?[]:Array.isArray(row)?row.map(parse):
        Object.keys(row).filter(k=>k!=="length").map(k=>parse(row[k]));
    };
    const flag=(field,i)=>+(!!GM.n2l[i] && String(field||"").includes(GM.n2l[i]));
    const event=i=>flag(get("OptLacc",311),i), emporium=i=>flag(get("Ninja",102,9),i);
    const rogue=i=>v("Research",7,9)>i?n(data.rogue[i]):0;
    const grid=i=>{
      const boost=get("Research",1,i);
      return n(data.grid[i])*v("Research",0,i)*pct(boost!=null&&boost>=0?n(data.gridBoost[boost]):0)
        *pct(M.comp(55)+5*Math.min(1,v("Research",0,173)*M.comp(0))+M.cloud(71)+M.cloud(72)+M.cloud(76)+rogue(53));
    };
    const exotic=i=>{
      const [base,curve]=data.exotic[i],lv=v("FarmUpg",20+i);
      return base*(curve===1?lv/(1000+lv):lv)*(list("Spelunk",50).some(k=>+k===i)?2:1);
    };
    const palette=i=>{
      const lv=v("Spelunk",9,i),stars=v("Spelunk",49,i);
      return (i===23?8*lv/(lv+25):i===34?50*lv/(lv+25):5*lv)*pct(25*v("Spelunk",18,10))
        *Math.max(1,stars+Math.floor(stars/2))*(v("Spelunk",0,8)>=1?1.5:1);
    };
    const friends=[0,0,0];
    const count=Math.min(20,2+M.comp(44)+2*M.comp(30)+event(22)+event(67));
    const upgraded=list("companions").some(c=>+c?.id===44 && c.level>=2);
    for(const entry of String(get("OptLacc",476)||"").split(";").slice(0,count)){
      const [id,score]=entry.split(",");
      if((id!=="0"&&id!=="2")||score==null)continue;
      const x=Math.min(30000,Math.max(0,n(score)));
      friends[id]=(id==="0"?100:50)*Math.min(1.5,.25+1.5*x/(x+12000))*pct(100*M.comp(30)+(upgraded?25:0));
    }
    const shiny=Array(data.shinyValue.length).fill(0);
    let shinyLevels=0;
    data.shiny.forEach((ids,w)=>ids.forEach((id,i)=>{
      const progress=v("Breeding",22+w,i);
      if(progress<=0)return;
      let lv=1;
      while(lv<(v("Menagerie",2,11)>=1?30:20) && progress>Math.floor((1+lv**1.6)*1.7**lv))lv++;
      shinyLevels+=lv;
      shiny[id]+=Math.round(lv*data.shinyValue[id]);
    }));
    const lab=laboratory(M,chars,{v,list,get,shiny,emporium});
    const kills=map=>chars.reduce((s,c)=>{
      const left=get("KLA_"+c.n,map,0);
      return s+(left==null?0:Math.max(0,n(data.maps[map])-n(left)));
    },0);
    const death=data.death.map(row=>row.map(([,map])=>kills(map)));
    const eclipse=v("Rift",0)>=20?death.slice(0,6).flat().filter(x=>x>1e9).length:0;
    const clouds=Object.entries(get("WeeklyBoss")||{}).filter(([k,x])=>k.startsWith("d_")&&+x===-1).length;
    const crops=list("FarmCrop").length;
    const mastery=v("Rift",0)<15?0:Array.from({length:18},(_,i)=>i+1).filter(i=>
      ![1,3,4,6,7,9].includes(i)&&sum(chars.map(c=>v("Lv0_"+c.n,i)))>=300).length;
    const world={v,get,list,rogue,grid,event,emporium,exotic,palette,friends,shiny,shinyLevels,lab,
      death,eclipse,clouds,crops,mastery,shimmer:Math.min(10,1+v("Sailing",3,31))};
    world.tomeBase=tome.score(M,world,chars,state);
    return world;
  }

  function apply(M,source,state){
    // Doot is inactive below Divinity 2. Keep the two lab networks separate.
    const doot=M.comp(0);
    source.worlds??=new Map();
    if(!source.worlds.has(doot))source.worlds.set(doot,account(M,source.chars,state));
    const world={...source.worlds.get(doot)};
    M.god=(id,i,major)=>god(M,id,i,major);
    M.world=world;
    const {v,rogue,event,shimmer,lab,shiny,exotic}=world;
    const bubble=M.bubble,maestro=M.maestro;
    M.exalt=()=>pct(100+v("Atoms",12)+M.pristine(20)+v("Compass",0,76)+M.set("EMPEROR_SET")+
      20*event(18)+world.palette(23)+exotic(49)+Math.round(v("Spelunk",4,3))+3*v("Spelunk",18,36)+rogue(17)+rogue(50)/100);
    const cls=v("CharacterClass_"+M.n);
    if(cls>=3&&cls<6)M.maestro=(id,index)=>index<9&&M.getbonus2(49)>=(id===43?175:25)?2*M.tal(1,id,M.n):0;
    M.merit=i=>M.ola(453)===i && v("KLA_"+M.n,250,0)<=0 ? n(data.merits[i])*pct(M.comp(161))*
      (Math.min(1,.25+(M.ola(472)===1))+(M.comp(39)+20*v("Spelunk",18,24)+M.arcade(59)+20*event(23)+rogue(51)+rogue(33))/100):0;
    M.farm=i=>(i===14?20:data.farmStat)*v("FarmRank",2,i)*Math.max(1,M.getbonus2(207))*pct(exotic(14));
    const sigil=M.sigil,statue=M.statue,grim=M.grim,vial=M.vial;
    M.vial=k=>vial(k)*(lab.nodes[10]?1:.5);
    M.sigil=i=>sigil(i)*(1+v("Sailing",3,16))*pct(M.merit(21));
    M.statue=i=>statue(i)*(v("StuG",i)>=2?1+.15*v("Sailing",3,30):1)
      *(v("StuG",i)>=3?1+2*v("Spelunk",45,0)/150:1);
    M.grim=i=>grim(i)*([9,11,26,36,39,17,32,45].includes(i)?1:pct(grim(36)));
    M.shimmer=i=>M.ola(i)*shimmer;
    const meals={};
    const global=pct(lab.gems[16]+shiny[20])*pct(M.win(26))*pct(25*M.comp(162));
    GM.meals.forEach(([base,cat],i)=>{
      const ms=v("CookMaster",0,i),t=v("Ribbon",28+i);
      const ribbon=Math.floor(5*t+Math.floor(t/2)*(4+6.5*Math.floor(t/5)))+
        Math.floor(t/4)*M.set("EMPEROR_SET")/4+Math.floor(t/10)*M.cloud(73)+Math.floor(t/20)*rogue(60);
      const mult=cat==="PxLine"?1:(1+ms/(ms+5))*pct(ribbon)*global;
      meals[cat]=n(meals[cat])+base*v("Meals",0,i)*mult;
    });
    M.meal=cat=>n(meals[cat]);
    world.tome=tome.forPlayer(M,world);
    M.bubble=k=>["W8","A9","M9"].includes(k)?M.tomeBubble(k)*world.tome.bubble:bubble(k);
    return lab.gems[4]+M.farm(19);
  }
  return {apply,god,emperor};
});
