const $=q=>document.querySelector(q);
const store={get:k=>{try{return localStorage.getItem("sea-"+k)}catch{}},set:(k,v)=>{try{if(v===null)localStorage.removeItem("sea-"+k);else localStorage.setItem("sea-"+k,v)}catch{}}};
let lang=store.get("lang")||(navigator.language.startsWith("ru")?"ru":"en");
let s=null,o={},tab=0,pins=new Set(),error=false,loading=false,request=0;
const tr=(a,b)=>lang==="ru"?a:b;
const fmt=n=>Number(n).toLocaleString(lang,{maximumFractionDigits:2,notation:Math.abs(n)>=1e6?"compact":"standard"});
const pct=n=>n>0&&n<.0001?(n*100).toExponential(2)+"%":fmt(n*100)+"%";
const time=h=>h>=24?fmt(h/24)+tr(" д"," d"):h>=1?fmt(h)+tr(" ч"," h"):fmt(h*60)+tr(" мин"," min");
const island=r=>r?"#"+(r.i+1)+" "+r.name:"—";
const ranks=["—","Normal","Ancient","Eldritch","Sovereign","Omnipotent","Transcendent","Verisimilitude"];
function sprite(file,x,y,w,h,scale=1){
  return `<i class="sheet" style="width:${w*scale}px;height:${h*scale}px;background:url(img/${file}.png) -${x*scale}px -${y*scale}px / auto ${h*scale*(file==="boats"?3:1)}px no-repeat"></i>`;
}
const ship=b=>sprite("boats",b.frame%3*45,Math.floor(b.frame/3)*40,45,40);
const crew=c=>c?sprite("crew",Math.min(6,c.rarity)*27,0,27,35):"";
const art=id=>sprite("Arti",22*id,0,22,20);
const loot=id=>sprite("SailT",22*id,0,22,22);
const chest=id=>sprite("SailChest",42*id,0,42,36);
function bonuses(c){
  const names=tr(["Скорость","Добыча","Разведка","Артефакты","Редкий сундук"],["Speed","Loot","Cloud","Artifacts","Rare chest"]);
  return c.bonus.map((v,i)=>v?names[i]+" +"+fmt(v)+"%":"").filter(Boolean).join(" · ");
}
function button(text,key,value,active=false){
  return `<button data-${key}="${value}" aria-pressed="${active}">${text}</button>`;
}
function select(key,label,values){
  return `<label>${label}<select id="${key}">${values.map(([id,text])=>`<option value="${id}" ${o[key]===id?"selected":""}>${text}</option>`).join("")}</select></label>`;
}
const field=(key,label,min,max)=>`<label>${label}<input type="number" step="any" id="${key}" min="${min}" max="${max}" value="${o[key]}"></label>`;
const tile=(name,val)=>`<div class="box"><small>${name}</small><strong>${val}</strong></div>`;
const table=(cols,rows)=>`<div class="scroll"><table><thead><tr>${cols.map(x=>"<th>"+x+"</th>").join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
let worker=null,cached=null,failed=false;
function stopSearch(){
  if(worker)worker.terminate();
  worker=null;cached=null;failed=false;
}
function result(){
  if(!cached)cached=Sailing.plan(s,o,pins);
  return cached;
}
function deepSearch(){
  if(worker)return;
  failed=false;
  const code=$("#core").textContent+"\nonmessage=({data})=>postMessage(Sailing.plan(data.s,data.o,data.pins,true));";
  const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
  function fail(){stopSearch();failed=true;render()}
  try{
    const w=worker=new Worker(url);
    w.onmessage=({data})=>{
      if(worker!==w)return;
      stopSearch();cached=Sailing.withThreshold(data,o.threshold);render();
    };
    w.onerror=()=>{if(worker===w)fail()};
    w.postMessage({s,o,pins});
    render();
  }catch{fail()}
  finally{URL.revokeObjectURL(url)}
}
const gainText=p=>p.gain===Infinity?tr("с нуля","from zero"):fmt(p.gain)+"%";
function status(p){
  const active=p.proposed.some(t=>t.edits);
  const text=p.blocked?tr("Оставь текущую расстановку. Прирост ","Keep your fleet. Gain ")+gainText(p)+tr(" ниже порога "," is below ")+fmt(o.threshold)+"%.":
    !active?tr("Оставь текущую расстановку. Выгодных изменений не найдено.","Keep your fleet. No beneficial changes found."):
    p.noArrival?tr("Оценка долгих рейсов по отдаче за час","Long routes ranked by hourly return"):
    tr("Прирост по цели · ","Goal improvement · ")+gainText(p);
  return `<div class="row-in">
    <button class="btn" id="deep" ${worker?"disabled":""}>${worker?tr("Идёт поиск…","Searching…"):tr("Углублённый расчёт","Deep search")}</button>
    ${worker?button(tr("Остановить","Stop"),"stop",1):""}
    <small>${p.deep?tr("Углублённый","Deep"):tr("Быстрый","Quick")} · ${fmt(p.work.trials)} ${tr("проверок","evaluations")}</small>
    <strong class="ok">${text}</strong></div>
    ${failed?`<p class="bad">${tr("Не удалось запустить фоновый поиск. Показан быстрый расчёт.","Background search failed. Quick result shown.")}</p>`:""}
    ${p.loss>0?`<p class="warn">${tr("При смене капитана или острова пропадёт часть пути. Суммарно по кораблям ","Reassignment resets progress. Combined sailing time lost ")}${time(p.loss)}. ${tr("В плане такие рейсы начинаются заново. При равной отдаче сохраняем больше пройденного пути.","Affected trips restart in the forecast. Ties favor preserving progress.")}</p>`:""}`;
}
function breakdown(){
  const a=s.account;
  return `<details><summary>${tr("Бонусы аккаунта и формулы","Account bonuses & formulas")}</summary>
    <p>Davey Jones ×${fmt(s.davey)} · ${tr("Божества","Divinity")} ×${fmt(a.divine)} · ${tr("Карты","Cards")} +${fmt(a.shipCards)} · 10 AD Tablet +${fmt(a.tablet)} · Genie Lamp +${fmt(a.lamp)}% · Fauxory Tusk +${fmt(s.tusk)}%</p>
    <p>${tr("Скорость","Speed")} ×${fmt(a.speedMulti)} = ${fmt(a.divine)} × (1 + ${fmt(a.speedA)}/125) × (1 + ${fmt(a.speedB)}/125) · ${tr("Добыча","Loot")} ×${fmt(a.lootMulti)} · ${tr("Поиск","Find")} +${fmt(a.findExtra)}%, ×${fmt(a.findMulti)}</p>
    <p class="muted">${tr("Показаны множители до Davey Jones и ручных поправок. В таблице ниже для скорости и добычи указаны база корабля × бонус капитана × общий множитель. Для поиска проценты аккаунта и капитана складываются. Бонусы лаборатории, событий и активного персонажа учитываются не полностью.","Factors above precede Davey Jones and manual adjustments. In the table, speed and loot use boat base × captain × account. Find percentages add before multiplication. Lab, event and active character effects are partial.")}</p></details>`;
}
const overrides=new Set();
function defaults(){
  overrides.clear();
  return {settings:false,upgradeGoal:'routes',spend:100,threshold:Math.min(10000,Math.max(0,Number(store.get("threshold")??5))),hours:8,mode:"auto",target:-1,tier:s.maxTier,min:s.min,capacity:s.capacity,clear:false,speed:1,loot:1,find:1,odd:960,pct:0};
}
function targets(){
  if(o.mode==="art")return s.islands.filter(r=>r.open).flatMap(r=>r.arts.filter(a=>!a.locked&&a.level<o.tier).map(a=>[a.id,"#"+(r.i+1)+" "+a.name+" → "+ranks[a.level+1]]));
  return [[-1,tr("Все острова","All islands")],...s.islands.filter(r=>o.mode==="cloud"?r.scout&&r.progress<r.cloud:r.open).map(r=>[r.i,island(r)])];
}
function overview(){
  const open=s.islands.filter(r=>r.open).length;
  const found=s.islands.flatMap(r=>r.arts).filter(a=>a.level>0).length;
  const map=s.islands.map(r=>`<button data-map="${r.i}" title="${island(r)}" style="left:${r.x/9.44}%;top:${Math.min(94,r.y/4.6)}%" class="${r.open?"open":r.scout?"scout":""} ${(o.mode==="art"?r.arts.some(a=>a.id===o.target):o.target===r.i)?"chosen":""}">${r.i+1}</button>`).join("");
  return `<section class="card hero"><div><h2>${tr("Мореплавание","Sailing")} · Lv ${s.level||"—"}</h2><br>
    <div class="metrics">${tile(tr("Корабли / капитаны","Boats / captains"),s.boats.length+" / "+s.caps.length)}
    ${tile(tr("Сундуки на складе","Loot pile"),s.chestList.length+" / "+o.capacity)}
    ${tile(tr("Острова","Islands"),open+" / "+s.islands.length)}
    ${tile(tr("Найдено артефактов","Artifacts found"),found+" / "+D.arts.length)}</div></div>
    <div><div class="map">${s.islands[15].open?'<img style="left:68.64%;top:82.6%;width:11%" src="img/isle15.png">':""}${s.islands[16].open?'<img style="left:86.55%;top:35%;width:8%" src="img/isle16.png">':""}${map}</div>
    <small>${tr("Выбери остров на карте","Select an island on the map")} · <b class="ok">● ${tr("открыт","open")}</b> · <b class="warn">● ${tr("разведка","scout")}</b> · ● ${tr("закрыт","locked")}</small></div></section>`;
}
function controls(){
  const modes=[["auto",tr("Поиск артефактов","Artifact hunt")],["art",tr("Конкретный артефакт","Specific artifact")],["loot",tr("Ресурсы и золото","Resources & gold")],["cloud",tr("Открытие островов","Discover islands")]];
  return `<div class="row-in">${select("mode",tr("Цель","Goal"),modes)}
    ${o.mode!=="auto"?select("target",tr("Направление","Destination"),targets()):""}
    ${field("hours",tr("Между сборами, ч","Hours between claims"),.1,720)}
    ${field("threshold",tr("Мин. прирост плана, %","Min. plan gain, %"),0,10000)}
    <label><input id="clear" type="checkbox" ${o.clear?"checked":""}>${tr("Сначала забрать сундуки","Claim all chests first")}</label></div>
    <details id="settings" ${o.settings?"open":""}><summary>${tr("Бонусы и допущения расчёта","Bonuses and assumptions")}</summary><div class="row-in">
    ${field("min",tr("Мин. рейс, мин","Min trip, min"),15,120)}
    ${field("capacity",tr("Склад","Pile"),1,99)}
    ${select("tier",tr("Предел","Tier cap"),ranks.slice(1).map((v,i)=>[i+1,v]))}
    ${field("speed",tr("Скорость ×","Speed ×"),.01,1e15)}
    ${field("loot",tr("Добыча ×","Loot ×"),.01,1e15)}
    ${field("find",tr("Поиск ×","Find ×"),.01,1e30)}
    ${field("odd","AncientOddPerIsland",0,1e6)}${field("pct","AncientArtiPCT",0,1e6)}
    <button id="reset">${tr("Сбросить","Reset")}</button></div>
    <p class="muted">${tr("Подробный расчёт доступен во вкладке «Мой флот». Дополнительные множители аккаунта по умолчанию ×1. Для калибровки подели скорость корабля в игре до ограничения на скорость в таблице флота при ×1. Параметры сервера для высоких ступеней заданы как сценарий 960 и 0%. Время без ускорений, переотправка начинает рейс с нуля.","See My fleet for the bonus breakdown. Extra account multipliers default to ×1. Divide in-game uncapped speed by the Fleet speed at ×1 to calibrate. Higher tiers use scenario server values of 960 and 0%. No time skips. Reassignment restarts the voyage.")}</p></details>`;
}
function upgradePanel(){
  const p=Sailing.upgrades(s,o),routes=o.upgradeGoal==="routes";
  const stat=k=>k==="loot"?tr("Добыча","Loot"):tr("Скорость","Speed");
  const unit=routes?tr("Добыча в час","Loot per hour"):stat(o.upgradeGoal);
  const amount=x=>`<span title="${x.toLocaleString(lang,{maximumFractionDigits:4})}">${fmt(x)}</span>`;
  const source=i=>{
    if(!i)return tr("Золото · любой остров","Gold · any island");
    const r=s.islands[Math.floor((i-1)/2)];
    return (i%2?tr("Обычный","Common"):tr("Редкий","Rare"))+" · "+
      (r.open?button(island(r),"map",r.i):island(r)+" 🔒");
  };
  const action=t=>`#${t.id+1} · ${stat(t.key)} <b>${t.from} → ${t.to}</b>${t.boost?" ×3":""}`;
  const totals=new Map();
  for(const t of p.steps){
    const key=t.id+"-"+t.key,prev=totals.get(key);
    totals.set(key,{...t,from:prev?.from??t.from,total:(prev?.total||0)+t.total,boost:t.boost||prev?.boost});
  }
  const exact=x=>x.toLocaleString(lang,{maximumFractionDigits:2});
  const guide=t=>{
    const at=n=>Sailing.gamePrice(Sailing.upgradeCost(t.id,t.key,n,s.discount).cost);
    const last=at(t.to-1),stop=at(t.to);
    return `<div>${tr("Начало","Start")} · ${at(t.from)}</div>
      <div>${tr("Последний клик при","Last click at")} <b>${last}</b></div>
      <div class="ok"><b>${tr("Стоп при","Stop at")} ${stop}</b></div>
      ${last===stop?tr("Цена повторяется, проверь число кликов.","Repeated price, check click count."):""}`;
  };
  const speeds=routes?s.boats.map(b=>({b,check:Sailing.speedCheck(s,b,o)})).filter(x=>x.check):[];
  const faster=speeds.filter(x=>x.check.now>x.check.after);
  const speedInfo=!speeds.length?"":`<details><summary>${tr("Кому поможет скорость","Who benefits from speed")} · ${faster.map(x=>"#"+(x.b.id+1)).join(", ")||tr("все достигли минимума","all at the time floor")}</summary>
    <p>${tr("Оценка полного рейса до покупок. Если время в игре отличается, уточни минимум рейса и множитель скорости выше.","Estimated full trips before purchases. Adjust the minimum time and speed multiplier above if the game differs.")}</p>
    ${table(tr(["Корабль","Остров","Рейс сейчас → +1, мин","Цена скорости","Что мешает","Источник"],["Boat","Island","Trip now → +1, min","Speed cost","Status","Source"]),
    speeds.map(({b,check:x})=>`<tr><td>#${b.id+1}</td><td>${island(s.islands[b.dest])}</td><td>${fmt(x.now)} → ${fmt(x.after)}</td><td>${loot(x.type)} ${Sailing.gamePrice(x.cost)}</td>
    <td>${x.now===x.after?tr("Уже минимум","At time floor"):x.short?tr("Не хватает ","Short by ")+exact(Math.ceil(x.short)):tr("Хватает до покупок","Affordable before purchases")}</td><td>${source(x.type)}</td></tr>`))}</details>`;
  const price=t=>{
    const count=t.to-t.from;
    const label=loot(t.type)+" "+exact(t.total);
    if(count===1)return label;
    const levels=Array.from({length:count},(_,i)=>{
      const n=t.from+i;
      return `<div>${n} → ${n+1} · ${exact(Sailing.upgradeCost(t.id,t.key,n,s.discount).cost)}</div>`;
    });
    return `<details><summary>${label} <small>${tr("Уровней","Levels")} +${count}</small></summary>${levels.join("")}</details>`;
  };
  const budget=p.stock.map(x=>x*o.spend/100);
  const row=(t,i)=>{
    const need=t.short!=null;
    if(!need)budget[t.type]=Math.max(0,budget[t.type]-t.total);
    return `<tr><td>${i+1}</td><td>${ship(s.boats.find(b=>b.id===t.id))} ${action(t)}</td>
      <td>${price(t)}${need?"":guide(t)}</td><td class="${need?"warn":"ok"}">${amount(need?Math.ceil(t.short):budget[t.type])}</td>
      <td>+${pct(t.gain/p.before)}</td><td>${source(t.type)}</td></tr>`;
  };
  const list=(items,need,offset=0)=>table(["№",tr("Корабль и уровни","Boat and levels"),tr("Цена за весь шаг","Step total"),
    need?tr("Не хватает","Short by"):tr("Остаток бюджета","Budget left"),tr("Прирост флота","Fleet gain"),tr("Источник","Source")],items.map((t,i)=>row(t,i+offset)));
  const first=p.steps[0];
  return `<h2>${tr("Прокачка кораблей","Boat upgrades")}</h2>
    <div class="row-in">${select("upgradeGoal",tr("Цель","Goal"),[
      ["routes",tr("Добыча в час на текущих маршрутах","Hourly loot on current routes")],
      ["loot",tr("Добыча за рейс","Loot per trip")],["speed",tr("Скорость флота","Fleet speed")]])}
      ${field("spend",tr("Тратить из каждого запаса, %","Spend per resource, %"),0,100)}
      ${routes?field("min",tr("Мин. рейс, мин","Min trip, min"),15,120)+field("speed",tr("Скорость ×","Speed ×"),.01,1e15):""}</div>
    <p>${routes?tr("Учитываются рейсы на открытые острова с капитаном и минимальное время пути. Расчёт предполагает регулярный сбор сундуков.","Uses crewed routes to open islands and the trip time floor. Assumes regular chest collection."):tr("Учитываются все корабли независимо от маршрута. Для свободных кораблей бонус капитана равен нулю.","Includes all boats regardless of route. Uncrewed boats have no captain bonus.")}</p>
    <div class="metrics">${tile(unit,fmt(p.before)+" → "+fmt(p.after))}${tile(tr("Прирост флота","Fleet gain"),p.before?"+"+pct((p.after-p.before)/p.before):"—")}
    ${tile(tr("Кораблей в расчёте","Boats included"),p.count+" / "+s.boats.length)}${tile(tr("Всего уровней","Levels to buy"),p.steps.reduce((v,t)=>v+t.to-t.from,0))}</div>
    ${speedInfo}
    <details><summary>${tr("Запасы и остаток после покупок","Stock before and after purchases")}</summary>
    <div class="cards">${p.stock.map((x,i)=>x||p.missing.some(t=>t.type===i)?
      `<div class="box">${loot(i)} ${amount(x)} → ${amount(x*(1-o.spend/100)+p.left[i])}<small>${source(i)}</small></div>`:"").join("")}</div></details>
    <p>${s.discount?tr("Учтена скидка магазина событий. ","Event shop discount applied. "):""}${tr("Приоритет получают уровни с большим приростом на долю запаса. Цены складываются за все указанные уровни. Прирост указан от исходного показателя флота.","Ranks gains per share of stock spent. Prices cover all levels shown. Gains are relative to the starting fleet.")}</p>
    ${!p.count?tr("Нет подходящих кораблей. Проверь маршруты или смени цель.","No eligible boats. Check routes or change the goal."):first?`<h2 class="ok">${tr("Сначала","First")} · ${action(first)} · ${loot(first.type)} ${exact(first.total)}</h2>
    <h3>${tr("До какого уровня качать","Target levels")} · ${tr("весь план","full plan")}</h3>
    <p>${tr("Смотри на цену следующего улучшения под запасом ресурса. Верхняя кнопка — добыча, нижняя — скорость. Отпусти кнопку заранее и докликай по одному. Когда появится цена «Стоп», больше не нажимай.","Watch the next price below your stock. Loot is on top, speed below. Release early and finish with single clicks. Once the stop price appears, do not click again.")}</p>
    <div class="cards">${[...totals.values()].sort((a,b)=>a.id-b.id).map(t=>`<div class="box">${action(t)}${guide(t)}<small>${tr("Всего за улучшения","Total cost")}</small><div>${price(t)}</div></div>`).join("")}</div>
    <p>${tr("Нажми на сумму, чтобы увидеть цену каждого уровня. Ниже те же покупки по порядку. Если изменил прокачку или потратил ресурсы, загрузи свежее сохранение.","Expand a total for individual prices. The same purchases appear in order below. Reload your save after changing levels or spending resources.")}</p>
    <h3>${tr("Порядок покупок","Purchase order")}</h3>
    ${list(p.steps.slice(0,10),false)}${p.steps.length>10?`<details><summary>${tr("Остальные шаги","Remaining steps")} · ${p.steps.length-10}</summary>${list(p.steps.slice(10),false,10)}</details>`:""}`:tr("В рамках бюджета нет доступных улучшений для этой цели.","No affordable upgrades for this goal.")}
    ${p.missing.length?`<h2>${tr("На что копить","What to save for")}</h2><p>${tr("После всех покупок, с учётом резерва. Сверху — варианты, на которые собрано больше всего в процентах. Нажми на открытый остров для подбора рейсов.","After the plan, excluding reserves. Closest to affordable first. Select an open island to plan voyages.")}</p>${list(p.missing,true)}`:""}`;
}
function fleet(){
  const rows=s.boats.map(b=>{
    const c=s.caps.find(x=>x.id===b.cap),r=s.islands[b.dest],st=c&&Sailing.stats(s,b,c,o);
    const t=c&&r&&Sailing.route(s,b,c,r,o);
    const stat=(base,bonus,factor,total)=>`<b>${fmt(total)}</b><small>${fmt(base)} × ${fmt(1+bonus/100)} × ${fmt(factor)}</small>`;
    return `<tr><td>${ship(b)} #${b.id+1}</td><td>${c?crew(c)+" #"+(c.id+1):"—"}<small>${c?bonuses(c):""}</small></td>
      <td>${r?island(r):tr("В порту","In port")}<small>${b.held>=0?tr("Ждёт разгрузки","Awaiting unloading"):r?(b.scout?tr("Разведка · ","Scouting · "):"")+pct(Math.min(1,b.done/r.distance)):""}</small></td>
      <td>${st?stat(st.baseSpeed,c.bonus[0],st.speedFactor,st.speed):"—"}<small>Lv ${b.speed}</small></td><td>${st?stat(st.baseLoot,c.bonus[1],st.lootFactor,st.loot):"—"}<small>Lv ${b.loot}</small></td><td>${st?`×${fmt(st.find)}<small>(1 + ${fmt(st.findBase)}% + ${fmt(c.bonus[3])}%) × ${fmt(st.findFactor)}</small>`:"—"}</td>
      <td>${t&&b.held<0?time(t.first):"—"}</td></tr>`;
  });
  return breakdown()+table(tr(["Корабль","Капитан","Маршрут","Скорость, м/ч","Итоговая добыча","Поиск","До прибытия"],["Boat","Captain","Route","Speed, m/h","Total loot","Find","Arrival"]),rows);
}
function roster(){
  const offers=Sailing.hire(s,o,pins,result());
  function card(c){
    const offer=offers.find(a=>a.c===c);
    const b=s.boats.find(b=>b.cap===c.id);
    return `<div class="box"><b>${crew(c)} #${c.id>=30?c.id-29:c.id+1} · Lv ${c.level}</b>
      <p>${bonuses(c)}</p><small>${c.id>=30?loot(0)+" "+fmt(c.price)+" · "+(c.price<=s.stock[0]?tr("хватает","affordable"):tr("мало золота","not enough gold")):b?tr("Корабль #","Boat #")+(b.id+1):tr("Свободен","Available")}</small>
      ${offer?`<p class="${offer.gain>0?"ok":"muted"}">${offer.gain>0?tr("На корабль #","Assign to boat #")+(offer.boat+1)+" · +"+(o.mode==="art"?pct(offer.gain):fmt(offer.gain)):tr("Нет прироста на текущих маршрутах","No gain on planned routes")}</p>`:""}</div>`;
  }
  return `<h2>${tr("Нанятые капитаны","Hired captains")}</h2><div class="cards">${s.caps.map(card).join("")}</div>
    <h2>${tr("Кандидаты в порту","Candidates in port")} · ${loot(0)} ${fmt(Math.max(0,+s.stock[0]||0))}</h2><div class="cards">${offers.map(a=>card(a.c)).join("")||"—"}</div>
    <p class="note">${tr("Скорость полезна до минимального времени рейса. Для быстрых кораблей выбирай поиск артефактов или добычу, для облаков — разведку. В план включены только нанятые капитаны. Кандидаты сравниваются по одному на маршрутах плана при их текущем уровне.","Speed helps until the minimum trip time. Choose artifact find or loot on fast ships, and discovery for clouds. Only hired captains enter the plan. Offers are compared one at a time at the listed level on planned routes.")}</p>`;
}
function islands(){
  return `<h2>${tr("Острова и артефакты","Islands and artifacts")} · ${ranks[o.tier]}</h2>
  <div class="cards">${s.islands.map(r=>`<div class="box" id="isle${r.i}"><b>${island(r)}</b>
    <p class="${r.open?"ok":r.scout?"warn":"muted"}">${fmt(r.distance)} m · ${r.open?tr("Открыт","Open"):r.scout?tr("Разведка","Scout"):tr("Закрыт","Locked")}</p>
    ${!r.open&&r.i<15?`<progress value="${r.progress}" max="${r.cloud}"></progress><small>${fmt(r.progress)} / ${fmt(r.cloud)}</small>`:""}
    ${r.open?`<div class="chip">${[1+2*r.i,2+2*r.i].map(i=>loot(i)+" "+fmt(Math.max(0,+s.stock[i]||0))).join(" · ")}</div>`:""}
    ${r.open||r.scout&&r.progress<r.cloud?button(r.open?tr("Собирать ресурсы","Gather loot"):tr("Разведать","Scout"),"map",r.i):""}
    ${r.arts.map(a=>`<button class="art" data-art="${a.id}" ${!r.open||a.locked||a.level>=o.tier?"disabled":""}>${art(a.id)} ${a.name}<small>${a.locked?"🔒":ranks[a.level]+(a.level>=o.tier?" ✓":"")}</small></button>`).join("")}</div>`).join("")}</div>`;
}
function planner(){
  const p=result(),now=Sailing.summary(p.current,o),next=Sailing.summary(p.proposed,o);
  const title={auto:tr("Ожидаемо новых ступеней","Expected tier gains"),art:tr("Шанс за интервал","Chance over interval"),loot:tr("Ожидаемая добыча","Expected loot"),cloud:tr("Прогресс облаков, суммарно","Combined cloud progress")}[o.mode];
  const format=o.mode==="art"||o.mode==="cloud"?pct:fmt;
  const rows=s.boats.map(b=>{
    const t=p.proposed.find(x=>x.b.id===b.id),c=s.caps.find(x=>x.id===b.cap);
    const start=`<tr><td>${ship(b)} <b>#${b.id+1}</b> ${button(pins.has(b.id)?"🔒":tr("Закрепить","Lock"),"pin",b.id,pins.has(b.id))}</td>`;
    if(!t)return start+`<td colspan="5">${b.held>=0?tr("Забери сундук","Unload chest"):pins.has(b.id)?tr("Закреплён","Locked"):tr("Нет доступного назначения","No available assignment")}</td></tr>`;
    const n=t.stored+t.waiting;
    const odds=t.odds.map(a=>({id:a.id,p:n?-Math.expm1(n*Math.log1p(-Math.min(1,a.chance))):0})).sort((a,b)=>b.p-a.p);
    const speedNeeded=t.r.distance*60/o.min;
    const reason=t.cloud?tr("Разведка за рейс","Discovery per trip")+" +"+fmt(t.explore):
      t.st.speed>=speedNeeded?tr("Достигнут минимум времени","At minimum travel time"):
      tr("До минимума нужно ","Min time requires ")+fmt(speedNeeded)+tr(" м/ч"," m/h");
    const goal=t.cloud?tr("Разведка","Scout")+" +"+fmt(Math.min(t.trips*t.explore,Math.max(0,t.r.cloud-t.r.progress))):
      o.mode==="loot"?loot(1+2*t.r.i)+" "+fmt(t.value*n):o.mode==="cloud"?tr("Обычный рейс","Regular voyage"):odds.map(a=>`<span title="${D.arts[a.id].name}">${art(a.id)} ${pct(a.p)}</span>`).join(" ")||"—";
    return start+`<td>${crew(t.c)} <b>#${t.c.id+1}</b> · Lv ${t.c.level}<small>${bonuses(t.c)}</small>
        ${t.c.id!==b.cap?`<small class="warn">${tr("Был","Was")} ${c?"#"+(c.id+1):"—"}</small>`:""}</td>
      <td><b class="${t.edits?"ok":""}">${island(t.r)}</b><small>${b.dest===t.r.i?tr("Тот же остров","Same island"):tr("Было · ","From · ")+island(s.islands[b.dest])}</small></td>
      <td>${time(t.hours)}<small>${tr("Первый","First")} · ${time(t.first)}</small><small>${reason}</small>${t.lost>0?`<small class="warn">${tr("Сброс пути","Lost progress")} · ${time(t.lost)}</small>`:""}</td>
      <td>${t.cloud?t.trips:n+" / "+t.trips}${t.waiting?`<small class="warn">+1 ${tr("на борту учтён","aboard included")}</small>`:""}</td>
      <td>${goal}</td></tr>`;
  });
  const firstBlock=Math.min(...p.proposed.filter(t=>t.waiting).map(t=>t.first+Math.min(t.trips,t.stored)*t.hours));
  const moves=p.proposed.filter(t=>t.edits);
  const release=moves.filter(t=>t.c.id!==t.b.cap&&t.b.cap>=0).map(t=>"#"+(t.b.id+1));
  const actions=moves.map(t=>`<li><b>${tr("Корабль","Boat")} #${t.b.id+1}</b> · ${tr("капитан","captain")} #${t.c.id+1} → ${island(t.r)} ${t.cloud?tr("(разведка)","(scout)"):""}</li>`).join("");
  const selected=o.mode==="art"?D.arts[o.target]:null;
  const warnings=[
    !s.boats.length&&tr("Нет купленных кораблей в JSON.","No purchased boats in JSON."),
    !s.caps.length&&tr("Нет нанятых капитанов. Проверь кандидатов в порту.","No hired captains. Check candidates in port."),
    s.incomplete&&tr("JSON неполный. Проверь состав флота и доступные ступени.","Incomplete JSON. Check your fleet and tier cap."),
    !p.available.length&&tr("Нет доступной цели. Проверь прогресс островов и ступени артефактов.","No eligible target. Check island progress and artifact tiers."),
    !p.space&&tr("Склад заполнен. Сначала забери сундуки или отправь флот на разведку.","Pile full. Claim chests first or scout clouds."),
    p.held&&!o.clear&&tr("Корабли с сундуками ждут разгрузки.","Boats holding chests await unloading."),
    s.filter>0&&tr("Включён фильтр сундуков. Расчёт предполагает, что принимаются все редкости.","Chest filter enabled. Model assumes all rarities are accepted."),
    p.noArrival&&tr("Целевые рейсы дольше интервала. План показывает приоритет по отдаче за час до первого прибытия.","Target trips exceed the interval. Ranking by return per hour to first arrival."),
    o.mode==="cloud"&&s.islands.some(r=>r.scout&&r.progress>=r.cloud)&&tr("Есть полностью разведанное облако. Открой его в игре.","Open the fully explored cloud in game.")
  ].filter(Boolean);
  return controls()+status(p)+warnings.map(v=>`<p class="note">${v}</p>`).join("")+
    `<div class="cards">${tile(title+" · "+tr("сейчас → план","current → plan"),format(now.score)+" → "+format(next.score))}
     ${tile(tr("Новых на складе / на борту","New in pile / aboard"),next.stored+" / "+next.waiting)}
     ${tile(tr("Смен капитана или цели","Captain or route changes"),next.edits)}</div>
     ${actions?`<details><summary>${tr("Порядок действий в игре","Steps in game")} · ${moves.length}</summary>
       ${o.clear?tr("Сначала разгрузи склад и корабли. ","First unload the pile and boats. "):""}
       ${release.length?tr("Сними капитанов с кораблей ","Release captains from boats ")+release.join(", "):""}
       <ol>${actions}</ol></details>`:""}
     ${next.waiting?`<p class="warn">${tr("Первый корабль с сундуком встанет в очередь через ","First boat waiting with a chest in ")}${time(firstBlock)}. ${tr("Забери сундуки до этого времени, чтобы флот не простаивал.","Collect before then to avoid downtime.")}</p>`:""}
     ${selected?`<h3>${art(o.target)} ${selected.name}</h3>`:""}
     ${o.mode==="loot"?`<p>${tr("Ожидаемая разбивка по всем целевым рейсам","Expected split for targeted trips")} · ${loot(0)} ${fmt(next.score*(s.level<5?1:.5))} · ${tr("обычные","common")} ${fmt(next.score*(s.level<5?0:.475))} · ${tr("редкие","rare")} ${fmt(next.score*(s.level<5?0:.025))}</p>`:""}
     ${table(tr(["Корабль","Капитан","Куда отправить","Рейс","Зачтено / возможно","Оценка за интервал"],["Boat","Captain","Destination","Trip","Kept / possible","Interval estimate"]),rows)}
     <p class="note">${tr("Оценка учитывает рейсы до заполнения склада и один дополнительный сундук на корабль. Забери их после разгрузки склада. Для перестановки освободи меняющих корабль капитанов. Закрепление сохраняет текущую пару и маршрут. Поиск пошаговый, бонусы аккаунта учтены частично. Порядок проверок в сундуке учитывается при текущих уровнях артефактов. Шанс показывает следующую ступень за новые сундуки, без гарантии выпадения. Редкости считаются без улучшения сундуков талантом.","Estimates include one held chest per ship after the pile fills. Claim held chests after emptying the pile. Release reassigned captains first. Locks preserve the current captain and route. Heuristic search with partial bonuses. Chest rolls use current tiers in game order. Odds estimate the next tier from new chests only, without chest upgrade talents.")}</p>`;
}
function render(){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
  $("#nick").placeholder=tr("Имя персонажа","Character name");$("#save").placeholder=tr("Вставь JSON сохранения","Paste save JSON");
  $("#go").textContent=tr("Загрузить JSON","Load JSON");$("#forget").textContent=tr("Сбросить профиль","Forget profile");
  $("#fileText").textContent=tr("Открыть файл","Open file");
  if(!s){
    $("#main").innerHTML=`<section class="card hero"><div><h2>${tr("Мореплавание","Sailing")}</h2><p class="${error?"bad":"muted"}">${loading?tr("Загрузка…","Loading…"):error?tr("Не удалось прочитать профиль. Проверь JSON и поле Sailing.","Could not load profile. Check JSON and Sailing data."):tr("Загрузи профиль, чтобы подобрать улучшения, капитанов и маршруты.","Load a profile to plan upgrades, routes and captain assignments.")}</p></div><div class="map"></div></section>`;return;
  }
  const opts=targets();
  if(!opts.some(([v])=>v===o.target))o.target=opts[0]?.[0]??-1;
  const tabs=tr(["План рейсов","Прокачка","Мой флот","Капитаны","Острова и артефакты","Сундуки"],["Voyage plan","Upgrades","My fleet","Captains","Islands & artifacts","Chests"]);
  const pile=()=>`<h2>${tabs[5]} · ${s.chestList.length} / ${o.capacity}</h2><div class="cards">${s.chestList.map(r=>`<div class="box">${chest(+r[3])} ${island(s.islands[+r[1]])}<p>${tr("Добыча","Loot")} ${fmt(+r[0])} · ${tr("Поиск","Find")} ×${fmt(+r[2])}</p></div>`).join("")||tr("На складе пусто","Pile empty")}</div>`;
  $("#main").innerHTML=overview()+`<section class="card"><nav class="row-in">${tabs.map((t,i)=>button(t,"tab",i,tab===i)).join("")}</nav>
    ${[planner,upgradePanel,fleet,roster,islands,pile][tab]()}</section>`;
  const panel=$("#settings");if(panel)panel.ontoggle=()=>{if(panel.isConnected){o.settings=panel.open;saveSettings?.()}};
}
window.refreshToolbox=text=>{
  const next=Sailing.read(text,D);
  if(!s){s=next;restoreSettings();error=loading=false;render();return}
  const deep=!!(worker||cached?.deep);
  stopSearch();
  if(!overrides.has("min"))o.min=next.min;
  if(!overrides.has("tier"))o.tier=next.maxTier;
  if(!overrides.has("capacity"))o.capacity=next.capacity;
  for(const id of pins)if(!next.boats.some(b=>b.id===id))pins.delete(id);
  s=next;
  if(deep)deepSearch();else render();
};
function load(text,nick=""){
  stopSearch();request++;error=false;loading=false;s=null;tab=0;pins.clear();
  try{s=Sailing.read(text,D);restoreSettings()}catch{error=true}
  if(s){
    store.set("src",nick?"nick":"raw");store.set("nick",nick||null);store.set("save",nick?null:text);
  }
  render();
}
async function loadNick(name){
  if(!name)return;
  stopSearch();const n=++request;s=null;error=false;loading=true;$("#nick").value=name;render();
  try{
    const res=await fetch("https://cdn.idleonefficiency.com/profiles/"+encodeURIComponent(name.toLowerCase())+".json?t="+Date.now(),{cache:"no-store"});
    if(!res.ok)throw Error();
    const text=await res.text();if(n===request)load(text,name);
  }catch{if(n===request){loading=false;error=true;render()}}
}
$("#go").onclick=()=>load($("#save").value);
$("#file").onchange=async e=>{const f=e.target.files[0];if(f){$("#save").value=await f.text();load($("#save").value)}e.target.value=""};
$("#nickForm").onsubmit=e=>{e.preventDefault();loadNick($("#nick").value.trim())};
$("#forget").onclick=()=>{
  stopSearch();request++;loading=error=false;s=null;$("#nick").value=$("#save").value="";
  ["src","nick","save"].forEach(k=>store.set(k,null));history.replaceState(null,"",location.pathname);render();
};
$("#main").onchange=({target:t})=>{
  if(t.id)overrides.add(t.id);
  const k=t.id;
  if(k!=="threshold")stopSearch();
  if(k==="upgradeGoal")o.upgradeGoal=t.value;
  else if(k==="mode"){o.mode=t.value;o.target=-1}
  else if(k==="clear")o.clear=t.checked;
  else if(t.type==="number"){o[k]=Math.max(+t.min,Math.min(+t.max,+t.value));if(k==="capacity")o[k]=Math.round(o[k]);if(k==="threshold"){store.set("threshold",String(o[k]));if(cached)cached=Sailing.withThreshold(cached,o[k])}}
  else if(k==="target"||k==="tier")o[k]=+t.value;
  render();
};
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const d=b.dataset;
  if(b.id==="deep"){deepSearch();return}
  if(d.stop!=null){stopSearch();render();return}
  if(d.pin!=null||d.art!=null||d.map!=null||b.id==="reset")stopSearch();
  if(d.lang){lang=d.lang;store.set("lang",lang)}
  else if(d.tab!=null)tab=+d.tab;
  else if(d.pin!=null){if(!pins.delete(+d.pin))pins.add(+d.pin)}
  else if(d.art!=null){o.mode="art";o.target=+d.art;tab=0}
  else if(d.map!=null){
    const r=s.islands[+d.map];
    if(!r.open&&!r.scout){tab=4;render();$("#isle"+r.i).scrollIntoView({block:"center"});return}
    o.mode=r.open?"loot":"cloud";o.target=r.i;tab=0;
  }else if(b.id==="reset"){store.set("threshold",null);pins.clear();o=defaults()}
  else return;
  render();
  if(d.art!=null||d.map!=null)$("nav").scrollIntoView({block:"nearest"});
});
const autoFields=['tier', 'min', 'capacity'];
function restoreSettings(){
  o=defaults();
  if(!window.ToolPrefs)return;
  const saved=ToolPrefs.read("sailing");
  if(Number.isInteger(saved.tab)&&saved.tab>=0&&saved.tab<6)tab=saved.tab;
  ToolPrefs.restore(o,saved.options);
  for(const k of autoFields)if(saved.options?.[k]!=null)overrides.add(k);
  if(!["auto","loot","art","cloud"].includes(o.mode))o.mode="auto";
  if(!["routes","loot","speed"].includes(o.upgradeGoal))o.upgradeGoal="routes";
  pins=new Set(s.boats.filter(b=>Array.isArray(saved.pins)&&saved.pins.includes(b.id)).map(b=>b.id));
}
const saveSettings=window.ToolPrefs?.watch("sailing",input=>{
  if(!s)return null;
  const options={...o};
  options.settings=!!o.settings;
  for(const k of autoFields)if(!overrides.has(k))delete options[k];
  if(input&&typeof o[input.id]==="number")options[input.id]=+input.value;
  return {tab,options,pins:[...pins]};
});
render();
if(location.hash.length>1)loadNick(decodeURIComponent(location.hash.slice(1)));
else if(window===window.top){
  if(store.get("src")==="nick")loadNick(store.get("nick"));
  else if(store.get("save"))load(store.get("save"));
}
