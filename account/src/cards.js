// CardLv, Rift skill mastery and set tiers from the game. Goal weights are recommendations.
const CardPlan=(()=>{
 const mastery={1:[24,25,33,34],3:[27,28,36,37],4:[30,31,39,45],6:[32,40,41,75],7:[53,57,58],9:[52,54,55],19:[97,98,99]};
 const normalize=x=>String(x).replaceAll("_"," ").trim().toLowerCase();
 function read(chars,get,n,list,groups=D.cardGroups){
   const counts=get("Cards0");
   if(!counts||typeof counts!=="object")return null;
   const boosted=i=>new Set(String(get("OptLacc",i)||"").split(","));
   const ruby=boosted(155),six=boosted(603);
   const max=4+(n("Rift",0)>=45)+(n("Spelunk",0,2)>=1);
   const passive=new Set();
   if(n("Rift",0)>=15)for(const [skill,stats] of Object.entries(mastery)){
     if(chars.reduce((a,c)=>a+(Number(c.lv[skill])||0),0)>=300)stats.forEach(k=>passive.add(k));
   }
   if(n("UpgVault",44)>0)passive.add(12);
   const pool=[],auto=[];
   const sets=groups.map((group,id)=>{
     let total=0,owned=0;
     for(const card of group.cards){
       const qty=Number(counts[card.id])||0;
       let lv=qty>0?1:0;
       for(let j=0;j<max;j++){
         const boss=card.id==="Boss3B";
         const step=j+1+Math.floor(j/3)+(boss?0:16*Math.floor(j/4)+100*Math.floor(j/5));
         if(qty>(boss?1.5:card.req)*step**2)lv=j+2;
       }
       if(six.has(card.id))lv=7;
       else if(ruby.has(card.id))lv=Math.max(6,lv);
       if(!lv)continue;
       total+=lv;owned++;
       const row={...card,lv,value:lv*card.value};
       if(passive.has(card.stat)||card.en.includes("Passive"))auto.push(row);
       else if(card.stat)pool.push(row);
     }
     const size=group.cards.length,lv=Math.floor(total/size);
     return {id,en:group.en,ru:group.ru,owned,size,total,lv,value:Math.round(lv*group.value)};
   });
   for(const c of chars){
     const chips=list(get("Lab",1+c.i)).map(Number);
     const equipped=list(get("CardEquip_"+c.i));
     const setKey=Object.keys(get("CSetEq_"+c.i)||{}).map(normalize);
     c.deck={equipped,doubles:[chips.includes(20)?0:-1,chips.includes(21)?7:-1],
       current:sets.findIndex(x=>setKey.includes(normalize(x.en))||x.ru&&setKey.includes(normalize(x.ru))),
       slots:Math.min(10,Math.max(4+n("GemItemsPurchased",63),equipped.reduce((v,k,i)=>k&&k!=="B"?i+1:v,0)))};
   }
   return {pool,auto,sets};
 }
 const jobFor=c=>c.tabs.includes(10)?10:c.tabs.includes(8)?4:c.tabs.includes(21)?7:c.tabs.includes(20)?6:c.tabs.includes(32)?9:c.tabs.includes(33)?3:c.tabs.includes(7)?1:0;
 const jobStats={1:9,3:5,4:9,6:7,7:7,9:5,10:9,14:5,19:2};
 function pick(s,c,mode,focus=0,job=jobFor(c)){
   if(!s.cards||!c.deck)return null;
   const skill=mode===2,afk=mode===1,main=c.c<6?2:c.c<18?9:c.c<30?7:5;
   const stats=skill?jobStats[job]||main:main;
   const w=skill?{46:4,84:3,50:1,48:1,82:1,[stats]:.12,47:1}:
     {10:1,101:2,42:.3,96:1,44:.8,100:1.6,18:.3,82:.4,80:1,13:.25,19:.18,[stats]:.02};
   let sw;
   if(skill){
     const [eff,xp,gain,speed]=mastery[job]||[];
     if(eff)Object.assign(w,{[eff]:3,[xp]:1.3,[gain]:4,...(speed?{[speed]:2}:{})});
     if(job===7)Object.assign(w,{53:2,57:3,58:1.5});
     if(job===9)Object.assign(w,{52:2,54:3,55:1});
     if(job===10)w[85]=5;
     if(job===14)w[79]=5;
     if([7,9,10,14].includes(job)){delete w[46];delete w[47];w[50]=3;}
     sw=[10,14].includes(job)?{3:3,10:4,1:.3}:{2:1,5:4,3:.45,10:1,1:.25};
   }else{
     if(afk)Object.assign(w,{43:6,47:4,80:3});
     else Object.assign(w,{14:1.3,20:1,11:.2});
     const goal=focus||(afk?3:1);
     if(goal===1)Object.assign(w,{10:8,101:16,...(!afk?{14:focus ? .15 : .85}:{})});
     if(goal===5&&!afk)Object.assign(w,{14:3,10:3,101:6});
     if(goal===2)Object.assign(w,{44:4,100:8,...(!afk?{20:4}:{})});
     if(goal===3)Object.assign(w,{80:5,42:1.3,96:4});
     if(goal===4)w[11]=4;
     sw={12:2,13:goal===1?2:0,9:goal===2?4:.4,8:goal===3?2:.4,6:.25,7:afk?7:0,0:c.lv[0]<50&&goal===2?3:0};
   }
   const {equipped,doubles,slots,current}=c.deck;
   const ranked=s.cards.pool.filter(x=>w[x.stat]>0).map(x=>({...x,score:w[x.stat]*x.value,from:equipped.indexOf(x.id)}))
    .sort((a,b)=>b.score-a.score||(b.from>=0)-(a.from>=0));
   const cards=ranked.slice(0,slots);
   // Keep normal slots in place whenever the selection allows it.
   const positions=doubles.filter(i=>i>=0&&i<slots);
   const free=new Set(Array.from({length:slots},(_,i)=>i).filter(i=>!positions.includes(i)));
   const first=positions.length;
   for(let i=first;i<cards.length;i++)if(free.delete(cards[i].from))positions[i]=cards[i].from;
   cards.forEach((card,i)=>{
     card.slot=positions[i]??free.values().next().value;
     free.delete(card.slot);
     card.double=doubles.includes(card.slot);
     card.bonus=card.value*(card.double?2:1);
   });
   const sets=s.cards.sets.filter(x=>x.lv&&sw[x.id]>0).sort((a,b)=>sw[b.id]*b.value-sw[a.id]*a.value);
   return {cards:cards.sort((a,b)=>a.slot-b.slot),sets,current,slots,job,
     passive:s.cards.auto.filter(x=>w[x.stat]>0)};
 }
 return {read,pick,jobFor};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=CardPlan;
