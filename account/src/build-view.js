function roles(){
 return tr(["Активный фарм","АФК-бой","Профессии"],["Active farming","AFK combat","Skilling"]);
}
function buildFor(c,m){
 return Builds.calculate(s,c,m,o.preset,o.budgets[c.i],o.minimum);
}
function buildPanel(){
 const c=s.chars.find(x=>x.i===o.char)||s.chars[0];
 if(!c)return '<section class="card">'+tr("Нет данных персонажей","Missing character data")+'</section>';
 const plan=buildFor(c,o.mode);
 const note=tr([
 "В приоритете атаки, возрождение монстров и механика класса.",
 "В приоритете АФК-прибыль, убийства и пассивные усиления.",
 "В приоритете эффективность навыков, пробы принтера и профессии класса."
 ],["Prioritizes attacks, respawns and class mechanics.","Prioritizes AFK gains, kills and passive bonuses.","Prioritizes skill efficiency, samples and class professions."])[o.mode];
 const diff=r=>r.target!==r.n;
 const count=plan.sections.flatMap(x=>x.rows).filter(diff).length;
 function section(x){
   const rows=x.rows.filter(r=>!o.changed||diff(r));
   const label=x.t===5?tr("Звёздные таланты","Star talents"):"T"+(x.t+1)+" · "+cls(c.tabs[x.t]);
   const linked=x.linked?" + "+x.linked+" "+tr("от талантов","from talents"):"";
   return `<section class="card allocation"><div class="row-in"><h3>${label}</h3>
   <b>${tr("Вложить","Allocate")} ${x.spent} / ${x.base+x.linked}</b>
   <span>${tr("Остаток","Left")} ${x.remaining}</span></div>
   <div class="row-in"><label>${tr("База","Base")} · ${x.manual?tr("вручную","manual"):x.minimum?tr("минимум","minimum"):tr("оценка","estimate")}
   <input type="number" min="0" max="99999" data-budget="${x.t}" value="${x.base}"></label>
   ${linked} ${x.manual?button(tr("Сбросить","Reset"),"resetbase",x.t):""}
   <small>${tr("По вложениям в двух пресетах минимум","Minimum from both presets")} ${x.observed}</small></div>
   ${!rows.length?tr("Без изменений","No changes"):""}
   ${[...new Set(rows.map(r=>r.page))].map(page=>`${x.t===5?'<h4>★ '+page+'</h4>':""}<div class="skillgrid">${rows.filter(r=>r.page===page).map(r=>`<div class="allocation-cell ${diff(r)?r.target>r.n?"raise":"lower":""}">
   <div class="alloc-title" title="${effect({...r,bonus:0},r.before,r.after)}">${icon(r.id,true)}<div><small>#${r.slot}</small>${name(r.talent)}</div></div>
   <div>${r.n} → <strong>${r.target}</strong> / ${r.cap} ${diff(r)?`<b>(${r.target>r.n?"+":""}${r.target-r.n})</b>`:""}</div>
   <small>Lv ${r.before} → ${r.after}${r.target&&r.bonus?` (+${r.bonus})`:""}</small></div>`).join("")}</div>`).join("")}
   </section>`;
 }
 return `<section class="card"><div class="row-in">${icon("c"+c.c,true)}
 ${select("char","",s.chars.map(x=>[x.i,esc(x.name)+" · "+cls(x.c)+" · "+numLevel(x)]))}
 ${select("preset",tr("Сравнить с","Compare with"),[[0,"P"+(c.active+1)+" · "+tr("текущий","current")],[1,"P"+((c.active^1)+1)]])}
 ${button(tr("Все сборки · CSV","All builds · CSV"),"exportbuilds",1)}</div>
 <div class="row-in">${roles().map((v,i)=>button(v,"mode",i,i===o.mode)).join("")}</div>
 <p>${note} ${tr("Три альтернативы для выбранного пресета. В CSV войдут все персонажи и режимы. Сохранение не меняется.","Three alternatives for the selected preset. CSV includes all characters and modes. Your save stays unchanged.")}</p>
 <div class="row-in">${button(tr("Только изменения","Changes only")+" · "+count,"changed",1,o.changed)}
 ${button(tr("Только подтверждённые очки","Use invested minimum"),"minimum",1,o.minimum)}
 <span>${tr("Сейчас → <b>вложить всего</b> / предел с книгами · Lv с бонусами","Current → <b>target points</b> / cap with books · Lv with bonuses")}</span></div>
 <details><summary>${tr("Как сверить очки с игрой","Checking the budget in game")}</summary>
 <p>${tr("Режим «Только подтверждённые очки» берёт минимум по вложениям без расчётных свободных очков. Ручная база важнее обоих режимов. JSON не всегда содержит точный остаток. Берём большее из расчёта по уровням и бонусам и минимума по обоим пресетам. Некоторые усилители могут быть пропущены. После сброса введи доступные очки без прибавки от связанных талантов в поле «База». Поправка действует на три сборки персонажа до смены профиля или перезагрузки. Остатки разных вкладок не складываются. Все страницы ★ используют общий запас.","Use invested minimum skips estimated extra points. Manual entries override both modes. Free points may be unavailable in the save. We use the higher of the level and bonus estimate and the minimum implied by both presets. Some multipliers may be missing. After a reset, enter the available points excluding talent grants in Base. Overrides apply to all three builds for this character until reload or profile change. Tabs have separate pools. Star pages share one pool.")}</p></details></section>
 ${barView(plan)}
 ${cardsView(c)}
 ${signView(c)}
 ${plan.sections.map(section).join("")}`;
}
function exportBuilds(){
 const rows=[["Character","Class","Preset","Build","Tab","Slot","Talent","Talent RU","Current","Target","Change","Cap","Effective","Budget","Left","Base source","Bar page","Bar slot","Manual"]];
 for(const c of s.chars)roles().forEach((role,i)=>{
   const plan=buildFor(c,i);
   const bar=new Map(plan.bar.slots.map(x=>[x.id,[1+Math.floor(x.index/6),1+x.index%6,x.manual?"Yes":"No"]]));
   for(const x of plan.sections)for(const r of x.rows)rows.push([c.name,D.classes[c.c],"P"+(plan.pid+1),role,(x.t===5?"★":"T")+r.page,r.slot,r.talent[0],r.talent[3]||r.talent[0],r.n,r.target,r.target-r.n,r.cap,r.after,x.base+x.linked,x.remaining,x.manual?"manual":x.minimum?"minimum":"estimate",...(bar.get(r.id)||["","",""])]);
 });
 exportTable(rows,"IdleOn-builds.csv");
}
function exportTable(rows,file){
 const cell=v=>typeof v==="number"?v:'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(row=>row.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
 a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}

function barView(plan){
 const {slots,known,extra}=plan.bar;
 const pos=i=>(1+Math.floor(i/6))+"."+(1+i%6);
 const info=tr([
   "Автобой ищет первый доступный навык слева направо на страницах 1–4. В начале стоят ключевые умения класса. Метка «Вручную» означает, что автобой навык не запускает.",
   "Для АФК важен набор атак на всех страницах. Порядок не меняет бонус. Сначала показаны атаки с большим вкладом по коэффициентам урона и убийств. Если они уже на панели, переставлять их не нужно.",
   "Выбирай навык под текущий ресурс. Перед пробой принтера активируй подходящие усиления. Сбор ловушек и другие действия по ситуации запускай вручную."
 ],[
   "Auto checks pages 1–4 from left to right for the first usable skill. Class mechanics come first. Auto skips skills marked Manual.",
   "AFK counts attacks on all pages regardless of order. Higher damage and kill factors are listed first. No need to move attacks already on the bar.",
   "Use the skill for your current resource. Activate relevant buffs before sampling. Trigger trap collection and other situational actions manually."
 ])[plan.mode];
 const has=id=>slots.some(x=>x.id===id);
 const form=[585,195,420].find(has);
 const notes=[];
 if(form)notes.push(tr("Для фарма в особой форме сначала вручную нажми ","For special-form farming, first manually activate ")+title(D.talents[form])+".");
 if(has(588))notes.push(tr("Используй Arcane Crystals после заполнения заряда.","Use Arcane Crystals once charged."));
 if(plan.mode===0&&has(529)&&has(525)&&has(526))notes.push(tr("Raise Dead стоит первым для быстрого возрождения. Chemical Warfare накладывает яд перед Flatulent Spirit. Базовые атаки мага пропущены, чтобы сократить цикл.","Raise Dead leads for faster respawns. Chemical Warfare applies poison before Flatulent Spirit. Basic mage spells are omitted to keep the loop short."));
 if(plan.mode===0&&has(168)&&has(167))notes.push(tr("Сначала запусти Orb of Remembrance, затем Divine Intervention для возрождения после зачистки карты.","Start Orb of Remembrance, then Divine Intervention for respawns after a full clear."));
 if(has(490))notes.push(tr("Если копишь Cranium Cooking для отдельного захода, убери его с панели автобоя.","Remove Cranium Cooking from Auto if saving it for a dedicated run."));
 if(has(100))notes.push(tr("Big Pick — добыча руды.","Big Pick for mining."));
 if(has(115))notes.push(tr("Worming Undercover — рыбалка.","Worming Undercover for fishing."));
 if(has(460))notes.push(tr("Log on Logs — рубка деревьев.","Log on Logs for chopping."));
 const cell=x=>{
   const t=D.talents[x.id];
   const status=!known?"":x.from<0?tr("Добавить","Add"):plan.mode===1?tr("На панели","On bar"):x.from===x.index?tr("На месте","In place"):tr("Сейчас ","Now ")+pos(x.from);
   return `<div class="barcell" title="${effect({talent:t,bonus:0},x.level,x.level)}">
   <div class="barslot"><b>${1+x.index%6}</b>${icon(x.id,true)}<small>Lv ${x.level}</small></div>
   <div>${name(t)}</div>
   ${x.manual?`<small class="manual">${tr("Вручную","Manual")}</small>`:""}
   <small class="barstate">${x.unlock?tr("Сначала изучить","Learn first"):status}</small></div>`;
 };
 return `<section class="card barplan"><h3>${tr("Панель быстрого доступа","Skill bar")} · P${plan.pid+1}</h3>
 <p>${info}</p>
 ${!slots.length?tr("В этой сборке пока нет подходящих изученных навыков.","No suitable learned skills in this build yet."):""}
 ${Array.from({length:Math.ceil(slots.length/6)},(_,i)=>`<h4>${tr("Страница","Page")} ${i+1}</h4>
 <div class="bargrid">${slots.slice(i*6,i*6+6).map(cell).join("")}</div>`).join("")}
 ${notes.length?`<p>${notes.join(" ")}</p>`:""}
 ${!known?tr("В JSON нет панели этого пресета. Показан рекомендуемый порядок.","No saved bar for this preset. Showing recommended order."):""}
 ${extra.length?`<details><summary>${tr("Уже на панели, вне рекомендации","On your bar, outside this recommendation")} · ${extra.length}</summary>
 <p>${tr("Первая цифра — страница, вторая — ячейка. Полезные ручные навыки можно оставить на свободных местах.","Page.slot in the save. Keep useful manual actions in spare slots.")}</p>
 <div class="row-in">${extra.map(x=>`<span class="barslot">${pos(x.index)} ${icon(x.id,true)} ${title(D.talents[x.id])}</span>`).join("")}</div></details>`:""}
 </section>`;
}

function cardSettings(c,mode){
 const goal=o.cardGoals[mode]||0;
 const job=o.cardJobs[c.i]??CardPlan.jobFor(c);
 return CardPlan.pick(s,c,mode,goal,job);
}
function cardsView(c){
 const plan=cardSettings(c,o.mode);
 const header=tr("Карты и набор","Cards and set");
 if(!plan)return `<section class="card"><h3>${header}</h3>${tr("В JSON нет коллекции Cards0.","Missing Cards0 collection.")}</section>`;
 const {slots,cards,current,sets,passive}=plan;
 const jobNames=tr(["Все навыки","Горное дело","Рубка","Рыбалка","Ловля насекомых","Ловушки","Поклонение","Кулинария","Лаборатория","Спелеология"],["All skills","Mining","Chopping","Fishing","Catching","Trapping","Worship","Cooking","Laboratory","Spelunking"]);
 const focusNames=tr(["По сборке","Дроп","Опыт класса","Убийства и урон","Монеты","Кристальные монстры"],["Build default","Drops","Class EXP","Kills & damage","Coins","Crystal mobs"]);
 const selectCard=(id,options,value)=>`<select id="${id}" aria-label="${tr("Цель подбора","Card goal")}">${options.map(([i,v])=>`<option value="${i}" ${value===i?"selected":""}>${v}</option>`).join("")}</select>`;
 const bonus=(x,v)=>esc(tr(x.ru||x.en,x.en).replaceAll("{",fmt(v)));
 const selected=s.cards.sets[current];
 const setLine=(x,tag)=>`<div class="deckset">${icon("set"+x.id)}<div><small>${tag} · Lv ${x.lv} · ${x.owned}/${x.size} ${tr("карт","cards")}</small><b>${bonus(x,x.value)}</b>
 <small>${esc(D.cardGroups[x.id].cards.slice(0,2).map(card=>card.name).join(" · "))} …</small>
 <small>${tr("Сумма уровней","Level sum")} ${x.total} ÷ ${x.size} → ${x.lv}</small></div></div>`;
 return `<section class="card cardplan"><div class="row-in"><h3>${header}</h3>
 ${o.mode===2?selectCard("cardJob",[0,1,3,4,6,7,9,10,14,19].map((id,i)=>[id,jobNames[i]]),plan.job):selectCard("cardFocus",focusNames.slice(0,o.mode===1?5:6).map((x,i)=>[i,x]),o.cardGoals[o.mode]||0)}
 ${button(tr("Все карты · CSV","All decks · CSV"),"exportcards",1)}
 <span>${cards.length}/${slots} · ${tr("В коллекции","Collected")} ${s.cards.pool.length+s.cards.auto.length}</span></div>
 <div class="decksets">${sets.length?setLine(sets[0],current===sets[0].id?tr("Набор уже выбран","Set already active"):tr("Рекомендуемый набор","Recommended set")):tr("Нет доступного набора под эту цель.","No unlocked set for this goal.")}
 ${selected&&selected.id!==sets[0]?.id?setLine(selected,tr("Сейчас","Current")):""}</div>
 <div class="deckgrid">${cards.map(x=>`<div class="deckcard">
 <div class="decktop">#${x.slot+1} ${x.double?'<b>×2 · '+tr("Чип","Chip")+'</b>':""}</div>
 ${icon("card"+x.id)}<b>${esc(x.name)}</b><span class="starcount">Lv ${x.lv} · ${x.lv-1} ★</span>
 <div>${bonus(x,x.bonus)}</div>
 <small>${x.from<0?tr("Поставить","Equip"):x.from===x.slot?tr("На месте","In place"):tr("Сейчас #","Currently #")+(x.from+1)}</small></div>`).join("")}</div>
 <p>${tr("Приоритеты ориентировочные. Показаны бонусы карт с учётом чипов ×2 до общих усилителей. Обычные ячейки взаимозаменяемы.","Priorities are estimates. Values include ×2 chips before global boosts. Regular slots are interchangeable.")}</p>
 ${!cards.length?tr("Подходящих карт в коллекции пока нет.","No matching cards owned yet."):""}
 ${sets.length>1?`<details><summary>${tr("Другие доступные наборы для цели","Other eligible sets")} · ${sets.length-1}</summary><div class="decksets">${sets.slice(1).map(x=>setLine(x,tr("Вариант","Alternative"))).join("")}</div></details>`:""}
 ${passive.length?`<details><summary>${tr("Уже работают без экипировки","Already active without equipping")} · ${passive.length}</summary><div class="row-in">${passive.map(x=>`<span class="barslot">${icon("card"+x.id,true)} ${esc(x.name)} · ${bonus(x,x.value)}</span>`).join("")}</div></details>`:""}
 </section>`;
}

function exportCards(){
 const rows=[["Character","Class","Build","Goal","Slot","Card","Stars","Chip","Bonus","Old slot","Set bonus","Set level"]];
 for(const c of s.chars)roles().forEach((role,m)=>{
   const plan=cardSettings(c,m);
   const set=plan.sets[0];
   const goal=m===2?({0:"General",1:"Mining",3:"Chopping",4:"Fishing",6:"Catching",7:"Trapping",9:"Worship",10:"Cooking",14:"Lab",19:"Spelunking"})[plan.job]:
     ["Default","Drops","Class EXP","Kills","Coins","Crystals"][o.cardGoals[m]||0];
   for(const x of plan.cards)rows.push([c.name,D.classes[c.c],role,goal,x.slot+1,x.name,x.lv-1,x.double?"x2":"",x.en.replace("{",x.bonus),x.from<0?"":x.from+1,set?.en.replace("{",set.value)||"",set?.lv||0]);
 });
 exportTable(rows,"IdleOn-cards.csv");
}

function signSettings(c,mode){
 return SignPlan.pick(s,c,mode,o.cardGoals[mode],o.cardJobs[c.i],!!o.forsaken[c.i]);
}
function signView(c){
 const plan=signSettings(c,o.mode);
 const header=tr("Звёздные знаки","Star signs");
 if(!plan)return `<section class="card"><h3>${header}</h3>${tr("Нет списка открытых знаков StarSg.","Missing StarSg unlock data.")}</section>`;
 const {slots,open,passive,limit,global}=s.signs;
 const {selected,remove,alternatives,offer}=plan;
 const includes=(a,x)=>a.some(v=>v.id===x.id);
 const label=x=>esc(x.key.replaceAll("_"," "));
 const src=(x,status)=>{
   const letter="abc"[x.page];
   return "img/signs/SignStar"+(includes(global,x)?letter.toUpperCase()+"2":status+letter)+".png";
 };
 const description=x=>esc(tr(x.ru,x.en).filter(v=>!includes(passive,x)||!v.startsWith("-")).join(" ").replaceAll("&"," ≥ "));
 const pic=x=>`<img width="30" height="30" alt="" src="${src(x,includes(selected,x)?3:2)}">`;
 const page=x=>tr("Карта ","Chart ")+(x.page+1);
 const item=x=>`<div class="signitem">${pic(x)}<div><b>${label(x)}</b> · ${page(x)}<small>${description(x)}</small></div></div>`;
 function chart(p){
   const group=D.signs.filter(x=>x.page===p);
   return `<h4>${tr("Карта ","Chart ")}${p+1}</h4>
   <div class="signscroll"><div class="skymap">
   <img alt="" width="948" height="397" src="img/signs/SignBG${p+1}.png">
   ${group.map(x=>{
     const n=selected.findIndex(r=>r.id===x.id),inf=includes(passive,x);
     return `<span class="skypoint ${n>=0?"chosen":""}" style="left:${x.x}px;top:${x.y}px" title="${label(x)} · ${description(x)}">
      <img alt="${label(x)}" src="${!includes(open,x)?"img/signs/SignStar0"+"abc"[p]+".png":src(x,n>=0?3:2)}">
      ${inf?`<img class="infsign" src="img/signs/SignStarInf${p}.png" alt="∞">`:""}
      ${n>=0?`<b>${n+1}</b>`:""}</span>`;
   }).join("")}</div></div>`;
 }
 const status=x=>!c.signs.known?"":c.signs.ids.includes(x.id)?tr("Оставить","Keep"):tr("Поставить","Equip");
 return `<section class="card signplan"><div class="row-in"><h3>${header}</h3>
 <span>${tr("Открыто","Unlocked")} ${open.length} · ∞ ${passive.length} · ${tr("Места","Slots")} ${selected.length}/${slots}</span>
 ${button(tr("Все знаки · CSV","All signs · CSV"),"exportsigns",1)}</div>
 <p>${tr("Цель и профессия те же, что в подборе карт. Знаки общие для обоих пресетов персонажа. Показаны базовые бонусы.","Uses the card goal and profession. Both talent presets share the same signs. Base bonuses shown.")}</p>
 ${c.signs.chip?'<p>'+tr("Установлен Silkrode Nanochip. Значения в списке указаны до усилений.","Silkrode Nanochip equipped. Listed values are before boosts.")+'</p>':""}
 <div class="signrows">${selected.map((x,i)=>`<div class="signpick"><div class="decktop"><b>#${i+1} · ${page(x)}</b>${status(x)}</div><div class="signitem">${pic(x)}<b>${label(x)}</b></div>${description(x)}</div>`).join("")}</div>
 ${selected.length<slots?`<p>${tr("Остальные места свободны. Других подходящих открытых знаков для этой цели нет.","Remaining slots are free. No more suitable unlocked signs for this goal.")}</p>`:""}
 ${remove.length?`<h4>${tr("Снять","Unequip")}</h4><div class="row-in">${remove.map(x=>`<div class="signitem">${pic(x)}<div>${label(x)}${includes(passive,x)?`<small>∞ ${tr("Уже работает пассивно","Already passive")}</small>`:""}</div></div>`).join("")}</div>`:""}
 ${offer?`<div class="row-in">${button(tr("Учитывать The Forsaken","Include The Forsaken"),"forsaken",1,!!o.forsaken[c.i])}<span>${tr("+6% АФК в бою, −80% HP и −50% защиты. Проверь выживаемость на карте.","+6% combat AFK, −80% HP and −50% defence. Check map survival.")}</span></div>`:""}
 <details><summary>${tr("Где найти знаки на карте","Find signs on the chart")}</summary>${[...new Set(selected.map(x=>x.page))].sort().map(chart).join("")||"—"}</details>
 <details><summary>${tr("Работают без ячейки","Active without a slot")} · ∞ ${passive.length} + ${global.length}</summary>
 <p>${tr("Разлом и блестящие питомцы охватывают первые ","Rift and shiny pets cover the first ")}${limit}${tr(" знаков. Учитываются только открытые. Знаки Cosmos действуют на весь аккаунт."," signs if unlocked. Cosmos unlocks are account-wide.")}</p>
 <div class="signrows">${passive.map(item).join("")}${global.map(item).join("")}</div></details>
 ${alternatives.length?`<details><summary>${tr("Варианты для замены","Alternatives")}</summary><div class="signrows">${alternatives.map(item).join("")}</div></details>`:""}
 </section>`;
}
function exportSigns(){
 const rows=[["Character","Class","Build","Priority","Chart","Sign","Base effect","Action","Passive signs"]];
 for(const c of s.chars)roles().forEach((role,m)=>{
   const {selected,remove}=signSettings(c,m);
   const passive=s.signs.passive.map(x=>x.key.replaceAll("_"," ")).join(", ");
   for(const [i,x] of [...selected,...remove].entries()){
     rows.push([c.name,D.classes[c.c],role,i<selected.length?i+1:"",x.page+1,x.key.replaceAll("_"," "),x.en.join(" "),i>=selected.length?"Remove":c.signs.ids.includes(x.id)?"Keep":"Equip",passive]);
   }
 });
 exportTable(rows,"IdleOn-signs.csv");
}
