function renderSpicePlan(){
  const el=$("#spicePlan");
  el.hidden=!acct;
  if(!acct){el.replaceChildren();return}
  const book=PetBook.read(acct.raw,acct.spice,D.breeding,asArr);
  const state=petState(acct);
  const tr=(ru,en)=>lang==="ru"?ru:en;
  const labels=lang==="ru"?["Скорость","Огонь","Удача"]:[L.up_speed,L.up_fire,L.up_luck];
  const control=(name,label,opts)=>`<label>${label} <select id="sp-${name}">${opts.map(([v,t])=>`<option value="${v}">${t}</option>`).join("")}</select></label>`;
  const prev=[...el.querySelectorAll(".sp-controls select")].map(s=>s.value);
  el.innerHTML=`<h2>${tr("Питомцы и кухни","Breeding & kitchens")}</h2>
    <div class="tabsbar" id="petTabs"></div><div id="petView"></div>
    <div id="sp-plan"><div class="card-head sp-controls">
    ${control("focus",L.k,[[-1,tr("Все","All")],...acct.kit.flatMap((_,i)=>ownedKitchen(i)?[[i,"#"+(i+1)]]:[])])}
    ${control("type",tr("Цель","Goal"),labels.map((v,i)=>[i,v]))}
    ${control("limit",tr("Покупок до","Upgrades up to"),[20,5,50,100].map(n=>[n,n]))}
    ${control("moves",tr("Обменов до","Swaps up to"),[5,1,3,10,20].map(n=>[n,n]))}
    ${control("loss",tr("Допустимая потеря на карте","Max loss per map"),[0,10,20,40,60].map(n=>[n,n+"%"]))}
    </div><div id="sp-results"></div></div>`;
  el.querySelectorAll(".sp-controls select").forEach((s,i)=>{if([...s.options].some(o=>o.value===prev[i]))s.value=prev[i];s.onchange=update});
  function update(){
    const val=n=>Number($("#sp-"+n).value), t=val("type"), key=["spd","fire","luck"][t];
    const cabbage=(catSums(acct.lv).KitchenEff||0)/100;
    const options=[],locked=[];
    acct.kit.forEach((kt,k)=>{
      if(!ownedKitchen(k)||val("focus")>=0&&val("focus")!==k) return;
      const i=k*2+t;
      if(!(acct.spice[i]>=0)){locked.push(k+1);return}
      const level=kt[key], sum=kt.spd+kt.fire+kt.luck;
      const base=t===0?kSpeed(k,acct.lv,acct.qty):t===1?kFire(k):kLuck(k);
      const rate=n=>t===2?1+Math.pow(5*(level+n),.85)/100:
        base*(10+level+n)/(10+level)*(1+cabbage*Math.floor((sum+n)/10))/(1+cabbage*Math.floor(sum/10));
      options.push({i,k,level,stock:acct.spice[i],cost:n=>upgCost(k,t,n),rate});
    });
    const plan=SpicePlan.budget(options,val("limit"));
    const weights=[], pct=n=>(n>0?"+":"")+(100*n).toFixed(1)+"%";
    for(const o of plan) weights[o.i]=2+5*o.short/o.next;
    const {pets,stored}=book;
    let count=0;
    while(count<14 && acct.spice[count]>=0) count++;
    const res=pets.length&&count?SpicePlan.optimize(pets.map(asArr),Array.isArray(stored)?stored.map(asArr):[],count,weights,val("moves"),val("loss")/100,state.pinned):null;
    const cost=n=>Number(n.toFixed(2)).toLocaleString(lang);
    const total=plan.reduce((s,o)=>s+o.n,0);
    const speed=plan.reduce((s,o)=>s+o.gain,0);
    const all=acct.kit.reduce((s,kt,k)=>s+(!ownedKitchen(k)?0:t===0?kSpeed(k,acct.lv,acct.qty):t===1?kFire(k):kLuck(k)),0);
    const number=(x,cls)=>`<strong style="color:var(--${cls})">${x}</strong>`;
    let html=`<p>${tr("Покупок из запаса","Affordable upgrades")} ${number(total,"blue")} · ${tr("Суммарно по всем кухням","All kitchens combined")} · ${labels[t]} ${number(pct(speed/(all||1)),"ok")}</p>
    <div style="overflow:auto"><table style="width:100%;white-space:nowrap"><thead><tr>${[L.k,tr("Специя","Spice"),tr("Уровень","Level"),tr("Есть","Stock"),tr("Потратить","Spend"),tr("Не хватает на следующий","Next shortage"),tr("Прирост","Gain")].map(x=>"<th>"+x+"</th>").join("")}</tr></thead><tbody>
    ${plan.sort((a,b)=>b.gain-a.gain).map(o=>`<tr><td>#${o.k+1}</td><td>${spiceIc(o.i,1)} ${esc(sName(o.i))}</td><td>${o.level} → <b>${o.level+o.n}</b></td><td>${cost(o.stock)}</td><td>${cost(o.spent)}</td><td>${cost(o.short)}</td><td>${number(pct(o.gain/o.rate(0)),o.n?"ok":"muted")}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">${tr("Оценка по приросту за единицу специи. Каждый вариант начинается с исходного запаса. Цены округлены только для показа.","Estimated gain per spice. Each goal starts from the original stock. Only displayed prices are rounded.")} ${locked.length?tr("Нужны новые специи для кухонь ","Unlock spices for kitchens ")+locked.join(", "):""}</p>`;
    if(res){
      const loc=({i,j})=>i<0?tr("Запас","Storage")+" #"+(j+1):territoryName(i)+" · "+tr("слот ","slot ")+(j+1);
      const pet=p=>p.g<0?tr("Пусто","Empty"):`${petFace(p.id)} ${esc(petName(p.id))} · ${SpicePlan.names[p.g]} · ${Math.floor(p.v).toLocaleString(lang)}`;
      const changes=res.before.map((v,i)=>{
        if(!v || v===res.after[i]) return "";
        const d=res.after[i]/v-1;
        return `<span class="spi">${spiceIc(i,1)} ${territoryName(i)} ${number(pct(d),d>0?"ok":"bad")}</span>`;
      }).join("");
      html+=`<h3>${tr("Обмены для сбора специй","Foraging swaps")} · ${res.steps.length}</h3>
      <div class="spices">${changes}</div>
      <ol>${res.steps.map(({a,b,p,q})=>`<li style="margin:8px 0">${loc(a)} <b>${pet(p)}</b> ↔ ${loc(b)} <b>${pet(q)}</b></li>`).join("")}</ol>
      ${res.steps.length?"":tr("В пределах ограничений выгодных обменов не найдено.","No better swaps found within these limits.")}
      <p class="note">${tr("Меняй по порядку, карты и слоты считай с 1. Проценты показывают изменение силы сбора, без пересчёта в специи в час. В приоритете дефицит после покупок. На первых 14 картах заполняет пустые слоты из запаса и меняет сборщиков. Сохраняет гены, кроме замены Fleeter на Opticular из запаса.","Swap in order, counting maps and slots from 1. Changes are foraging power, not spices per hour. Shortages after purchases take priority. Search fills vacancies from storage and swaps gatherers on the first 14 maps. Genes stay in place except for a stored Opticular replacing a Fleeter.")}</p>`;
    }else html+="<p>"+tr("Для обменов нужны питомцы и открытые специи.","Swaps need pet data and unlocked spices.")+"</p>";
    $("#sp-results").innerHTML=html;
  }
  update();
  renderPetTabs(book,state,update,tr);
}
