const Library=(()=>{
  function decode(v){
    if(typeof v==="string"){try{return JSON.parse(v)}catch{return v}}
    return v;
  }
  function list(v){
    v=decode(v);
    if(Array.isArray(v))return v;
    if(!v||typeof v!=="object")return [];
    const n=Object.keys(v).reduce((max,k)=>/^\d+$/.test(k)?Math.max(max,+k+1):max,0);
    return Array.from({length:Math.min(4096,n)},(_,i)=>v[i]);
  }
  const num=x=>Number.isFinite(+x)?+x:0;
  function path(c){
    if(c<6)return Array.from({length:c},(_,i)=>i+1);
    const base=6+12*Math.floor((c-6)/12), n=c-base;
    if(n>=8)return [...path(c-4),c];
    if(n>=4)return [...path(base+Math.ceil((n-1)/2)),c];
    return n>1?[base,base+1,c]:n?[base,c]:[base];
  }
  function read(input,D){
    const raw=decode(input), r=raw?.data?.CharacterClass_0!=null?raw.data:raw;
    if(!r)throw Error("profile");
    const get=(k,...idx)=>num(idx.reduce((a,i)=>decode(a)?.[i],r[k]));
    const chars=[];
    for(let i=0;i<12;i++){
      const c=get("CharacterClass_"+i);
      if(!D.classes[c]||c<=0||!r["SM_"+i]||!r["SL_"+i])continue;
      const lv=list(r["Lv0_"+i]);
      chars.push({i,c,royalCap:get("RoyalG",2,55),name:String(list(raw.playerNames||r.playerNames)[i]||"#"+(i+1)),lv,
        active:get("PlayerStuff_"+i,1)===1?1:0,cap:list(r["SM_"+i]),
        points:[list(r["SL_"+i]),list(r["SLpre_"+i])],tabs:path(c)});
    }
    if(!chars.length)throw Error("characters");
    const ach=i=>+(get("AchieveReg",i)===-1), opt=i=>get("OptLacc",i);
    const gems=i=>get("GemItemsPurchased",i), task=(i,j)=>get("TaskZZ2",i,j);
    const art=i=>get("Sailing",3,i), atom=get("Atoms",7);
    const S=D.summon;
    let wins=0;
    for(const name of list(list(r.Summon)[1])){
      const j=S.name.indexOf(name);
      if(j>=0&&!String(name).startsWith("rift")&&+S.bonus[j]===20)wins+=num(S.val[j]);
    }
    for(let j=0;j<Math.min(100000,opt(319));j++)
      if(+S.endBonus[j%40]===20)wins+=num(S.endVal[j%40]);
    const summon=3.5*wins*(1+get("Ninja",107,8)*D.pristine/100)*(1+gems(11)/10)*
      (1+(25*art(32)+Math.min(10,task(5,4))+ach(379)+ach(373))/100);
    const low=[101,5*gems(113),4*+(get("BribeStatus",18)===1),atom];
    const high=[125,25*art(21),summon,atom>0?10:0,5*ach(145),2*get("SaltLick",4),2*task(2,2)];
    const total=a=>Math.round(a.reduce((x,y)=>x+y,0));
    const bits=String(list(r.Gaming)[12]||""), bubble=get("CauldronInfo",3,13);
    const speed=(1+.04*get("Meals",0,34))*(1+.02*atom)*(1+(
      5*get("Tower",1)+100*bubble/(60+bubble)+get("CauldronInfo",4,30)+get("StampLv",2,19)
      +30*ach(145)+(bits.includes("l")?get("Lv0_0",15):0))/100);
    const pets=list(raw.companions||r.companions);
    const pet=id=>num(pets.find(p=>p?.id===id)?.level);
    const es=Math.max(0,...chars.filter(c=>c.tabs.includes(34)).map(c=>num(c.lv[0])-69));
    const family=Math.floor(20*es/(350+es)),bigP=get("CauldronInfo",3,21);
    const common=family+ach(291)+get("Dream",12)+5*Math.floor((97+opt(232))/100)
      +get("Grimoire",39)+Math.min(5,get("Arcane",57));
    for(const c of chars){
      const lvl=num(c.lv[14]);
      c.base=common+(bits.includes("U")?Math.max(0,Math.floor((num(c.lv[0])-500)/100)):0);
      c.arctis=pet(0)>0||get("Research",0,173)>0||get("Divinity",12+c.i)===1;
      c.minor=Math.ceil(15*lvl/(60+lvl)*(1+.5*bigP/(60+bigP)));
      c.super=[0,1].map(p=>list(list(r.Spelunk)[20+c.i+12*p]).map(Number));
    }
    return {chars,low,high,min:total(low),max:total(high),speed,family,
      slug:pet(1)>=2?35:pet(1)?25:0,unknown:!pets.length,
      books:Math.max(0,Math.floor(opt(55))),elapsed:get("TimeAway","BookLib"),
      built:get("Tower",1)>0,progress:ach(145)?1000:get("AchieveReg",145),
      guaranteed:get("Lab",16,3)===1};
  }
  function wait(s,target){
    let seconds=0;
    for(let n=s.books;n<target;n++)seconds+=Math.round(14400*(1+.1*n**1.4)/s.speed);
    return Math.max(0,seconds-s.elapsed);
  }
  const symbols=[149,374,539];
  const excluded=id=>(id>=49&&id<=59)||[...symbols,505].includes(id)||id>614;
  const symbol=n=>n>0?1+Math.floor(n/20):0;
  // Weights are editorial priorities. Only discrete effects get a breakpoint boost.
  const groups=[
    ["account",115,[49,59,56,178,328,43,32]],["account",93,[508,58,55,144]],
    ["symbols",76,symbols],["alchemy",92,[483,490,491,492,529,525]],
    ["industry",84,[130,131,132,133,146,148,145,176,177,57,310,311]],
    ["world",82,[372,373,371,326,327,506,507,535,536,537,538]],
    ["combat",80,[168,498,302,167,165,169,481,482,495,496,497,499,9]],
    ["account",74,[50,51,52,53,54,42,38,39]]
  ];
  // AllTalentLV caps the common bonus before adding Super Talent levels.
  function talentBonus(c,id,common,superLv=0){
    if(excluded(+id))return 0;
    const cap=id>=225&&id<=239?num(c.royalCap):Infinity;
    return Math.max(0,Math.min(cap,common)+superLv);
  }
  function rank(s,D,o){
    const out=[];
    for(const c of s.chars){
      if(o.char>=0&&c.i!==o.char)continue;
      const seen=new Set();
      for(const tab of c.tabs){
        // Only standard class books, through elite (Voidwalker for Beginner).
        if(tab===5||tab>=6&&(tab-6)%12>=8)continue;
        for(let slot=0;slot<15;slot++){
          const id=D.order[(tab-1)*15+slot], t=D.talents[id];
          if(!t||seen.has(id))continue;
          seen.add(id);
          const which=o.preset===2?+(num(c.points[1][id])>num(c.points[0][id])):o.preset;
          const p=c.points[which], preset=c.active^which, n=num(p[id]), cap=num(c.cap[id])||100;
          const sym=symbols.reduce((sum,k)=>sum+symbol(num(p[k])),0);
          const div=c.arctis||num(p[505])%10===1?c.minor:0;
          const superLv=c.super[preset].includes(id)?50:0;
          const bonus=talentBonus(c,id,c.base+o.slug+sym+div+num(o.extra[c.i]),superLv);
          const now=n?n+bonus:0, limit=Math.max(cap,o.max), after=limit+bonus;
          const [group,weight]=groups.find(g=>g[2].includes(id))||["other",35];
          const step=id===49?25:symbols.includes(id)?20:id===483?200:id===32?40:0;
          const next=o.goal||(symbols.includes(id)&&n===0?1:step?step*(1+Math.floor(now/step)):0);
          const need=next?Math.max(1,next-bonus):0;
          const discrete=id===49||symbols.includes(id)||id===483;
          const reached=next&&now>=next, possible=next&&after>=next;
          const points=cap>n&&!(id===49&&next>250)&&!reached&&(!need||need<=cap)&&id!==505;
          const book=cap<o.max&&!reached&&(!o.goal||possible)&&(!discrete||possible)
            &&(!next||need>cap)&&id!==505&&!(id===49&&next>250);
          const goal=points?(need||cap):next&&possible&&!reached?need:limit;
          const score=weight+(id===539&&c.tabs.includes(36)?9:0)+(c.active===preset?3:0)+(possible&&!reached&&step?33:0)+(id===483&&next===200&&possible?35:0)
            +(n>=cap?22:n>0?8:-50)+Math.min(16,(limit-cap)/4);
          out.push({c,tab,slot,id,t,n,cap,preset,bonus,now,after,group,next,need,points,book,goal,score,sym,div,superLv});
        }
      }
    }
    // Keep the strongest instance first, then spread repeat purchases across the queue.
    const byScore=(a,b)=>b.score-a.score||b.now-a.now||a.c.i-b.c.i||a.id-b.id;
    const copies=new Map();
    for(const row of out.sort(byScore)){
      if(!row.book)continue;
      const key=symbols.includes(row.id)?"symbols":row.id;
      const count=copies.get(key)||0;
      row.score-=Math.min(35,count*12);
      copies.set(key,count+1);
    }
    return out.sort(byScore);
  }
  return {read,rank,wait,path,excluded,symbol,talentBonus};
})();
if(typeof module!=="undefined")module.exports=Library;
