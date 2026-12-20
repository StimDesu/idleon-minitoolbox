// Calculation core. Inputs are immutable. Keys are physical slots, not pet types.
const SpicePlan = (() => {
  const names = 'Fighter Defender Forager Fleeter Breeder Shiny Mercenary Boomer Sniper Amplifier Tsar Rattler Cursory Fastidious Flashy Opticular Monolithic Alchemic Badumdum Defstone Targeter Looter Refiller Eggshell Lazarus Trasher Miasma Converter Heavyweight Fastihoop Ninja Superboomer Peapeapod Borger'.split(' ');
  const gather = new Set([2,3,13,14,15,16,17,18,20,21,22,23,25,26,27,33]);
  function power(rows,i){
    const row=rows[i], above=rows[i-1]||[], has=g=>row.some(p=>p.g===g);
    const fighter=row.some(p=>p.g>=0 && p.g!==4 && p.g!==5 && !gather.has(p.g));
    const unique=new Set(row.map(p=>p.g<0?0:p.g)).size===4;
    let sum=0, factor=1;
    row.forEach(({g,v},j)=>{
      if(!gather.has(g)) return;
      let mult=1;
      if(g===2) mult=2;
      if(g===15 && row.every(p=>v>=p.v)) mult=3;
      if(g===20 && above[j]?.g===20) mult=5;
      if(g===33 && above.some(p=>p.g===2)) mult=10;
      sum+=v*mult;
      if(g===3) factor*=1.3;
      if((g===13 && fighter)||(g===14 && !fighter)) factor*=1.5;
    });
    if(has(26) && unique) factor*=4;
    for(let r=i-1;r<=i+1;r++) for(const p of rows[r]||[]) if(p.g===18) factor*=1.2;
    return sum*factor;
  }

  // Allocate exact fractional costs. Each kitchen consumes a distinct spice for a given goal.
  function budget(options,limit){
    const plan=options.map(o=>({...o,n:0,spent:0,gain:0}));
    for(let step=0;step<limit;step++){
      let best=null, value=0;
      for(const o of plan){
        const price=o.cost(o.n), ratio=(o.rate(o.n+1)-o.rate(o.n))/price;
        if(price>0 && o.spent+price<=o.stock && ratio>value){
          best=o; value=ratio;
        }
      }
      if(!best) break;
      best.spent+=best.cost(best.n++);
      best.gain=best.rate(best.n)-best.rate(0);
    }
    for(const o of plan){
      o.next=o.cost(o.n);
      o.short=Math.max(0,o.next+o.spent-o.stock);
    }
    return plan;
  }

  function optimize(pets,stored,count,weights,limit,loss,pinned=new Set()){
    const pet=x=>x && x[0] && x[0]!=='none' && names[+x[1]] && +x[2]>0
      ? {id:String(x[0]),g:+x[1],v:+x[2]} : {g:-1,v:0};
    const rows=Array.from({length:count},(_,i)=>Array.from({length:4},(_,j)=>pet(pets[27+4*i+j])));
    const bank=Array.from(stored,pet);
    const before=rows.map((_,i)=>power(rows,i)), steps=[];
    // Preserve combat slots. Vacancies may only be filled from storage.
    const slots=[];
    rows.forEach((row,i)=>{
      if(i>=14) return;
      row.forEach((p,j)=>{
        if((gather.has(p.g)||pets[27+i*4+j]?.[0]==="none")&&!pinned.has(27+i*4+j)) slots.push({i,j});
      });
    });
    const firstBank=slots.length;
    bank.forEach((p,j)=>{if(gather.has(p.g) && !pinned.has(-1-j)) slots.push({i:-1,j})});
    const group=a=>a.i<0?bank:rows[a.i];
    const get=a=>group(a)[a.j];
    function swap(a,b){
      const x=get(a); group(a)[a.j]=get(b); group(b)[b.j]=x;
    }
    let current=before.slice();
    for(let n=0;n<limit;n++){
      let best=null,score=1e-8;
      for(let x=0;x<firstBank;x++) for(let y=x+1;y<slots.length;y++){
        const a=slots[x],b=slots[y],p=get(a),q=get(b);
        if(a.i===b.i || q.g<0) continue;
        if(p.g!==q.g && !(b.i<0 && (p.g<0 || q.g===15 && p.g===3))) continue;
        if(p.g===q.g && p.v===q.v) continue;
        swap(a,b);
        let delta=0;
        // New genes can change the rows immediately above and below.
        const affected=p.g<0?[a.i-1,a.i,a.i+1]:[a.i,b.i];
        for(const i of affected){
          if(!rows[i]) continue;
          const v=power(rows,i);
          if(v<before[i]*(1-loss)){delta=-Infinity;break}
          delta+=(weights[i]||1)*(Math.log1p(v)-Math.log1p(current[i]));
        }
        swap(a,b);
        if(delta>score){score=delta;best={a,b,p,q}}
      }
      if(!best) break;
      steps.push(best);
      swap(best.a,best.b);
      current=rows.map((_,i)=>power(rows,i));
    }
    return {before,after:current,steps,rows,bank};
  }
  return {names,gather,power,budget,optimize};
})();
if(typeof module!=='undefined') module.exports=SpicePlan;
