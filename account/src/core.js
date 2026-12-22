const Advisor=(()=>{
 const parse=v=>{if(typeof v==="string")try{return JSON.parse(v)}catch{}return v};
 const num=v=>Number.isFinite(+v)?+v:0;
 const list=x=>PetBook.list(parse(x));
 const sum=x=>x.reduce((a,b)=>a+num(b),0);
 function flurboPrice(l){
   return Math.floor(1+(1.7*l)**1.05*(1.027+(l-30)/(l+30)*.01*Math.floor((l+970)/1000))**l);
 }
 // Reviewed recommendations by goal: balanced, active combat, skilling. Never infer donors from missing ranks.
 const priority=[
  [588,49,483,200,425,599,198,421,196,586,149,374,539,168,498,529,167,490,32,59,43,56,328,178,373,506,55,508,132,371,372,146,326,327,133,130,131,175,177,204,205,206,208,429,434,596,598,491,492,144,590,591,423,426,427,201,9,6,5],
  [588,483,529,168,498,167,198,200,425,426,599,302,525,481,482,490,587,590,591,421,423,424,197,199,201,586,196,427,6,5,9,93,124,165,274,304,318,319,364,454,485,499,47,46],
  [49,59,32,43,56,132,133,130,131,145,146,147,148,175,177,178,326,327,328,371,372,373,310,311,313,506,535,536,537,538,490,491,492,493,204,205,206,207,430,431,432,595,596,597,598,85,89,263,269,445,449,100,101,102,103,104,115,116,117,118,280,281,282,283,295,296,297,298,460,461,462,463,464,475,476,477,478]
 ];
 const protect=new Set([8,10,11,12,23,34,44,45,75,79,81,86,87,119,143,149,195,266,267,293,299,368,374,420,446,447,488,494,505,533,539,585]);
 const donors=[
  [593,428,203,484,303,458],
  [593,428,203,484,303,458,538,312,147,89,269,449,100,115,295,460],
  [593,428,203,484,303,458,46,47,48,90,91,105,106,120,121,270,271,285,286,300,301,450,451,465,466,480,88,268,448]
 ];
 function effect(params,n,j=0){
   if(!n)return 0;
   const a=+params[j],b=+params[j+1];
   switch(params[j+2]){
     case "add":return b?((a+b)/b+.5*(n-1))/(a/b)*n*a:n*a;
     case "addDECAY":return n*a;
     case "decay":return a*n/(b+n);
     case "decayMulti":return 1+a*n/(b+n);
     case "bigBase":return a+b*n;
     case "intervalAdd":return a+Math.floor(n/b);
     case "reduce":return a-b*n;
     default:return null;
   }
 }
 function skills(s,c,preset,goal,useMerits=1,pins=new Set(),focus=-1,spare=0){
   const p=c.points[preset],pid=c.active^preset,rows=[],moves=[],used=new Set();
   const common=c.base+s.lib.slug+[149,374,539].reduce((v,i)=>v+Library.symbol(num(p[i])),0)+(c.arctis||num(p[505])%10===1?c.minor:0);
   for(const [idx,tab] of c.tabs.entries()){
     const tier=idx+1;
     const group=[];
     for(let j=0;j<15;j++){
       const id=D.order[(tab-1)*15+j],talent=D.talents[id];
       if(!talent||used.has(id))continue;
       used.add(id);
       const n=Math.max(0,num(p[id])),cap=num(c.cap[id])||100;
       const bonus=Library.talentBonus(c,id,common,c.super[pid].includes(id)?50:0);
       const now=n?n+bonus:0;
       const targetRank=id===focus?0:focus>=0?-1:priority[goal].indexOf(id),donor=donors[goal].indexOf(id);
       const step=({588:50,599:50,49:25,483:200,149:20,374:20,539:20,32:40})[id];
       const next=step?step*(1+Math.floor(now/step)):0;
       const target=next?Math.max(1,next-bonus):cap;
       const locked=protect.has(id)||pins.has(id)||n>cap||c.super[pid].includes(id);
       const can=donor>=0&&!locked&&n>1&&targetRank<0;
       const want=(id!==429||s.medals>0||focus===id)&&(n>0||goal!==0||focus===id)&&targetRank>=0&&!pins.has(id)&&n<cap&&target<=cap&&!(id===49&&target>250)&&!(id===483&&target>400);
       const row={id,talent,tab,tier,j,n,cap,bonus,now,target,targetRank,donor,locked,can,want,next,after:n};
       rows.push(row);group.push(row);
     }
     const eligible=c.c!==4||tier!==4;
     const merit=eligible&&useMerits?(s.merits.find(x=>x.tier===tier)?.gain||0):0;
     const dungeon=eligible&&useMerits===1?(s.flurbo?.gain||0):0;
     const free=merit+dungeon;
     let extra=group.some(x=>x.id===focus)?spare:0;
     const pool=group.filter(x=>x.can).sort((a,b)=>a.donor-b.donor);
     for(const to of group.filter(x=>x.want).sort((a,b)=>a.targetRank-b.targetRank)){
       const need=to.target-to.n,avail=extra+free+sum(pool.map(x=>x.after-1));
       if(!avail||to.next&&avail<need)continue;
       const amount=Math.min(avail,need),manual=Math.min(amount,extra),grant=Math.min(free,amount-manual);
       let remaining=amount-grant-manual;
       const from=[];
       for(const x of pool){
         const take=Math.min(remaining,x.after-1);
         if(take>0)from.push({x,start:x.after,end:x.after-take,take});
         x.after-=take;remaining-=take;
       }
       to.after+=amount;
       moves.push({to,from,grant,manual,amount,tier,merit:Math.min(merit,grant),dungeon:Math.max(0,grant-merit)});
       break; // One change per tab before the next import.
     }
   }
   return {rows,moves:moves.sort((a,b)=>a.to.targetRank-b.to.targetRank),pid,common};
 }
 function read(input){
   const src=parse(input),r=parse(src?.data)||src;
   if(!r||typeof r!=="object")throw Error("JSON");
   const get=(k,...idx)=>idx.reduce((v,i)=>parse(v)?.[i],parse(r[k]));
   const n=(...args)=>num(get(...args));
   const metrics={},warnings=[],merits=[],rows=k=>list(r[k]).map(list);
   const player={...r,playerNames:parse(src.playerNames||src.charNames||r.playerNames||r.charNames),companions:src.companions||r.companions};
   let lib=null;
   if(Array.from({length:12},(_,i)=>get("SL_"+i)&&get("SM_"+i)&&n("CharacterClass_"+i)).some(Boolean))lib=Library.read(player,D);
   const chars=lib?.chars||[];
   if(lib){
     metrics.level=sum(chars.map(c=>c.lv[0]));
     if(r.AchieveReg)metrics.checkout=lib.progress;
     if(r.OptLacc!=null)metrics.books=lib.books;
     if(r.Tower!=null)metrics.maxBook=lib.max;
   }
   for(const [world,tier,per] of [[6,5,5],[5,4,3]]){
     const level=n("TaskZZ2",world-1,0),money=n("TaskZZ4",world);
     if(get("TaskZZ2",world-1,0)==null)continue;
     const spend=Math.max(0,Math.min(20-level,money));
     metrics["merit"+world]=level;
     if(level<20&&chars.some(c=>c.c!==4&&c.tabs.length>=tier))merits.push({tier,world,level,spend,gain:spend*per,per});
   }
   const s={lib,chars,metrics,merits,warnings,stamps:[],bubbles:[],masters:[],slab:[],kitchens:[],moves:[],books:[]};
   s.medals=list(get("Compass",3)).length;
   if(get("DungUpg",5,1)!=null&&get("OptLacc",73)!=null){
     const level=n("DungUpg",5,1),stock=n("OptLacc",73);
     let spend=0,gain=0;
     while(level>=0&&level+gain<50&&spend+flurboPrice(level+gain)<=stock)spend+=flurboPrice(level+gain++);
     s.flurbo={level,stock,gain,spend,next:flurboPrice(level+gain)};
     metrics.flurbo=level;
   }
   if(r.SSprog){
     const progress=rows("SSprog"),letters="_abcdefghijklmnopqrstuvwxyz";
     metrics.stars=0;s.stars=[];
     for(const st of D.stars){
       const [str="",done]=progress[st.i]||[];
       if(+done===1){metrics.stars+=st.pts;continue}
       const have=Array.from(String(str)).filter(x=>letters.includes(x)).length;
       const eligible=chars.filter(c=>!String(str).includes(letters[c.i])&&(
         st.k==="lv"&&c.lv[0]>=st.min||st.k==="skill"&&c.lv[st.s]>=st.min||st.k==="cls"&&c.c>=st.lo&&c.c<=st.hi));
       if(st.need>have&&eligible.length>=st.need-have)s.stars.push({...st,eligible:eligible.slice(0,st.need-have)});
     }
     s.stars.sort((a,b)=>b.pts/b.eligible.length-a.pts/a.eligible.length);
   }
   if(r.Lab&&chars.length){
     const tubes=n("GemItemsPurchased",123)*2;
     s.lab=chars.filter(c=>c.lv[12]>0).map(c=>({name:c.name,l:c.lv[12],mult:c.i<tubes?1.3:1})).sort((a,b)=>a.l*a.mult-b.l*b.mult)[0];
     metrics.lab=sum(chars.map(c=>c.lv[12]));
   }
   if(r.StampLv){
     metrics.stamps=sum(rows("StampLv").map(sum));
     s.stamps=D.stamps.map(t=>({...t,level:n("StampLv",2,t.i),max:n("StampLvM",2,t.i)})).filter(t=>t.level>0);
   }
   if(r.CauldronInfo){
     metrics.alchemy=sum(rows("CauldronInfo").slice(0,4).map(sum));
     for(const t of D.bubbles){
       const level=n("CauldronInfo",3,t.i);
       if(level<=0)continue;
       const p=[t.a,t.b,t.type];
       s.bubbles.push({...t,level,now:effect(p,level),next:effect(p,level+10)});
     }
   }
   if(lib&&lib.built){
     const ranked=Library.rank(lib,D,{char:-1,preset:2,max:lib.max,slug:lib.slug,extra:{}});
     s.books=ranked.filter(x=>x.book&&x.n>0&&!D.excluded.includes(x.id));
   }
   if(r.Cards1!=null)metrics.slab=list(r.Cards1).length;
   if(r.Sailing){
     const arts=list(get("Sailing",3));
     if(arts.length){
       metrics.artifacts=sum(arts);
       s.artifacts=arts;
       if(metrics.slab!=null)for(const [id,rate] of [[18,3],[20,15]]){
         const tier=num(arts[id]),base=rate*Math.max(0,Math.floor((metrics.slab-500)/10));
         s.slab.push({id,tier,base,bonus:base*tier});
       }
     }
     try{
       const sea=Sailing.read(r,D.sea);
       const opts={threshold:5,hours:8,mode:"auto",target:-1,tier:sea.maxTier,min:sea.min,capacity:sea.capacity,clear:false,speed:1,loot:1,find:1,odd:960,pct:0};
       const plan=Sailing.plan(sea,opts);
       if(plan.gain>=5)s.fleet={gain:plan.gain,loss:plan.loss,changes:plan.proposed.filter(x=>x.edits).map(x=>[x.b.id+1,x.c.id+1,x.r.name])};
     }catch{warnings.push("Sailing")}
   }
   if(r.Cooking&&r.Meals){
     metrics.meals=sum(list(get("Meals",0)));
     metrics.kitchen=sum(rows("Cooking").map(x=>sum(x.slice(6,9))));
     try{
       const {acct,upgCost,speed,cabbage}=kitchenModel(JSON.stringify(player),D.food);
       const options=acct.kit.flatMap((x,k)=>{
         const stock=acct.spice[2*k],l=x.spd,total=l+x.fire+x.luck;
         if(x.st<=0||stock<0)return [];
         const base=speed(k);
         return [{k,level:l,stock,cost:j=>upgCost(k,0,j),rate:j=>base*(10+l+j)/(10+l)*(1+cabbage*Math.floor((total+j)/10))/(1+cabbage*Math.floor(total/10))}];
       });
       const purchases=SpicePlan.budget(options,20);
       s.kitchens=purchases.filter(x=>x.n).map(x=>({k:x.k,level:x.level,spent:x.spent,count:x.n,gain:100*x.gain/x.rate(0)})).sort((a,b)=>b.gain-a.gain);
       let count=0;while(count<14&&acct.spice[count]>=0)count++;
       if(r.Pets&&count){
         const plan=SpicePlan.optimize(rows("Pets"),rows("PetsStored"),count,[],1,0);
         if(plan.steps.length)s.swap={...plan.steps[0],before:plan.before,after:plan.after};
       }
     }catch{warnings.push("Cooking")}
   }
   if(r.Arcane||r.Compass||r.Grimoire||r.RoyalG){
     try{
       for(const t of Master.read(player,D.master).trees){
         if(!t.known)continue;
         metrics["tree"+t.k]=t.total;
         const owner=t.owners[0];if(!owner||!t.equipped)continue;
         if(t.k===3){const {row,wait}=Master.royalPlan(t);s.masters.push({t,owner,row,wait});continue}
         Object.assign(t,Master.gearStats(owner.gear));
         const b=owner.builds[0],p=Master.plan(t,D.master,b.lv,0,40,10);
         s.masters.push({t,owner,row:p.queue[0],wait:p.missing[0]});
       }
     }catch{warnings.push("MasterClass")}
   }
   if(!Object.keys(metrics).length)throw Error("profile");
   s.moves=chars.flatMap(c=>skills(s,c,0,0).moves.map(move=>({c,move}))).sort((a,b)=>a.move.to.targetRank-b.move.to.targetRank);
   for(const c of chars)c.bars=["AttackLoadout_","AttackLoadoutpre_"].map(prefix=>{
     const raw=get(prefix+c.i);
     return raw==null?null:list(raw).slice(0,10).flatMap(page=>{
       const slots=list(page);
       return Array.from({length:6},(_,i)=>D.moves[Number(slots[i])]?Number(slots[i]):null);
     });
   });
   s.signs=SignPlan.read(chars,get,n,list);
   s.cards=CardPlan.read(chars,get,n,list);
   s.buildInfo=Builds.inputs(player,chars,n,(k,...idx)=>k==="companions"?parse(player.companions):get(k,...idx));
   return s;
 }
 return {read,skills,effect,flurboPrice};
})();
