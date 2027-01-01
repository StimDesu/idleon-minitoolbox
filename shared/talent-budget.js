// Shared account and personal talent point pools from TotalTalentPoints.
function talentBudget(D,Master,r,chars,n,get){
 const sum=a=>a.reduce((s,n)=>s+(+n||0),0);
 const integer=n=>Number.isFinite(+n)?Math.max(0,Math.floor(+n)):0;
 const firstSkills=[1,2,3,4,5,6,7,8,9];
   const pet=id=>integer((get("companions")||[]).find?.(p=>+p.id===id)?.level);
   const companion=pet(20)>1?40:pet(20)?30:0;
   const val=(key,i)=>n(key,i),opt=i=>val("OptLacc",i);
   const achievements=arr=>sum(arr.map(([i,v])=>val("AchieveReg",i)===-1?v:0));
   const stamp=i=>n("StampLv",2,12+i),vault=i=>val("UpgVault",i);
   const flurbo=n("DungUpg",5,1),base=firstSkills.map((_,i)=>val("CYTalentPoints",i));
   const shiny=[0,0,0,0,0];
   D.shiny.forEach((world,w)=>world.forEach((id,j)=>{
     const v=n("Breeding",22+w,j);
     if(id<10||id>14||v<=0)return;
     let level=1;
     while(level<19&&v>Math.floor((1+level**1.6)*1.7**level))level++;
     shiny[id-10]+=2*level;
   }));
   const vial=i=>n("CauldronInfo",4,i)*(1+vault(42)/10);
   const arcade=val("ArcadeUpg",16);
   const arc=(1+Math.floor(arcade/10))*(arcade===101?2:arcade===102?6:1)*(pet(27)?2:1);
   const common=[
     vial(13)+arc+vault(1)+opt(436)+achievements([[54,5],[216,6]]),
     vial(22)+vault(6)+achievements([[76,2],[78,3],[230,8]]),
     vial(37)+vault(40)+achievements([[166,5],[170,10],[219,8]]),
     2*vial(52)+3*n("TaskZZ2",4,0)+achievements([[292,10],[295,10],[239,10],[240,15],[241,12]]),
     5*n("TaskZZ2",5,0)+val("Grimoire",45)+n("Compass",0,46)
   ].map((x,i)=>x+base[i]+companion+flurbo+stamp(i)+(i<4?shiny[i]:0));
   const guild=n("Guild",0,11),wiz=Math.max(0,...chars.filter(c=>c.tabs.includes(32)).map(c=>c.lv[0]-29));
   const sigil=+get("CauldronP2W",4,19);
   const starBase=base[5]+companion+flurbo+stamp(5)+vault(53)+shiny[4]+(wiz?1+Math.floor(wiz/6):0)+
     Math.floor(120*guild/(50+guild))+(n("BribeStatus",32)===1?33:0)+achievements([[212,10],[289,20],[305,20]])+
     ([10,25,45,100,125][sigil]||0)*(1+n("Sailing",3,16));
   // Account-wide Voidwalker stats can depend on the other preset.
   const eternal=[51,52,53,54].map(id=>Math.max(0,...chars.filter(c=>c.c===4).flatMap(c=>c.points.map(p=>2*(+p[id]||0)))));
   const hasFormula=r.CYTalentPoints!=null&&r.CauldronInfo!=null;
   const pools={};
   for(const c of chars){
     const idx=c.c<7?1:c.c<18?0:c.c<30?1:2;
     const prism=i=>String(optString).includes(D.food.calc.n2l[idx]+i+",")?2:1;
     const optString=get("OptLacc",384)||"";
     const extra=n("CauldronInfo",idx,13),boost=n("CauldronInfo",idx,1);
     const bubble=extra?(5+extra)*prism(13)*(c.c<7?1:Math.max(1,(1+2*boost/(50+boost))*prism(1))):0;
     const lv=integer(c.lv[0]),skill=d=>sum(firstSkills.map(j=>Math.floor(integer(c.lv[j])/d)));
     const personal=c.c===40?val("Arcane",33):c.c===29?n("Compass",0,56)+n("Compass",0,67):c.c===14?val("Grimoire",32):0;
     const levels=[3*(lv-1)+skill(1)-3,3*(lv-6)+skill(2),3*(lv-29)+skill(2),
       3*Math.min(lv-89,100)+2*Math.max(0,lv-189)+skill(5)+Math.floor(integer(c.lv[14])/2),
       3*(lv-249)+skill(5)+personal];
     const budget=levels.map((x,j)=>integer(x+common[j]+(j<4?bubble:0)));
     if(c.c===4)budget[3]=1+companion;
     if(c.c===16)budget[4]=Master.royalPoints(D.master,n,get);
     budget.push(integer(lv-1+skill(1)-3+starBase));
     pools[c.i]={budget,hasFormula:hasFormula&&lv>0};
   }
   return {pools,eternal,portals:opt(158),bubbles:[0,1,2,3].map(i=>n("CauldronInfo",i,i===3?0:1))};
 }
if(typeof module!=="undefined")module.exports=talentBudget;
