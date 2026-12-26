const petStates=new WeakMap();
function petState(a){
  if(!petStates.has(a)) petStates.set(a,{tab:0,pinned:new Set(),gene:-1,borrow:false});
  return petStates.get(a);
}
function petName(id){
  const r=D.breeding.pets[id];
  return (lang==="ru" && r?.[2])||r?.[1]||id;
}
function petFace(id,hue=0){
  const r=D.breeding.pets[id], c=D.breeding.cell;
  return Array.isArray(r)?`<i class="pet-face" style="width:${c}px;height:${c}px;background-position:-${r[0]%10*c}px -${Math.floor(r[0]/10)*c}px;filter:hue-rotate(${hue}deg)"></i>`:"";
}
function renderPetTabs(b,state,update,tr){
  const view=$("#petView"),tabs=$("#petTabs"), data=D.breeding;
  const labels=tr(["Кухни и обмены","Инвентарь","Загон","Добыча","Арена","Новые локации"],
                  ["Kitchens & swaps","Inventory","Fenceyard","Foraging","Arena","New territories"]);
  const types=tr(["Бой","Сбор","Разведение","Блестящий"],["Combat","Foraging","Breeder","Shiny"]);
  const num=n=>Math.floor(n).toLocaleString(lang);
  const source=k=>k<0?"#"+(-k):k<27?tr("Загон ","Fence ")+(k+1):territoryName(Math.floor((k-27)/4))+" · "+((k-27)%4+1);
  function gene(g){
    const [name,type,a,p,ar,pr]=data.genes[g]||["?",-1,"",""];
    return [name,type,tr(ar||a,a),tr(pr||p,p)];
  }
  function card(p,slot,lock=true){
    if(!p) return `<span class="pet"><small>#${slot+1} · —</small></span>`;
    const [name,type,active,passive]=gene(p.g);
    const pinned=state.pinned.has(p.key), tag=lock?"button":"span";
    return `<${tag} class="pet" style="--type:${["#e67568","#50af80","#af89db","#dda932"][type]||"var(--line)"}"
      ${lock?`data-pin="${p.key}" aria-pressed="${pinned}"`:""} title="${esc(active+" · "+passive)}">
      ${petFace(p.id,p.g===5?p.hue:0)}<span><small>${pinned?"🔒 ":""}${source(p.key)}</small>
      ${esc(petName(p.id))}<br><b>${name}</b><small>${types[type]||"?"} · ${num(p.v)}</small></span></${tag}>`;
  }
  const grid=(row,lock=true)=>`<div class="pet-grid">${row.map((p,i)=>card(p,i,lock)).join("")}</div>`;
  const hint=()=>`<p class="note">${tr("Нажми на питомца, чтобы закрепить его или снять закрепление. Закреплённые исключены из обменов и подбора до смены профиля или перезагрузки.","Click a pet to toggle a lock. Locked pets are excluded from swaps and teams until reload or profile change.")} · ${state.pinned.size}</p>`;
  function inventory(){
    const genes=[...new Set(b.bank.filter(Boolean).map(p=>p.g))].sort((a,b)=>a-b);
    const shown=b.bank.filter(p=>p&&(state.gene<0||p.g===state.gene)).sort((a,b)=>state.sort?b.v-a.v:0);
    return `<div class="card-head"><b>${tr("В хранилище","Stored")} · ${shown.length}</b>
      <select id="petGene"><option value="-1">${tr("Все гены","All genes")}</option>${genes.filter(g=>g>=0).map(g=>`<option value="${g}" ${g===state.gene?"selected":""}>${data.genes[g][0]}</option>`).join("")}</select>
      <label><input id="petSort" type="checkbox" ${state.sort?"checked":""}> ${tr("По силе","By power")}</label></div>${hint()}${grid(shown)}`;
  }
  function species(g){
    return data.sources.filter(r=>r[1]===g).map(([id,,w,j])=>{
        const progress=b.unlocked[w-1];
        const left=progress==null?null:Math.max(0,j-progress);
        return {id,w,j,left};
      }).sort((a,b)=>(a.left??Infinity)-(b.left??Infinity));
  }
  function foragePlan(plan){
    const loc=({i,j})=>i<0?tr("Хранилище #","Storage #")+(j+1):territoryName(i)+tr(" · слот "," · slot ")+(j+1);
    const label=p=>p.g<0?tr("Пусто","Empty"):`${petFace(p.id)} ${esc(petName(p.id))} · <b>${gene(p.g)[0]}</b> · ${num(p.v)}`;
    const diff=(a,b)=>a?("+"+((b/a-1)*100).toFixed(1)+"%"):"+"+num(b);
    const steps=plan.steps.map(({a,b,p,q})=>`<li><b>${loc(a)}</b> ${label(p)} ↔ <b>${loc(b)}</b> ${label(q)}</li>`).join("");
    const goals=plan.breeds.map(({a,p,q,changes},idx)=>{
      const [name,,,passive]=gene(q.g);
      const choices=species(q.g).filter(s=>!state.unlockedOnly||s.left===0).map(({id,w,j,left})=>`<span style="display:inline-block">${petFace(id)} ${esc(data.pets[id][1])} · W${w} #${j} ${left==null?"":left?tr("· открыть ещё ","· unlock ")+left:"✓"}</span>`).join(" / ");
      return `<article><b>${idx+1}. ${name} → ${loc(a)}</b> · ${p.g<0?tr("пустое место","vacancy"):tr("заменить ","replace ")+label(p)}
        <div>${choices}</div><div>${esc(passive)}</div>
        <strong style="color:var(--ok)">${changes.map(c=>territoryName(c.i)+" "+diff(c.from,c.to)).join(" · ")}</strong></article>`;
    }).join("");
    return `<div class="card-head"><label>${tr("Приоритет","Priority")} <select id="forageFocus"><option value="-1">${tr("Все карты","All maps")}</option>
      ${b.maps.map((_,i)=>`<option value="${i}" ${state.focus===i?"selected":""}>${territoryName(i)}</option>`).join("")}</select></label>
      <label>${tr("Сила нового питомца","New pet power")} <input id="foragePower" type="number" min="1" max="1000000000" style="width:115px" value="${plan.strength}"></label>
      ${b.unlocked.length?`<label><input type="checkbox" id="forageUnlocked" ${state.unlockedOnly?"checked":""}>${tr("Выводить только открытые виды","Breed unlocked species only")}</label>`:""}
      <button id="forageReset">${tr("Сбросить","Reset")}</button></div>
      <h3>${tr("Перестановки из текущего запаса","Moves with owned pets")} · ${plan.steps.length}</h3>
      <p class="note">${tr("Выполняй по порядку. До 10 обменов без снижения силы сбора на других картах. Загон, бойцы и закреплённые питомцы остаются на месте. Monolithic, Alchemic и Looter сохраняют свои карты.","Apply in order. Up to 10 swaps without lowering other maps’ power. Fence pets, fighters and locked pets stay put. Monolithic, Alchemic and Looter stay on their maps.")}</p>
      ${steps?"<ol>"+steps+"</ol>":tr("Выгодных обменов не найдено.","No beneficial swaps found.")}
      <details ${state.goalsOpen===false?"":"open"} id="breedGoals"><summary><b>${tr("Кого вывести после перестановок","What to breed after swaps")} · ${plan.breeds.length}</b></summary>
      <p class="note">${tr("Каждый шаг учитывает предыдущие. Выбери один вид из строки. ✓ — вид открыт. По умолчанию сила равна медиане сборщиков (без данных — 1 000). Прирост расчётный, без учёта случайных наград.","Steps are cumulative. Choose one species per row. ✓ means unlocked. Default power is the median of your gatherers (1,000 if unknown). Estimates exclude random rewards.")}</p>
      ${goals||tr("Нет улучшений при заданной силе и закреплениях.","No improvements at this power with current locks.")}</details>
      <h3>${tr("Карты в сохранении","Saved territories")}</h3>`;
  }
  function forage(){
    const allowed=state.unlockedOnly?new Set(data.sources.filter(([,g,w,j])=>b.unlocked[w-1]>=j).map(r=>r[1])):null;
    const plan=planForage(b,state.pinned,SpicePlan,{focus:state.focus,strength:state.strength,allowed});
    return hint()+(b.maps.length?foragePlan(plan):"")+`<p>${tr("Сила сбора указана без бонуса хранилища Vault. Шкала и награды показаны на момент сохранения.","Power excludes the Vault bonus. Progress and rewards reflect the save snapshot.")}</p>`+
      (b.maps.map((row,i)=>{
        const t=b.territory[i], filled=+t?.[1]||0, need=PetBook.requirement(data.base[i],filled,row);
        const progress=Math.min(100,100*(+t?.[0]||0)/need);
        return `<article><div class="card-head"><b>${spiceIc(i,1)} ${esc(sName(i))}</b>
          <span>${tr("Запас","Stock")} ${acct.spice[i]>=0?num(acct.spice[i]):"—"} · ${tr("Сила сбора","Power")} ${num(plan.before[i])}${plan.after[i]>plan.before[i]?" → "+num(plan.after[i]):""}</span></div>
          ${t?.length?`<small>${tr("К сбору","Ready")} ${num(+t[4]||0)} · ${tr("Шкала","Bar")} ${num(+t[0]||0)} / ${num(need)} · ${progress.toFixed(1)}%</small><div class="bar"><i style="width:${progress}%"></i></div>`:""}
          ${grid(row)}
          ${plan.layout[i].some((p,j)=>p.key!==row[j]?.key)?`<b>${tr("После обменов, слоты 1–4","After swaps, slots 1–4")}</b>
            <div class="pet-grid">${plan.layout[i].map((p,j)=>card(p.g<0?null:{...p,key:27+4*i+j},j,false)).join("")}</div>`:""}</article>`;
      }).join("")||tr("Нет открытых территорий в JSON.","No unlocked territories in save."));
  }
  function breedingPlan(size,arena,pool){
    const owned=[...b.bank,...b.yard,...b.maps.flat()];
    const target=PetBook.targets(size,arena);
    const needs=PetBook.needs(size,arena,owned,pool);
    const guide=arena&&size===4?"197jgaf/equinox_pet_arena_challenge/":"1pcqjsn/whats_the_best_pet_fight_territory_line_up_from/";
    const steps=needs.sort((a,b)=>b.missing-a.missing).map(({g,need,missing,free})=>{
      const sources=species(g);
      const status=missing?tr("Вывести ещё ","Breed ")+missing:
        free<need?tr("Есть, но заняты или закреплены","Owned, assigned or locked"):tr("В наличии","Available");
      return `<article><b>${data.genes[g][0]}${need>1?" ×"+need:""}</b> · <strong style="color:var(--${missing?"blue":"ink"})">${status}</strong>
        <div>${sources.map(({id,w,j,left})=>`<span style="display:inline-flex;align-items:center;margin-right:14px">${petFace(id)}<span>${esc(data.pets[id][1])}<br><small>W${w} · #${j} ${left==null?"":left?tr("· открыть ещё ","· unlock ")+left:tr("· открыт","· unlocked")}</small></span></span>`).join("")}</div></article>`;
    }).join("");
    return `<h3>${tr("Кого вывести","Breeding goals")} · ${size} ${tr("мест","slots")}</h3>
      <p>${tr("От тыла к передовой","Back to front")} · <b>${target.map(g=>data.genes[g][0]).join(" → ")}</b></p>
      <p class="note">${tr("Для каждого гена достаточно одного из перечисленных видов. W — мир, # — место в списке разведения. Учтены также занятые и закреплённые питомцы.","Choose any listed species for each gene. W is the world, # is the breeding list position. Assigned and locked pets count as owned.")}</p>
      ${steps}
      <p class="note">${tr("Варианты для прогрессии по мотивам","Progression suggestions inspired by")} <a href="https://www.digitaltq.com/wiki/idleon/pet-breeding" target="_blank" rel="noopener">DigitalTQ</a> · <a href="https://www.reddit.com/r/idleon/comments/${guide}" target="_blank" rel="noopener">r/idleon</a></p>`;
  }
  function fight(arena){
    const thresholds=[0,4,8,12].map(i=>D.arenaWaves[i]);
    const size=2+thresholds.filter(w=>b.wave>=w).length,next=thresholds.find(w=>w>b.wave);
    const pool=[...b.bank,...(state.borrow?[...b.yard,...b.maps.flat()]:[])].filter(p=>p&&!state.pinned.has(p.key));
    const team=PetBook.team(pool,size,arena),has=g=>team.some(p=>p.g===g);
    const enemies=data.enemies[b.count];
    const front=[33,1,19,23,24].map(g=>team.find(p=>p.g===g)).find(Boolean);
    if(front)team.push(team.splice(team.indexOf(front),1)[0]);
    const title=arena?`${tr("Рекорд","Best wave")} ${b.wave??"—"} ${next?tr("· Следующий слот на волне ","· Next slot at wave ")+next:""}`:
      !b.known?tr("В JSON нет прогресса территорий","Missing territory progress"):
      enemies?esc(sName(b.count)):tr("Все обычные территории открыты","All regular territories unlocked");
    const tips=[];
    if(!has(1)&&!has(33)) tips.push(tr("Для защиты ищи Defender или Borger.","Look for Defender or Borger for protection."));
    if(has(1)) tips.push(tr("Запускай щит Defender перед залпом противника.","Time Defender’s shield just before incoming attacks."));
    if(has(33)) tips.push(tr("Поставь Borger впереди, чтобы принять первые удары.","Put Borger in front to absorb the opening hits."));
    if(has(22)) tips.push(tr("Активируй Refiller перед серией атак.","Use Refiller before a burst of attacks."));
    if(has(16)) tips.push(tr("Заморозкой Monolithic перекрывай перезарядку щита.","Use Monolithic to cover shield downtime."));
    if(arena) tips.push(has(11)?tr("Береги Rattler в тылу. Урон костей растёт с каждым броском.","Protect Rattler in the back. Bone damage builds with each throw."):tr("Для длинных боёв ищи Rattler и Badumdum.","Look for Rattler and Badumdum for sustained damage."));
    else tips.push(tr("Сохрани защиту на первый залп. Если не хватает урона, попробуй Boomer или Rattler вместо второго защитника.","Save protection for the first volley. If damage is low, try Boomer or Rattler instead of a second defender."));
    return `<h3>${title}</h3>${!arena&&b.known&&enemies?enemies.map(id=>petFace(id)+esc(petName(id))).join(" · "):""}
      <p><label><input id="borrowPets" type="checkbox" ${state.borrow?"checked":""}> ${tr("Разрешить питомцев из загона и добычи","Include fence and foraging pets")}</label></p>
      <b>${tr("Из доступных питомцев","Available team")} · ${team.length}/${size}</b>
      ${front?tr(" · От тыла к передовой"," · Back to front"):""}
      ${grid(team,false)}
      ${team.some(p=>p.key>=0)?tr("Перед боем перенеси выбранных питомцев в хранилище. Добыча на их картах изменится.","Move assigned pets into storage before battle. This changes their maps’ production."):""}
      ${team.length?`<details><summary>${tr("Способности команды","Team abilities")}</summary>${[...new Set(team.map(p=>p.g))].map(g=>{
        const [name,,active,passive]=gene(g);
        return `<p><b>${name}</b> · ${esc(active)}<br><small>${esc(passive)}</small></p>`;
      }).join("")}</details>`:""}
      ${team.length<size?tr("Не хватает свободных питомцев. Проверь закрепления и резерв.","Too few available pets. Check locks and reserves."):""}
      <ul>${tips.map(t=>"<li>"+t+"</li>").join("")}</ul>
      <p class="note">${tr("Подбор по ролям и силе внутри гена. Победа не гарантирована.","Selected by role and power within each gene. Victory is not guaranteed.")}</p>${breedingPlan(size,arena,pool)}`;
  }
  function draw(){
    tabs.innerHTML=labels.map((s,i)=>`<button aria-selected="${i===state.tab}" data-pet-tab="${i}">${s}</button>`).join("");
    $("#sp-plan").hidden=state.tab!==0;
    view.hidden=state.tab===0;
    view.innerHTML=[()=>"",inventory,()=>`<b>${labels[2]} · ${b.yard.filter(Boolean).length}/${b.capacity??"?"}</b>${hint()}${grid(b.yard)}`,forage,()=>fight(true),()=>fight(false)][state.tab]();
    const goals=$("#breedGoals");
    if(goals)goals.ontoggle=()=>{if(goals.isConnected){state.goalsOpen=goals.open;saveCooking()}};
  }
  tabs.onclick=e=>{if(e.target.dataset.petTab!=null){state.tab=+e.target.dataset.petTab;draw()}};
  view.onclick=e=>{
    if(e.target.id==="forageReset"){state.focus=-1;state.strength=0;state.unlockedOnly=false;draw();return}
    const btn=e.target.closest("[data-pin]");
    if(!btn)return;
    const k=+btn.dataset.pin;
    if(!state.pinned.delete(k))state.pinned.add(k);
    update();draw();
  };
  view.onchange=({target:t})=>{
    if(t.id==="forageUnlocked")state.unlockedOnly=t.checked;
    if(t.id==="forageFocus")state.focus=+t.value;
    if(t.id==="foragePower")state.strength=Math.min(1e9,Math.max(0,Math.round(+t.value||0)));
    if(t.id==="petGene")state.gene=+t.value;
    if(t.id==="petSort")state.sort=t.checked;
    if(t.id==="borrowPets")state.borrow=t.checked;
    draw();
  };
  draw();
}
