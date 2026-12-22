// Model TotalTalentPoints separately from the editorial allocation priorities.
const Builds=(()=>{
 const sum=a=>a.reduce((s,n)=>s+(+n||0),0);
 const integer=n=>Number.isFinite(+n)?Math.max(0,Math.floor(+n)):0;
 const symbols=[149,374,539];
 const sources=[119,299,494,44];
 const statLinks=[[81,143],[293,368],[488,533]];
 const firstSkills=[1,2,3,4,5,6,7,8,9];
 const stars=D.order.slice(615,660).filter(i=>D.talents[i]);
 const starPage=id=>Math.floor((D.order.indexOf(id,615)-615)/15)+1;
 const eff=(id,n)=>n?Advisor.effect(D.talents[id][2],n)||0:0;
 function inputs(r,chars,n,get){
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
 // Explicit lists are ordered within a tab. One-point unlocks precede long investments.
 const combat=[5,6,87,267,447,76,77,13,9,86,266,446,0,1,93,97,95,94,98,90,91,92,99,274,284,277,278,273,270,271,272,279,457,455,454,452,450,451,459,453,20,18,26,29,28,21,19,22,25,15,16,31,33,41,35,30,
  110,108,109,105,106,107,124,125,120,121,123,122,290,289,285,286,288,287,302,304,305,300,301,303,483,490,481,482,480,485,487,491,499,469,467,466,465,470,468,
  168,167,165,169,166,178,170,135,136,137,138,139,140,318,319,360,316,317,320,328,315,361,364,362,363,365,498,499,495,496,497,508,500,529,525,526,527,528,530,
  588,599,587,590,591,585,586,592,594,589,425,421,423,426,424,420,422,427,198,200,196,195,197,199,201,202,48,58,50,55,56,46,47];
 const profession=[89,269,449,85,263,445,75,78,100,101,102,103,104,98,99,281,282,283,265,280,460,461,462,463,464,458,28,29,25,41,43,42,32,38,39,
   115,116,117,118,133,132,131,130,295,296,297,298,310,311,313,312,491,492,493,490,476,477,478,
   142,367,532,146,147,148,145,178,177,176,175,326,327,373,372,371,370,506,535,536,537,538,
   595,596,598,597,430,431,432,204,205,206,207,59,56,43,57,55];
 const passive=[144,178,328,508,59,56,55,58,506,373,372,177,326,327,434,429,431,432,433,204,208,209,206,205,596,598,597,595,593,428,203,133,132,491,492,493,130,131,535,536,537,538,371,370,175,176,146,147,148,141,366,531];
 const starCombat=[632,640,645,619,647,655,652,620,616,653,628,631,654,638,658,649,656,641,639,644,643,657,627,629,642,618,617];
 const starSkill=[621,650,637,646,636,625,617,635,631,650,652,620,633,628,634,617,639,651];
 const risky=new Set([24,40,325,626,630]);
 function order(c,mode,star){
   if(star)return mode===2?[...starSkill,...starCombat]:mode===1?[621,624,650,633,615,651,...starCombat,...starSkill]:[...starCombat,...starSkill];
   const main=c.c<6?13:c.c<18?10:c.c<30?11:12;
   const hit=c.c<6?13:c.c<18?12:c.c<30?10:11;
   return mode===2?[...profession,main,8,17,...passive,...combat,hit]:mode===1?
    [88,268,448,79,141,366,531,58,110,93,274,304,364,6,5,main,hit,9,8,17,627,...passive,...combat,...profession]:
    [6,5,main,hit,588,483,168,498,529,8,17,...combat,...passive,...profession];
 }
 function calculate(s,c,mode,preset=0,config={},minimum=false){
   const {portals,eternal,bubbles,pools}=s.buildInfo;
   const pid=c.active^preset,orig=c.points[preset],p={},sections=[];
   const ids=c.tabs.map(t=>D.order.slice(15*(t-1),15*t).filter(id=>D.talents[id]));
   const starIds=stars.filter(id=>integer(c.cap[id])||c.points.some(q=>integer(q[id])));
   const bonus=(id,pts,which)=>Library.talentBonus(c,id,c.base+s.lib.slug+
    sum(symbols.map(i=>Library.symbol(integer(pts[i]))))+
    (c.arctis||integer(pts[505])%10===1?c.minor:0),c.super[which].includes(id)?50:0);
   const level=(id,pts=p,which=pid)=>integer(pts[id])?integer(pts[id])+bonus(id,pts,which):0;
   function links(t,pts,which){
     const lv=id=>level(id,pts,which);
     if(t===0)return lv(275);
     if(t===1)return sum(sources.map(lv));
     if(t===3&&c.c===4)return lv(34)+(lv(45)?30*portals:0);
     if(t===5)return lv(8)+lv(17)+Math.floor(eff(622,lv(622)));
     return 0;
   }
   const maxInvested=id=>Math.max(...c.points.map(q=>integer(q[id])));
   function limit(id){
     const cap=integer(c.cap[id]);
     if(id>=615)return Math.max(cap,maxInvested(id));
     if(id>=10&&id<=12||id===23){
       const i=id===23?3:id-10;
       const add=i===3?level(38):sum(statLinks[i].map(q=>level(q)));
       const family=c.c===4?2*integer(p[51+i]):eternal[i];
       return 100+add+family;
     }
     if(id===75)return 100+2*level(38);
     if(id===79)return 100+Math.min(level(39),bubbles[3]);
     const boost={87:114,86:129,266:294,267:309,446:474,447:489}[id];
     if(boost)return Math.max(cap,100+Math.min(level(boost),bubbles[id<100?0:id<300?1:2]));
     return cap||100;
   }
   // Source tabs first. The same star point pool covers all star pages.
   const sequence=c.c===4?[2,3,1,0,5]:[3,2,1,0,4,5];
   for(const t of sequence){
     const star=t===5,group=star?starIds:ids[t];
     if(!group?.length)continue;
     const observed=Math.max(0,...c.points.map((q,j)=>sum(group.map(id=>integer(q[id])))-links(t,q,c.active^j)));
     const inferred=pools[c.i].hasFormula?pools[c.i].budget[t]:0;
     const manual=config[t]!=null;
     const base=manual?integer(config[t]):minimum?observed:Math.max(observed,inferred);
     let remaining=base+links(t,p,pid);
     const rows=group.map(id=>({id,talent:D.talents[id],n:integer(orig[id]),cap:limit(id),target:0}));
     const byId=new Map(rows.map(r=>[r.id,r]));
     function give(id,upto=Infinity){
       const r=byId.get(id);
       if(!r||remaining<=0)return;
       const amount=Math.min(remaining,Math.min(r.cap,upto)-r.target);
       if(amount<=0)return;
       const old=links(t,p,pid);
       r.target+=amount;p[id]=r.target;remaining-=amount;
       remaining+=links(t,p,pid)-old;
     }
     // Preserve second-god selection and speedrun source. Stonks gives points back.
     give(505,integer(orig[505]));
     give(325,integer(orig[325]));
     give(45,1);
     for(const id of symbols)give(id,Math.max(1,Math.floor(limit(id)/20)*20));
     if(star&&byId.has(622))give(622,31);
     if(c.c===4)give(34);
     const targets=[...new Set([...order(c,mode,star),...group])].filter(id=>byId.has(id)&&id!==505&&!risky.has(id)&&id!==622);
     if(c.c===16&&t===4){
       for(const [id,limit] of Master.royalSteps(mode))give(id,limit);
     }else for(const id of targets)give(id,1);
     for(const id of [38,81,293,488,143,368,533,51,52,53,54])give(id);
     if(!star){
       if(mode===0)for(const id of [588,599,483,197]){
         const step=id===483?200:50;
         if(byId.has(id))give(id,Math.max(1,Math.floor((limit(id)+bonus(id,p,pid))/step)*step-bonus(id,p,pid)));
       }
       give(49,Math.floor(Math.min(limit(49),250)/25)*25);
       for(const id of [44,119,299,494])give(id);
     }
     for(const id of targets){
       if(symbols.includes(id))continue;
       if(id===49)continue;
       else if(id===588)give(id,Math.max(1,Math.floor((limit(id)+bonus(id,p,pid))/50)*50-bonus(id,p,pid)));
       else give(id);
     }

     for(const id of [24,40,325,626,630])give(id,integer(orig[id]));
     sections.push({t,rows,base,manual,minimum,observed,inferred,linked:links(t,p,pid),remaining,spent:sum(rows.map(r=>r.target))});
   }
   for(const sec of sections)for(const r of sec.rows){
     r.before=level(r.id,orig,pid);r.after=level(r.id);r.bonus=bonus(r.id,p,pid);
     r.page=sec.t===5?starPage(r.id):sec.t+1;
     r.slot=D.order.indexOf(r.id,sec.t===5?615:15*(c.tabs[sec.t]-1))%15+1;
   }
   return {bar:hotbar(sections,mode,c.bars[preset]),sections:sections.sort((a,b)=>a.t-b.t),pid,mode};
 }
 // Auto checks the first four pages in order. AFK damage and kill factors
 // multiply across all pages. Utility actions are deliberately opt-in.
 const active=[
   168,167,227,165,318,498,529,198,423,302,19,
   94,273,288,490,481,526,315,135,107,468,
   525,482,527,480,497,467,495,496,466,465,
   316,317,360,286,285,362,363,361,300,301,270,
   120,121,136,137,105,106,91,90,46,15,30,451,450,122
 ];
 const controls=[585,588,195,420,225,586,196,421,226,234,429];
 const jobs=[94,273,100,115,460,635,310,130,639,370,586,196,421,226];
 function hotbar(sections,mode,current){
   const learned=new Map(sections.flatMap(x=>x.rows).filter(r=>r.target>0&&D.moves[r.id]).map(r=>[r.id,r]));
   const attacks=[...learned.keys()].filter(id=>{
     const [activity,d,k]=D.moves[id];
     return activity===0&&(d>1||k>1);
   });
   const weight=id=>{
     const [,d,k]=D.moves[id],lv=learned.get(id).after;
     return d*k*(1+lv/(lv+100))**((d>1)+(k>1));
   };
   // Keep short cooldown loops free of filler casts once the core is learned.
   const rotation=[529,481,526,525].every(id=>learned.has(id))?[529,490,481,525,526,482]:
     [168,167,165,120].every(id=>learned.has(id))?[168,167,227,165,94,120,121]:active;
   const priority=mode===2?jobs:mode===1?attacks.sort((a,b)=>weight(b)-weight(a)):[...rotation,...controls];
   const slots=priority.filter(id=>learned.has(id)).slice(0,24).map((id,i)=>{
     const row=learned.get(id),from=current?.indexOf(id)??-1;
     return {id,index:i,from,level:row.after,unlock:!row.n,manual:D.moves[id][0]===-2};
   });
   const extra=(current||[]).flatMap((id,index)=>id!=null&&!slots.some(x=>x.id===id)?[{id,index}]:[]);
   return {slots,extra,known:current!=null};
 }
 return {inputs,calculate};
})();
