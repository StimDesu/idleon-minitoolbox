// A move changes at most the two participating rows and their neighbours.
// Work with physical slots so the swap list can be replayed in order.
function planForage(book, pinned, engine, {focus=-1, strength=0, limit=10, allowed=null}={}){
  const empty={g:-1,v:0};
  const rows=book.maps.map(row=>row.map(p=>p||empty));
  const bank=book.bank.map(p=>p||empty);
  const score=i=>engine.power(rows,i);
  const before=rows.map((_,i)=>score(i));
  const current=before.slice(), steps=[], breeds=[];
  const slots=[],reserves=[];
  const fixed=p=>pinned.has(p.key)||!engine.gather.has(p.g);
  rows.forEach((row,i)=>row.forEach((p,j)=>{
    if(p===empty ? book.pets[27+4*i+j]?.[0]==="none" : !fixed(p)) slots.push({i,j});
  }));
  bank.forEach((p,j)=>{if(!fixed(p))reserves.push({i:-1,j})});
  const all=slots.concat(reserves);
  const get=({i,j})=>(i<0?bank:rows[i])[j];
  const set=({i,j},p)=>{(i<0?bank:rows[i])[j]=p};
  // Keep the bar growth and bonus spice passives on their original maps.
  const protectedGene=g=>g===16||g===17||g===21;
  function evaluate(a,b,p,q){
    if(p.g===q.g && p.v===q.v)return 0;
    if(p.g!==q.g && (protectedGene(p.g)||protectedGene(q.g)))return 0;
    set(a,q);
    if(b)set(b,p);
    let gain=0;
    for(const slot of [a,b]){
      if(!slot||slot.i<0)continue;
      for(let i=Math.max(0,slot.i-1);i<=Math.min(rows.length-1,slot.i+1);i++){
        if(slot===b && Math.abs(i-a.i)<=1)continue;
        const v=score(i);
        if(v+1e-8<current[i]){gain=-Infinity;break}
        gain+=(i===focus?8:1)*(Math.log1p(v)-Math.log1p(current[i]));
      }
      if(gain<0)break;
    }
    set(a,p);
    if(b)set(b,q);
    return gain;
  }
  for(let n=0;n<limit;n++){
    let best=null,value=1e-8;
    for(let x=0;x<slots.length;x++){
      const a=slots[x],p=get(a);
      for(let y=x+1;y<all.length;y++){
        const b=all[y],q=get(b);
        if(b.i<0 && q===empty)continue;
        const gain=evaluate(a,b,p,q);
        if(gain>value){best={a,b,p,q};value=gain}
      }
    }
    if(!best)break;
    const {a,b,p,q}=best;
    set(a,q);set(b,p);
    steps.push(best);
    rows.forEach((_,i)=>current[i]=score(i));
  }
  const after=current.slice(), layout=rows.map(row=>row.slice());
  const powers=[...book.maps.flat(),...book.bank].filter(p=>p&&engine.gather.has(p.g)&&p.v>0).map(p=>p.v).sort((a,b)=>a-b);
  const v=strength||Math.max(1,Math.round(powers[Math.floor(powers.length/2)]||1000));
  // Plan the next hatches sequentially. A planned hatch cannot be spent twice.
  const used=new Set();
  for(let n=0;n<5;n++){
    let best=null,value=1e-8;
    for(const a of slots){
      if(used.has(a))continue;
      const p=get(a);
      for(const g of [2,3,13,14,15,18,20,26,33]){
        if(allowed&&!allowed.has(g))continue;
        const q={g,v}, gain=evaluate(a,null,p,q);
        if(gain>value){value=gain;best={a,p,q}}
      }
    }
    if(!best)break;
    used.add(best.a);
    set(best.a,best.q);
    const changes=[];
    rows.forEach((_,i)=>{
      const next=score(i);
      if(next>current[i]+1e-8)changes.push({i,from:current[i],to:next});
      current[i]=next;
    });
    breeds.push({...best,changes});
  }
  return {before,after,layout,steps,breeds,strength:v};
}
if(typeof module!=="undefined") module.exports=planForage;
