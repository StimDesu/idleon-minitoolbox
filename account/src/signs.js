const SignPlan=(()=>{
 const globals=[33,43,79];
 const levels={49:60,50:70,52:80,55:90,56:100};
 const names=D.signs.slice().sort((a,b)=>a.id-b.id);
 function read(chars,get,n,list){
   const flags=get("StarSg");
   if(!flags||typeof flags!=="object")return null;
   const open=names.filter(x=>Object.hasOwn(flags,x.key));
   const has=id=>open.some(x=>x.id===id);
   let shiny=0;
   const cap=n("Menagerie",2,11)>=1?30:20;
   D.shiny.forEach((world,i)=>world.forEach((bonus,j)=>{
     if(bonus!==3)return;
     const progress=n("Breeding",22+i,j);
     if(progress<=0)return;
     let level=1;
     while(level<cap&&progress>Math.floor((1+level**1.6)*1.7**level))level++;
     shiny+=Math.round(level*D.shinySigns);
   }));
   // The Rift covers IDs below the threshold, not the first N owned entries.
   const limit=n("Rift",0)>=10?5+shiny:0;
   const passive=open.filter(x=>x.id<limit&&!globals.includes(x.id));
   for(const c of chars){
     const raw=get("PVtStarSign_"+c.i);
     const ids=String(raw??"").split(",").filter(x=>/^\d+$/.test(x)).map(Number);
     c.signs={known:raw!=null,ids:[...new Set(ids)].filter(i=>names[i]&&!globals.includes(i)),chip:list(get("Lab",1+c.i)).map(Number).includes(15)};
   }
   return {open,limit,passive,slots:has(43)?3:has(33)?2:1,global:open.filter(x=>globals.includes(x.id))};
 }
 function pick(s,c,mode,focus=0,job=CardPlan.jobFor(c),risk=false){
   if(!s.signs)return null;
   const {open,passive,slots}=s.signs;
   const exists=id=>open.some(x=>x.id===id);
   const usable=id=>exists(id)&&!globals.includes(id)&&!passive.some(x=>x.id===id)&&(!levels[id]||c.lv[0]>=levels[id]);
   const stat=c.c<6?3:c.c<18?0:c.c<30?1:2;
   const attr=mode===2?({1:0,3:2,4:0,6:1,7:1,9:2,10:0,14:2})[job]??stat:stat;
   const stats=[37+attr,34,[64,68,72,71][attr],31,15+attr,attr];
   const xp=[10,52,24,2],loot=[76,14,41],respawn=[49,26],kills=[78,47],damage=[70,53,27,12,0];
   let order;
   if(mode===2){
     const special={1:[4],3:[5],4:[6],6:[7],7:[44],9:[46],10:[58],14:[60]};
     const general=[7,9].includes(job)?[50,30,25]:[10,14].includes(job)?[50,30,25,23]:[55,20,25,50,30];
     order=[...(special[job]||[]),...general,22,69,...stats,11];
   }else if(mode===1){
     const first=focus===2?[52,24,2]:focus===1?[76,14]:[...kills,...respawn];
     order=[...(risk?[28]:[]),56,19,...first,...kills,...respawn,76,14,52,24,2,...damage,...stats];
   }else{
     const first=focus===2?xp:focus===3?[...kills,...damage]:focus===5?[...respawn,...loot]:focus===4?[...respawn,76,14]:[76,14,10];
     order=[...first,...respawn,...loot,...xp,...kills,...damage,8,...stats];
   }
   const ranked=[...new Set(order)].filter(usable).map(id=>names[id]);
   const selected=ranked.slice(0,slots);
   const remove=c.signs.ids.filter(id=>!selected.some(x=>x.id===id)).map(id=>names[id]);
   return {selected,remove,alternatives:ranked.slice(slots,slots+3),offer:mode===1&&usable(28)};
 }
 return {read,pick};
})();
