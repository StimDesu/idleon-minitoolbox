function royalPanel(nav,t,c,b){
  const {options,row,wait,next}=Master.royalPlan(t);
  const ids=D.royal.talents,spent=p=>ids.reduce((n,id)=>n+(+p.points[id]||0),0);
  const budget=Math.max(t.points,...c.builds.map(spent)),target={};
  let left=budget;
  for(const [id,max] of Master.royalSteps(o.royalMode)){
    const old=target[id]||0;
    const add=Math.min(left,Math.min(+c.cap[id]||100,max)-old);
    target[id]=old+add;left-=add;
  }
  const skill=id=>icon(D.talents[id].icon,true)+label(D.talents[id]);
  const res=i=>t.currencies[i]?icon(t.currencies[i].icon,true)+" #"+i:"—";
  const first=row||wait;
  const currencies=[...new Set(options.map(x=>x.r.currency))];
  const focus=currencies.includes(o.resource)?o.resource:(wait||row)?.r.currency;
  const nodes=D.royal.nodes,linked=t.maps.flatMap(m=>m.nodes);
  const worlds=Array.from({length:Math.ceil(nodes.length/20)},(_,w)=>w);
  const preferred=focus==null?0:Math.max(0,Math.floor(nodes.indexOf(focus)/20));
  const w=worlds.includes(o.world)?o.world:preferred;
  const worldName=i=>"W"+(i+1)+" · "+esc(D.maps[i*50])+(i>=t.worlds?" 🔒":"");
  const stock=i=>t.equipped?fmt(t.cash[i]):"—";
  const level=id=>t.levels[t.rows.findIndex(r=>r.id===id)]||0;
  const plan=Master.royalOrder(o.royalMode);
  const upgrade=plan.find(id=>target[id]>(+b.points[id]||0));
  const preset=c.builds.map((v,i)=>[i,(i?tr("Другой","Alternate"):tr("Активный","Active"))+" · P"+(v.preset+1)]);
  const reason=[
    tr("Для новых аванпостов усиливай Warbound Politics. Regal Intervention и Orb of Verisimilitude помогают быстрее набивать счётчик сферы.","For outposts, raise Warbound Politics. Regal Intervention and Orb of Verisimilitude help build Orb stacks."),
    tr("Для пассивного сбора начни с Industrial Politics. Castle Convene и Royal Armory ускоряют сбор даже без нажатия кнопок.","Start with Industrial Politics for passive collection. Castle Convene and Royal Armory also boost collection without casting."),
    tr("Сначала увеличь выносливость и опыт спелеологии, затем скорость поиска страниц и шанс великого открытия. Эти эффекты работают на весь аккаунт.","Raise Spelunking stamina and EXP first, then page speed and Grand Discovery chance. These affect the entire account.")
  ];
  return nav+`<div class="row-in"><h2>${tr("Страж королевства","Royal Guardian")}</h2>
    ${select("owner","",t.owners.map((x,j)=>[j,esc(x.name)]))}${select("preset","",preset)}</div>
    <div class="cards">${tile("Royal Armory",t.total)}${tile(tr("Аванпосты","Outposts"),t.maps.length)}
    ${tile(tr("Вложено / оценка T5","Spent / estimated T5"),spent(b)+" / "+budget)}
    ${tile(tr("Следующее открытие","Next unlock"),next?loc(next.name)+" · "+t.total+"/"+next.req:"MAX")}</div>
    <h3>${tr("Что сделать сейчас","What to do now")}</h3>
    ${first&&t.equipped?`<p>${row?tr("Купи","Buy"):tr("Накопи ещё","Collect another")+" "+fmt(first.price-first.money)+" "+res(first.r.currency)+tr(" для"," for")} ${label(first.r)} · ${first.from} → ${first.to}</p>`:""}
    ${!row&&t.equipped&&options.some(x=>x.r.id===46)?options.filter(x=>x.r.id===46).map(x=>`<p>${tr("Пока ищешь нужный узел, продолжай собирать","While finding the node, keep collecting")} ${res(x.r.currency)} · ${tr("ещё","another")} ${fmt(x.price-x.money)} → Royal Talent Points I · +1 T5.</p>`).join(""):""}
    <ol><li>${level(58)?tr("Открой карту мира и выбери участок без аванпоста. Зачищай его Стражем в активной игре. Solo Militia Status уже засчитывает твои убийства.","Choose a map without an outpost and clear it actively on your Guardian. Solo Militia Status now counts your kills."):tr("Открой Solo Militia Status, чтобы твои активные убийства шли в зачистку под аванпост.","Unlock Solo Militia Status to count active kills toward outposts.")}</li>
    <li>${tr("Включи Collect Resources на карте мира и протяни линию от аванпоста к нужному ресурсу в радиусе действия. Сверь значок со схемой ниже.","Enable Collect Resources and drag from the outpost to an in-range node matching the icon below.")}</li>
    <li>${level(31)?tr("В Upgrade Outposts сначала увеличь радиус, если не дотягиваешься до узла. Когда связь есть, развивай сбор.","In Upgrade Outposts, increase range if the node is out of reach, then focus on collection."):tr("Открой Upgrade Outposts для распределения очков аванпостов.","Unlock Upgrade Outposts to spend outpost points.")}</li></ol></section>
    <section class="card"><h2>Royal Armory</h2>
    <p>${tr("Вверху первые уровни ключевых улучшений, затем очки талантов и дешёвые уровни до следующего открытия. Цены рассчитаны для одной покупки. Значок показывает валюту.","Key unlocks come first, followed by talent points and low-cost levels toward the next gate. Prices are for one purchase. Icons show the currency.")}</p>
    ${listTable([tr("Улучшение","Upgrade"),tr("Уровень","Level"),tr("Запас / цена","Stock / price"),tr("Не хватает","Short"),tr("Эффект после покупки","After purchase")],
    options.map(x=>[label(x.r),x.from+" → "+x.to,res(x.r.currency)+" "+stock(x.r.currency)+" / "+fmt(x.price),
      !t.equipped?"—":x.money<x.price?fmt(x.price-x.money):`<b class="ok">✓</b>`,
      loc(x.r.desc).replaceAll("{",fmt(x.after)).replaceAll("}",fmt(1+x.after/100)).replaceAll("$","…")]))}</section>
    <section class="card"><div class="row-in"><h2>${tr("Добыча аванпостов","Outpost resources")}</h2>
    ${currencies.length?select("resource",tr("Найти ресурс","Find resource"),[[-1,tr("По приоритету","Priority")],...currencies.map(i=>[i,"#"+i+" · "+loc(options.find(x=>x.r.currency===i).r.name)])]):""}</div>
    ${focus!=null?`<p>${res(focus)} · ${tr("В запасе","Stock")} ${stock(focus)} · ${tr("Подключено аванпостов","Connected outposts")} ${t.maps.filter(m=>m.nodes.some(i=>nodes[i]===focus)).length}</p>`:""}
    <div class="row-in">${select("world",tr("Карта мира","World map"),[[-1,tr("Авто","Auto")+" · "+worldName(preferred)],...worlds.map(i=>[i,worldName(i)])])}
    ${w!==preferred&&focus!=null?tr("Выбранный ресурс находится в ","Selected resource is in ")+worldName(preferred):""}</div>
    <div class="scroll"><div class="royal-map">
    <img src="${D.royal.images?.[w]||'img/world'+(w+1)+'.png'}" alt="${worldName(w)}" width="811" height="433">
    ${nodes.map((id,i)=>{
      if(id<0||Math.floor(i/20)!==w||!t.currencies[id])return "";
      const [x,y]=D.royal.xy[i];
      return `<span class="${id===focus?"needed":""}" style="left:${100*(x+14-75)/811}%;top:${100*(y+12-27)/433}%" title="#${id} · X ${x} Y ${y}">${icon(t.currencies[id].icon,true)}${linked.includes(i)?"<b>✓</b>":""}</span>`;
    }).join("")}</div></div>
    <small>${tr("Рамка — нужный ресурс, ✓ — узел уже подключён. Схема показывает расположение, доступность по радиусу проверь в игре.","Outlined nodes match your selection. ✓ indicates an existing link. Check range in game.")}</small>
    ${listTable([tr("Карта","Map"),tr("Слоты отряда","Unit slots"),tr("Подключено","Connected")],t.maps.map(m=>["W"+(1+Math.floor(m.i/50))+" · "+esc(m.name),m.slots,m.nodes.map(i=>res(nodes[i])).join(" ")||"—"]))}</section>
    <section class="card"><div class="row-in"><h2>${tr("Таланты Стража","Guardian talents")}</h2>
    ${select("royalMode","",[[0,tr("Активная зачистка","Active clearing")],[1,tr("АФК · сбор","AFK · collection")],[2,tr("Профессии · спелеология","Skills · Spelunking")]])}</div>
    <p class="box">${tr("Общий бонус к уровням талантов","All Talent LVs")} +${b.bonus} · Talent Reattainment +${c.royalCap} → <b>+${Math.min(c.royalCap,b.bonus)}</b>
    <small>${tr("Бонус для талантов Стража ограничен уровнем Talent Reattainment в оружейной. У Built Different действует обычный бонус.","Royal Guardian talent bonuses are capped by Talent Reattainment in the Armory. Built Different uses the regular bonus.")}</small></p>
    <p>${reason[o.royalMode]}</p>
    ${upgrade&&spent(b)>0&&budget>spent(b)?`<p class="ok">${tr("Если в игре есть свободные очки, без сброса вложи их в","If points are free in game, spend them without resetting on")} ${skill(upgrade)} · +${Math.min(budget-spent(b),target[upgrade]-(+b.points[upgrade]||0))}</p>`:""}
    <p>${tr("Сначала вложи по одному очку в ключевые таланты для открытия их базовых эффектов. Затем доведи первые три до 10 по порядку и развивай первый до лимита. Цели указаны для перераспределения. Свободные очки сверь в игре.","Invest one point in core talents to unlock their base effects, then raise the top three to 10 in order and max the first. Targets assume a respec. Verify spare points in game.")}</p>
    ${!o.royalMode?`<h3>${tr("Панель активного фарма","Active bar")}</h3>
    <div class="row-in">${[168,167,227,165].map((id,i)=>`<div class="box">${i+1}. ${skill(id)}${!b.lv[id]?" ⚠":""}</div>`).join("")}</div>
    <p>${tr("Держи сферу активной. Guardian Disciple превращает возрождающихся рядом врагов в королевских. За каждую тысячу убийств сфера с Lil’ Orblets даёт орблет. Телепорт, оружейную и магазин открывай вручную. ⚠ — не изучено в пресете.","Keep Orb up. Guardian Disciple makes nearby respawns Regal. With Lil’ Orblets, Orb drops an orblet every 1,000 kills. Use teleport, Armory and shop manually. ⚠ means unlearned in this preset.")}</p>`:""}
    ${listTable([tr("Приоритет","Priority"),tr("Талант","Talent"),tr("Вложено → цель","Spent → target"),tr("С бонусами сейчас","Effective now"),tr("Текущий эффект","Current effect")],plan.map((id,i)=>[
      i+1,skill(id),change(+b.points[id]||0,target[id]),b.lv[id]||"—",
      b.lv[id]?loc(D.talents[id].desc).replaceAll("{",fmt(Master.talent(D,b.lv,id))).replaceAll("}",fmt(Master.talent(D,b.lv,id,true))):"—"]))}</section>`;
}
