(()=>{
  "use strict";
  const D=TRAPS,T=TrapPlan,$=s=>document.querySelector(s);
  const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const get=k=>{try{return localStorage.getItem(k)}catch{}};
  function put(k,v){try{localStorage.setItem(k,v)}catch{}}
  let ru=get("tr-lang")==="ru",tab="plan",a,raw,profile,o={},request;
  const t=(r,e)=>ru?r:e,clean=x=>esc(x).replaceAll("_"," ").replaceAll("|"," ");
  const f=x=>Number(x||0).toLocaleString(ru?"ru":"en",{maximumSignificantDigits:5,notation:Math.abs(x)>=1e5?"compact":"standard"});
  const label=pair=>clean(pair?.[ru?1:0]||pair?.[0]);
  const name=k=>label(D.names[k])||clean(k);
  const icon=k=>{const i=D.names[k]?.[2];return i==null?"":`<i class="icon" style="background-size:${36*D.cols}px auto;background-position:${-36*(i%D.cols)}px ${-36*Math.floor(i/D.cols)}px"></i>`};
  const item=k=>`<span class="item">${icon(k)}${name(k)}</span>`;
  const time=s=>s<3600?f(Math.ceil(s/60))+t(" мин"," min"):f(s/3600)+t(" ч"," h");
  const mode=m=>clean(D.types[m.type])+" · "+time(m.sec);
  const mult=m=>`×${m.q} Qty · ×${m.r} Shiny · ×${m.x} EXP`;
  const section=(title,body)=>`<section class="box"><h2>${title}</h2>${body}</section>`;
  const table=(head,rows)=>`<div class="scroller"><table><thead><tr>${head.map(x=>"<th>"+x+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")}</tbody></table></div>`;
  const select=(k,title,opts,value=o[k])=>`<label>${title}<select data-k="${k}">${opts.map(([id,text])=>`<option value="${id}" ${String(value)===String(id)?"selected":""}>${text}</option>`).join("")}</select></label>`;
  const num=(k,title,hint)=>`<label>${title}<input type="number" step="any" min="0" data-k="${k}" placeholder="${hint}" value="${esc(o[k]??"")}"></label>`;
  const tile=(title,x,note)=>`<div class="tile">${title}<strong>${x}</strong><small>${note}</small></div>`;
  const objectives=()=>({mix:t("Оптимальный","Balanced"),ref:t("Только очистка","Refinery only"),Q:t("Количество","Quantity"),S:t("Сияющие","Shinies"),X:t("Опыт","EXP")});
  const daily=()=>[t("Обычные/сут","Qty/day"),t("Сияющие/сут","Shiny/day"),t("Опыт/сут","EXP/day")];
  const values=(r,k=1)=>[f(k*r.Q),f(k*r.S),f(k*r.X)];
  function controls(r){
    const heroes=a.heroes.map(h=>[h.index,esc(h.name)+" · "+h.lv+" LV"]);
    const species=a.unlocked.map(k=>[k,name(k)+(o.goal==="S"?" → "+name(k+"A"):"")]);
    const one=["Q","S","X"].includes(o.goal);
    const cfg=`<div class="fields">
      ${select("goal",t("Цель","Goal"),Object.entries(objectives()))}
      ${one?select("key",t("Зверёк","Critter"),[["",t("Авто · максимум","Auto · highest")],...species]):num("buffer",t("Запас очистки, %","Refinery buffer, %"),15)}
      ${select("owner",t("Чьи слоты","Slot owner"),[["",t("Все персонажи","All characters")],...heroes])}
      ${a.drone?select("setter",t("Кто ставит через дрон","Drone setter"),[["",t("Авто по слоту","Best per slot")],...heroes]):""}
      ${select("collector",t("Кто активен при сбросе","Active at reset"),[["",t("Авто","Auto")+" · "+esc(r.c.name)],...heroes],o.collector||"")}
      ${select("talents",t("Таланты","Talents"),[["free",t("Свободные очки","Free points")],["move",t("Перенос у охотника","Hunter respec")],["off",t("Из сохранения","Equipped")]])}
      ${select("kits",t("Комплекты","Loadouts"),[["on",t("Автоподбор","Optimize")],["off",t("Из сохранения","Equipped")]],o.kits?"on":"off")}
      ${["mix","X"].includes(o.goal)?select("xpOwner",t("Приоритет опыта","EXP priority"),[["",t("Без приоритета","No priority")],...heroes.filter(([i])=>r.owners.some(x=>x.index===i))],r.focus?.index??""):""}
    </div>`;
    const desc=one?t("Все выбранные слоты идут на одну цель. Расход очистки виден на её вкладке.","Uses all selected slots for this goal. Check refinery coverage on its tab."):
      o.goal==="ref"?t("Резервируем минимум слотов под расход включённых солей. Свободные слоты в прогноз не входят.","Reserve slots for active salts. Unassigned slots are excluded from output."):
      t("Сначала очистка и приоритет опыта. Каждые пять оставшихся слотов делим между опытом, добычей и сияющими в пропорции 2 / 2 / 1. Приоритет у закрытых виал, квестов, пузырей и пустого склада.","Refinery and priority EXP first. Each five remaining slots split 2 / 2 / 1 for EXP, quantity and shinies. Locked vials, quests, bubbles and empty stock get priority.");
    return `<section class="box stack controls">${cfg}<details data-open="explainGoal"><summary>${t("Как распределяются слоты","How slots are assigned")}</summary><div class="hint">${desc}</div></details></section>`;
  }
  function summary(r){
    return `<div class="tiles">${tile(t("Слоты в плане","Planned slots"),r.rows.length+" / "+(r.rows.length+r.free),t("Установлено сейчас","Currently placed")+" · "+r.current.length)}
      ${daily().map((k,i)=>tile(k,"≈ "+values(r.total)[i],t("Сейчас","Current")+" · "+values(r.now)[i])).join("")}</div>`;
  }
  function fuel(r){
    const active=r.refs.filter(x=>x.on);
    return `<div class="row"><b>${t("Очистка","Refinery")}</b>${active.map(x=>`<span class="pill ${x.output>=x.target&&!x.bridge?"good":"warn"}">${name(x.key)} · ${x.output<x.target?t("не хватает","shortfall"):x.bridge?t("нужен стартовый запас","needs initial stock"):"✓"}</span>`).join("")||t("Нет включённых солей со зверьками","No active critter salts")}</div>`;
  }
  let activeSlot="",viewPlan;
  function slotInfo(x,current){
    if(!x)return "";
    const m=x.mode;
    const earned=[x.Q,x.S,x.X].map(v=>f(v*m.days)).join(" / ");
    return `<div class="slotDetail"><div>${item(x.key)} · ${esc(x.owner.name)} #${x.slot}
        <p>${clean(D.critters[x.key].place)} · ${t("Шанс сияющего","Shiny chance")} ${f(x.chance*100)}%</p></div>
      <div>${item("TrapBoxSet"+(m.type+1))} · ${time(m.sec)}
      <p>${current?(x.left?t("До готовности ","Ready in ")+time(x.left):t("Готово","Ready")):mult(m)} · ${t("каждые","every")} ${m.days} ${t("дн.","d")}</p></div>
      <div><b>${current?t("Установлено","Placed"):t("Ставит ","Placed by ")+esc(x.h.name)+" · "+kitTag(x.h)}</b>
      <p>${t("За сбор · улов / сияющие / опыт","Per collection · quantity / shiny / EXP")}<br>${earned}</p></div></div>`;
  }
  function board(r,current=false){
    const rows=current?r.current:r.rows;
    const byId=new Map(rows.map(x=>[x.owner.index+"-"+x.slot,x]));
    if(!byId.has(activeSlot))activeSlot=byId.keys().next().value||"";
    const cell=(h,slot)=>{
      const key=h.index+"-"+slot,x=byId.get(key);
      if(!x)return `<span class="trapVoid">${slot>h.slots?"·":"+"}</span>`;
      const m=x.mode,id="TrapBoxSet"+(m.type+1);
      const short=current?(x.left?time(x.left):"✓"):time(m.sec);
      const detail=current?time(m.sec):m.r>1?"×"+m.r+" Shiny":"×"+m.x+" EXP";
      const tip=name(x.key)+" · "+mode(m)+(current?"":" · "+mult(m)+" · "+esc(x.h.name));
      return `<button type="button" class="trapCell ${x.purpose||""}" data-slot="${key}" title="${tip}" aria-label="${esc(h.name)} #${slot} · ${tip}" aria-pressed="${activeSlot===key}">
        <span class="pair">${icon(x.key)}${icon(id)}</span><b>${short}</b>
        <span>${current?f(x.Q*m.days)+" Qty":"×"+m.q+" Qty"} · ${detail}</span></button>`;
    };
    return `<section class="box board">
      <div class="row heading"><h2>${current?t("Установленные ловушки","Placed traps"):t("План по слотам","Slot plan")}</h2>
      <div class="row">${current?t("Осталось · улов и длительность","Time left · catch and duration"):["ref","Q","S","X"].map(k=>`<span class="legend ${k}">${objectives()[k]}</span>`).join("")}</div></div>
      <p class="hint">${t("Нажми на ячейку, чтобы увидеть подробности. Плюс — свободный слот, точка — закрытый.","Select a slot for details. Plus marks a free slot, dot a locked one.")}</p>
      <div id="slotDetail" aria-live="polite">${slotInfo(byId.get(activeSlot),current)}</div>
      <div class="boardScroll"><div class="boardGrid">
        <div class="slotName">${t("Владелец","Owner")}</div>${Array.from({length:8},(_,j)=>`<div class="slotNo">#${j+1}</div>`).join("")}
        ${r.owners.map(h=>`<div class="ownerCell"><span data-face="${h.index}"></span><div>${esc(h.name)}<small>LV ${h.lv} · ${rows.filter(x=>x.owner.index===h.index).length}/${h.slots}</small></div></div>${Array.from({length:8},(_,i)=>cell(h,i+1)).join("")}`).join("")}
      </div></div></section>`;
  }
  function faces(){
    const snapshot=a;
    Portraits.ready.then(()=>{
      if(snapshot!==a)return;
      document.querySelectorAll("[data-face]").forEach(el=>{
        const h=a.heroes.find(x=>x.index===+el.dataset.face);
        const url=Portraits.render(h);
        if(url){const img=new Image();img.alt="";img.src=url;el.replaceChildren(img)}
        else el.innerHTML=Portraits.fallbackCharacterMarkup(h,{slot:h.index});
      });
    });
  }
  function talentPanel(r){
    const selected=[r.c,...new Set(r.rows.map(x=>x.h))],seen=new Set();
    if(o.talents==="off")return section(t("Таланты","Talents"),t("Используется текущая раскладка.","Using saved talents."));
    const cards=selected.map(h=>{
      const plan=h.talentPlan;
      const key=h.index+"-"+plan?.role;
      if(seen.has(key))return "";
      seen.add(key);
      const heading=esc(h.name)+" · "+kitTag(h);
      if(!plan)return section(heading,t("В сохранении нет уровней или лимитов талантов.","Missing talent levels or caps."));
      if(!plan.sections.length)return section(heading,t("Нет доступных талантов для этой роли.","No eligible talents for this role."));
      const sections=plan.sections.map(s=>{
        const id=h.index+"-"+s.t;
        const page=s.t===5?t("Звёздные","Star talents"):"T"+(s.t+1);
        const free=`<label>${t("Свободно","Free")} <input type="number" min="0" step="1" data-free="${id}" placeholder="${s.free}" value="${esc(o.free?.[id]??"")}"></label>`;
        return `<div class="entry"><div class="row heading"><b>${page} · ${t("Остаток","Left")} ${s.left}</b>${free}</div>
          ${table([t("Талант","Talent"),t("Было","Now"),t("Цель","Goal"),t("Лимит","Cap"),"±"],s.rows.map(x=>[
            label(D.talents.labels[x.id])+"<small>"+(s.t===5?"★"+x.page:page)+" · #"+x.slot+"</small>",x.before,
            "<b>"+x.target+"</b>",x.cap,`<span class="${x.target>x.before?"good":"warn"}">${x.target===x.before?"—":(x.target>x.before?"+":"")+(x.target-x.before)}</span>`]))}</div>`;
      }).join("");
      return section(heading,`<p>${t("Активный пресет","Active preset")} ${plan.active+1}</p>`+sections);
    }).join("");
    return `<div class="hint">${t("Для каждой роли показан отдельный вариант от текущего пресета. Не складывай расходы между вариантами. Пределы взяты из сохранения, бонусные уровни не требуют очков. Свободные очки рассчитаны по аккаунту и двум пресетам. Уточни число по игре, если оно отличается. Пустое поле возвращает авторасчёт.","Each role starts from the active preset. Do not add the budgets together. Saved caps exclude bonus levels. Free points are estimated from account bonuses and both presets. Override with the in-game count or clear for automatic values.")}</div>
      ${o.talents==="move"?`<p class="flag">${t("Перенос между Eagle Eye, Invasive Species, Shroom Bait и Reflective Eyesight требует сброса или отдельного пресета. Остальные вложения сохраняются.","Moving points between the four Hunter trapping talents requires a reset or separate preset. Other investments are preserved.")}</p>`:""}
      <div class="catalog talents">${cards}</div>`;
  }
  function assignments(r){
    const grouped=new Map();
    for(const x of r.rows){
      const id=[x.h.index,x.h.kit?.role,x.h.tool,x.key,x.mode.type,x.mode.index,x.purpose].join("-");
      if(!grouped.has(id))grouped.set(id,{...x,slots:[]});
      grouped.get(id).slots.push(esc(x.owner.name)+" #"+x.slot);
    }
    const groups=[...grouped.values()];
    return section(t("Порядок установки","Placement order"),
      `<p class="hint">${t("Открой строку, чтобы увидеть владельцев и номера слотов. Цифры за сутки усреднены по полным циклам.","Expand a row for owners and slot numbers. Daily rates average complete cycles.")}</p>`+
      (groups.length?groups.map((x,i)=>`<details data-open="g${i}" class="entry"><summary>${item(x.key)} · ${mode(x.mode)} · ${x.slots.length} × <span class="pill">${objectives()[x.purpose]}</span>
      <small>${esc(x.h.name)} ${o.kits?"· "+kitTag(x.h):""} → ${clean(D.critters[x.key].place)} · ${mult(x.mode)} · ${t("сбор раз в","collect every")} ${x.mode.days} ${t("дн.","d")}</small></summary>
      <p>${x.slots.join(" · ")}</p><p class="hint">${t("Шанс за один сбор","Chance per collection")} · ${f(x.chance*100)}% · ×${r.c.pack}</p>${table(daily(),[values(x,x.slots.length)])}</details>`).join(""):t("Нет назначений. Проверь доступ к зверькам, инструмент и включённые соли.","No assignments. Check unlocks, equipment and active salts.")));
  }
  function refinery(r){
    const sec=tab=>a.refs.find(x=>x.tab===tab).seconds;
    const cfg=[1,2].map(j=>num("sec"+j,t("Цикл, сек · ","Seconds/cycle · ")+(j===1?"Synthetic":"Polymerization"),sec(j))+
      num("extra"+j,t("Доп. циклов/сут · ","Extra cycles/day · ")+(j+1),0)).join("");
    return section(t("Потребности очистки","Refinery demand"),`<div class="fields">${cfg}</div>
      <p class="hint">${t("Можно ввести длительность из игры и дополнительные циклы от ускорений. Пустое поле возвращает расчёт по сохранению. Считаем непрерывную работу без остановки на ранге.","Enter game cycle times or extra cycles from boosts. Clear for save estimates. Assumes continuous operation without rank stops.")}</p>`)+
      '<div class="catalog">'+r.refs.map(x=>section(item(x.key),`<p>${item(x.salt)} · ${t("Ранг","Rank")} ${x.rank} · ${x.on?t("вкл.","on"):t("выкл.","off")}</p>
      <p>${f(x.cost)} × ${f(x.cycles)} ${t("циклов/сут","cycles/day")} · ${f(x.seconds)} ${t("сек","s")}</p>
      <p>${t("Расход / с запасом","Use / with buffer")} <b>${f(x.use)} / ${f(x.target)}</b></p>
      <p>${t("Склад","Stock")} <b>${f(x.stock)}</b> ${x.use?"· "+f(x.stock/x.use)+t(" дн."," d"):""}</p>
      <p>${t("Сейчас / план за сутки","Current / planned daily")} <b>${f(x.now)} / ${f(x.output)}</b></p>
      ${x.on?`<p class="${x.output>=x.target?"good":"warn"}">${t("Баланс к цели","Balance vs target")} <b>${f(x.output-x.target)}</b> · ${t("Резерв слотов","Reserved slots")} ${x.assigned}</p>
      ${!a.unlocked.includes(x.key)?t("Вид пока закрыт.","Critter locked."):""}
      ${x.bridge?`<p class="warn">${t("До первых поставок дополнительно нужно","Additional stock for first deliveries")} ${f(x.bridge)}</p>`:""}`:""}`)).join("")+"</div>"+
      section(t("Как читать расчёт","How to read this"),t("Сырьё за цикл равно базовой цене × целая часть ранга в степени 1,5. Для резерва берём средний расход за сутки с запасом. Отдельно проверяем остаток перед каждой выплатой первого цикла. Если запаса мало, сначала обеспечь склад короткими ловушками. Остальные ингредиенты и печать не входят в баланс.","Each cycle costs base price × floor(rank^1.5). The reserve covers average daily use with a buffer. Starting stock is checked before each first-cycle delivery. Use short timers to build stock if necessary. Other ingredients and prints are excluded."));
  }
  function comparison(r){
    const key=a.unlocked.includes(o.inspect)?o.inspect:a.unlocked.includes(o.key)?o.key:a.unlocked.at(-1);
    if(!key)return section(t("Режимы","Modes"),t("Нет открытых видов","No unlocked species"));
    const g=o.order||(["Q","S","X"].includes(o.goal)?o.goal:"Q");
    const rows=r.options(key,g,r.owners[0]);
    const options=select("inspect",t("Зверёк","Critter"),a.unlocked.map(k=>[k,name(k)]),key)+select("order",t("Сортировка","Sort"),["Q","S","X"].map(k=>[k,objectives()[k]]),g);
    const all=[...rows,...T.modes.filter(m=>!rows.some(x=>x.mode===m)).map(mode=>({mode}))];
    return section(t("Сравнение одного слота","Single-slot comparison"),`<div class="fields">${options}</div>
      <p>${item(key)} · ${clean(D.critters[key].place)} · ${rows.length} / ${all.length} ${t("доступно","available")}</p>`+
      table([t("Ловушка","Trap"),t("Цикл, дн.","Days"),t("Ставит","Setter"),t("Шанс","Chance"),...daily()],all.map(x=>[
        mode(x.mode)+"<small>"+mult(x.mode)+"</small>",x.mode.days,x.h?esc(x.h.name):"🔒",x.h?f(100*x.chance)+"%":"—",...x.h?values(x):["—","—","—"]]))+
        `<p class="hint">${t("Таймеры показаны по секундам из клиента. За каждый сброс начисляется не более одной награды. Одинаковое время может означать разные множители.","Times use the client’s actual seconds. At most one reward per reset. Equal times can have different multipliers.")}</p>`);
  }
  function catalog(r){
    function usage(k,id){
      const u=D.critters[k].uses[id],lines=[],rare=id!==k;
      for(const i of u.vial||[]){
        const lv=a.v("CauldronInfo",4,i);
        lines.push(`<b>${t("Виала","Vial")} · ${label(D.vials[i])}</b> ${lv}/13 ${lv===0?t("· открыть в котле","· unlock in cauldron"):lv<13?t("· базовая цена ","· base cost ")+f(D.costs[lv]):"✓"}`);
      }
      for(const [j,i] of u.bub||[])lines.push(t("Пузырь","Bubble")+" · "+label(D.bubbles[j][i])+" · LV "+a.v("CauldronInfo",j,i));
      for(const q of u.quest||[]){
        const info=D.quests[q];
        lines.push((a.v("QuestComplete_"+r.c.index,q)?"✓ ":"")+t("Квест","Quest")+" · "+clean(info.npc)+" · "+(info.req||[]).filter(([x])=>x===id).map(([,n])=>f(n)).join(", "));
      }
      for(const [x,n] of u.ref||[])lines.push(t("Очистка","Refinery")+" · "+name(x)+" ×"+n);
      for(const [x,n] of u.anvil||[])lines.push(t("Крафт","Craft")+" · "+name(x)+" ×"+f(n));
      for(const x of u.stamp||[])lines.push(t("Штамп","Stamp")+" · "+name(x));
      for(const [en,ru,n] of [...u.jewel||[],...u.chip||[]])lines.push(t("Лаборатория","Lab")+" · "+label([en,ru])+" ×"+f(n));
      const rate=r.rows.filter(x=>x.key===k).reduce((s,x)=>s+x[rare?"S":"Q"],0);
      return `<div class="entry">${item(id)}<p>${t("Склад","Stock")} ${f(a.stock[id])} · +${f(rate)}${t("/сут","/day")}</p>
      ${lines.join("<br>")||t("Нет известных затрат в справочнике","No costs in the item guide")}
      ${a.unlocked.includes(k)?`<p><button class="link" data-target="${id}">${t("Максимизировать","Maximize")} →</button></p>`:""}</div>`;
    }
    return `<div class="hint">${t("Галочки квестов относятся к выбранному сборщику. Указаны базовые затраты до скидок.","Quest checks refer to the selected collector. Costs before discounts.")}</div><div class="catalog">`+T.keys.map(k=>{
      const d=D.critters[k];
      return section((a.unlocked.includes(k)?"":"🔒 ")+clean(d.place),`<div class="hint">${t("Порог","Threshold")} ${f(d.threshold)} · EXP ×${d.xp} · ${f(d.chance)}%</div>`+usage(k,k)+usage(k,k+"A"));
    }).join("")+"</div>";
  }
  function xpStatus(r){
    const h=r.focus;
    if(!h)return "";
    const others=a.heroes.filter(x=>x.index!==h.index),lower=others.filter(x=>x.lv<h.lv);
    const target=Math.max(0,...others.map(x=>x.lv))+1;
    const xp=list=>list.filter(x=>x.owner.index===h.index).reduce((s,x)=>s+x.X,0);
    const maestro=h.classId>=3&&h.classId<=5;
    return `<div class="box note"><b>${esc(h.name)} · LV ${h.lv} · ${t("Опыт за сутки","Daily EXP")} ${f(xp(r.current))} → ${f(xp(r.rows))}</b>
      <p>${t("В оптимальном режиме после очистки все свободные слоты этого героя идут на опыт. В режиме «Опыт» качаются все выбранные владельцы. Опыт других владельцев ему не передаётся.","Balanced mode assigns all remaining slots of this hero to EXP after fuel. EXP mode trains every selected owner. Other owners keep their EXP.")}</p>
      ${maestro?`<p>${t("Таланты Maestro работают на установщика, если его Trapping строго ниже.","Maestro talents apply to a setter with strictly lower Trapping.")} ${lower.length} / ${others.length} ·
      ${target>h.lv?t("Для лидерства нужен уровень ","Lead at level ")+target:t("Уже впереди всех","Already ahead")}
      · ${t("Таланты","Talents")} +${f(h.M.tal(1,42,h.index))}% EXP / +${f(h.M.tal(1,43,h.index))}% Eff.</p>`:""}</div>`;
  }
  function kitTag(h){
    const role=h.talentPlan?.role||h.kit?.role;
    if(role==="S")return t("Установка · сияющие","Place · shiny");
    return role==="open"?t("Сбор","Collection"):role==="X"?t("Установка · опыт","Place · EXP"):t("Установка · улов","Place · catch");
  }
  function kits(r){
    if(!o.kits)return section(t("Комплекты","Loadouts"),t("Выбери автоподбор комплектов сверху.","Choose automatic loadouts above."));
    const labels=t(["Шлем","Оружие","Нагрудник","Кулон","Штаны","Кольцо 1","Обувь","Кольцо 2","Премиум-шлем","Брелок 1","Трофей","Брелок 2","Плащ","Кольцо чата","Табличка","Мантия","","","","","Ловушка"],
      ["Helmet","Weapon","Shirt","Pendant","Pants","Ring 1","Shoes","Ring 2","Premium hat","Keychain 1","Trophy","Keychain 2","Cape","Chat ring","Nametag","Gown","","","","","Trap"]);
    const title=id=>{const def=TrapKits.item(id);return clean((ru&&def?.ru)||def?.en||id)};
    function source(s){
      if(!s)return "";
      const who=s.owner<0?t("Склад","Storage"):esc(a.heroes.find(x=>x.index===s.owner)?.name);
      return who+" · "+(s.worn?(s.food?t("Еда","Food")+" #"+(s.index+1):labels[s.index]):"#"+(s.index+1));
    }
    const sets=[r.c,...new Set(r.rows.map(x=>x.h))];
    const blocks=sets.map(h=>{
      const k=h.kit,deck=k.deck,reset=k.role==="open";
      const old=a.heroes.find(x=>x.index===h.index);
      const uses=r.rows.filter(x=>x.h===h);
      const slotList=uses.map(x=>esc(x.owner.name)+" #"+x.slot).join(" · ");
      const prayerName=i=>clean(D.prayers[i]?.[0]);
      const remove=h.M.ch.prayers.filter(i=>i>=0&&!k.prayers.includes(i));
      const needed=deck?.slots.filter(x=>x.card&&deck.auto.every(y=>y.id!==x.target)&&
        (x.changed|| (reset?[48,53]:k.role==="X"?[50,58]:[5,7,9,24,27,30,57,82,84,98]).includes(x.card.stat)))||[];
      const set=deck?.targetSet||deck?.currentSet;
      const no=t("Оставить как есть","Keep current");
      const summary=reset?`${t("Шанс при открытии","Open chance")} ×${f(old.open)} → ×${f(h.open)} · ${t("Пачка","Bundle")} ${old.pack} → ${h.pack}`:
        `Eff. ${f(old.eff)} → ${f(h.eff)} · EXP ×${f(old.xp)} → ×${f(h.xp)}`;
      return section(kitTag(h)+" · "+esc(h.name),`<p class="good">${summary}</p>
        ${reset?`<p class="hint">${t("Надеть перед ежедневным сбросом. Снаряжение и карты здесь усиливают шанс сияющих через еду и карты. Доли опыта и добычи задаёт Eagle Eye с бонусами.","Equip before reset. Gear and cards affect shiny rolls through food and cards. Eagle Eye and its bonuses determine EXP and catch shares.")}</p>`:
          `<details data-open="uses${sets.indexOf(h)}"><summary>${t("Слоты для установки","Slots to place")} · ${uses.length}</summary>${slotList}</details>`}
        <div class="entry"><b>${t("Экипировка","Equipment")}</b>
        ${k.rows.length?table([t("Слот","Slot"),t("Надеть","Equip"),t("Откуда","From")],k.rows.map(x=>[labels[x.slot],title(x.item.id),source(x.item.source)])):" · "+no}</div>
        <div class="entry"><b>${t("Карты","Cards")}</b>${needed.length?needed.map(x=>`<p>#${x.index+1} ${x.dbl?"×2":""} · ${clean(ru&&x.card.nameRu||x.card.name)} · ${clean((ru?x.card.ru:x.card.en)?.replace("{",f(x.card.bonus)))} ${x.changed?"":"✓"}</p>`).join(""):" · "+no}
        ${deck?.auto.length?`<p class="hint">${t("Пассивно","Passive")} · ${deck.auto.filter(x=>deck.plannedCards[x.stat]&&(reset?[48,53]:k.role==="X"?[50,58]:[5,7,9,24,27,30,57,82,84,98]).includes(x.stat)).map(x=>clean(ru&&x.nameRu||x.name)).join(", ")||"—"}</p>`:""}
        ${set?`<p>${t("Набор","Set")} #${set.id+1} · ${clean((ru?set.ru:set.en)?.replace("{",f(set.value)))}</p>`:""}</div>
        <div class="entry"><b>${t("Еда","Food")}</b>
        ${k.food.map(x=>`<p>${item(x.id)} ×${x.qty.toLocaleString(ru?"ru":"en")} · ${source({...x.source,food:true})}</p>`).join("")||" · "+t("Нет подходящей еды","No matching food")}</div>
        <div class="entry"><b>${t("Молитвы","Prayers")}</b> · ${k.prayers.map(prayerName).join(", ")||t("Пустые слоты","Empty slots")}
        ${remove.length?`<p>${t("Временно снять","Temporarily remove")} · ${remove.map(prayerName).join(", ")}</p>`:""}
        ${k.prayers.includes(2)?`<p class="flag">${t("Сними Unending Energy после установки. Она ограничивает АФК десятью часами.","Remove Unending Energy after placement. It caps AFK time at ten hours.")}</p>`:""}</div>`);
    });
    return `<p class="flag">${t("Комплекты используются по очереди. Меняй только указанные вещи и карты, возвращай заимствованное перед следующим этапом. Для золотой еды берём одну доступную стопку с оценкой вместимости. На сбор достаточно одной порции.","Use each loadout in sequence. Change listed gear and cards only, returning borrowed pieces before the next stage. Golden food uses one available stack up to estimated capacity. One portion suffices for collection.")}</p><div class="catalog">${blocks.join("")}</div>`;
  }
  function guide(r){
    const c=r.c,v=a.v;
    const tips=[
      [t("Дрон в W3","W3 drone"),t("Ставь через одного подготовленного героя. Его эффективность, опыт и базовый шанс фиксируются при установке. Доступные режимы зависят от его инструмента, слоты от инструмента владельца. После установки комплект можно снять.","Place with a prepared hero. Their efficiency, EXP and base chance are saved at placement. The setter unlocks modes, the owner provides slots. Gear can be changed afterwards.")],
      [t("Автосбор Rift 5","Rift 5 auto-collection"),t("Важен герой, которым игра обрабатывает сброс. После офлайна это обычно первый загруженный герой. Его еда, карты и Shiny Snitch меняют сияющих. Eagle Eye задаёт доли добычи и опыта. Если у активного героя таланта нет, берётся лучший доступный на аккаунте. Опыт получает владелец.","The hero processing reset matters, usually the first loaded after offline time. Their food, cards and Shiny Snitch affect shinies. Eagle Eye sets quantity and EXP shares, falling back to the best account talent if absent. EXP goes to the owner.")],
      [t("Инструменты","Tools"),t("Доведи владельцев до Royal (48 LV) для семи слотов. Дальше растёт сила. Зелёный пузырь Call Me Ash добавляет слот даже без экипировки.","Reach Royal (LV 48) for seven slots, then improve power. Green Call Me Ash adds a slot even when unequipped.")+" · LV "+v("CauldronInfo",1,11)],
      ["Lord of the Hunt · W3",t("Продолжай цепочку для открытия зверьков. Выполненные задания 2–11 повышают базовое количество установщика. Смотри столбец квестов.","Continue the chain for new species. Quests 2–11 improve the setter’s base count. Check the quest column.")+" · "+a.unlocked.length+"/11"],
      [t("Количество и опыт","Quantity & EXP"),t("Улучшай Trapper Drone в строительстве и Goosey Glug из Honker. Базовое количество входит в обе формулы. Эффективность повышает только обычный улов.","Upgrade Trapper Drone in Construction and Goosey Glug with Honker. Base quantity affects both formulas. Efficiency increases regular catch only.")+" · Drone LV "+a.drone+" · Goosey Glug "+v("CauldronInfo",4,40)+"/13"],
      [t("Сияющие","Shinies"),t("Зелёный Cuz I Catch Em All, талант Reflective Eyesight, штамп Shiny Chance, Fur Refresher и Orange Malt усиливают шанс. При избытке шанса проверь молитву Shiny Snitch. На сборщика можно надеть ","Green Cuz I Catch Em All, Reflective Eyesight, Shiny Chance stamp, Fur Refresher and Orange Malt boost chance. Try Shiny Snitch for excess chance. Collector food ")+name("FoodTrapping1")+" · "+v("CauldronInfo",1,12)+" LV · "+v("CauldronInfo",4,21)+"/13 · "+v("CauldronInfo",4,33)+"/13"],
      ["Eagle Eye · Poison Tincture",t("Прокачай талант Hunter и виалу из Poison Froge. Перед сбросом проверь активную раскладку талантов. Проценты дрона можно уточнить в настройках.","Level the Hunter talent and Poison Froge vial. Check the active preset before reset. Refine drone rates in settings.")+" · "+v("CauldronInfo",4,28)+"/13"],
      [t("Мини-игра","Minigame"),t("Рекорд","High score")+" "+v("OptLacc",99)+" · "+t("Опыт на 25 и 100, шанс на 75 и 150, базовая добыча на 125 и 200.","EXP at 25 and 100, chance at 75 and 150, base count at 125 and 200.")],
      ["Magnesium · LV "+a.atom,t("Каждая новая установка сбрасывает накопленные дни всего аккаунта. Сравни текущую добычу с планом до замены.","Each new placement resets accumulated days across the account. Compare current yields before changing traps.")+" · +"+f(a.atom*a.days)+"%"]
    ];
    return section(t("Кого подготовить","Who to prepare"),table([t("Герой","Hero"),"LV",t("Инструмент","Tool"),t("Слоты","Slots"),t("Квесты","Quests"),t("Эфф.","Eff."),t("База","Base"),"EXP ×","Shiny ×",t("При сборе ×","On open ×"),t("Пачка","Bundle"),"Qty %","EXP %"],a.heroes.map(h=>[
      esc(h.name),h.lv,item(h.tool),h.slots,h.quests+"/10",f(h.eff),h.qty,f(h.xp),f(h.shiny),f(h.open),h.pack,f(h.rate),f(h.expRate)])))+
      '<div class="catalog">'+tips.map(([k,text])=>section(k,text)).join("")+"</div>"+
      section(t("Инструменты","Tools"),table([t("Инструмент","Tool"),"LV",t("Слоты без пузыря","Slots before bubble"),t("Сила","Power")],
        Object.entries(D.tools).sort((a,b)=>a[1][1]-b[1][1]).map(([k,[slots,lv,power]])=>[item(k),lv,slots,power])));
  }
  function render(){
    document.documentElement.lang=ru?"ru":"en";
    document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===document.documentElement.lang));
    $("#load").textContent=t("Загрузить","Load");$("#go").textContent=t("Прочитать JSON","Read JSON");$("#nick").placeholder=t("Имя героя","Nickname");
    const views={plan:t("План","Plan"),kits:t("Комплекты","Loadouts"),talents:t("Таланты","Talents"),fuel:t("Очистка","Refinery"),current:t("Установлено","Current"),compare:t("32 режима","32 modes"),catalog:t("Зверьки","Critters"),guide:t("Улучшения","Upgrades")};
    const title=`<div class="heading row"><h1><img class="px" width="36" src="../img/trapping.png" alt="">${t("Ловушки","Trapping")}</h1>`;
    if(!a){$("#view").innerHTML=title+"</div>"+section(t("Ежедневный автосбор","Daily collection"),t("Загрузи сохранение, чтобы подобрать ловушки для всех персонажей.","Load a save to plan traps across characters."));return}
    const r=T.plan(a,o);viewPlan=r;
    const tabs=Object.entries(views).map(([k,v])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${v}</button>`).join("");
    const messages=[];
    if(!a.auto)messages.push(t("Rift 5 не подтверждён. Прогноз предполагает сбор раз в 24 часа.","Rift 5 unconfirmed. Assumes one collection per 24 hours."));
    if(!a.drone)messages.push(t("Дрон не открыт. Каждый герой ставит за себя. Проверь доступ к карте.","No drone. Each hero places their own traps. Check map access."));
    if(a.heroes.every(h=>!h.slots))messages.push(t("Экипируй ловушки в инструментах персонажей.","Equip traps in your characters’ tool slots."));
    if(!a.unlocked.length)messages.push(t("Проверь задания Lord of the Hunt в W3.","Check Lord of the Hunt quests in W3."));
    if(a.days*a.atom)messages.push(t("Новая установка сбросит Magnesium всего аккаунта","New placement resets account-wide Magnesium")+" · "+a.days+t(" дн."," d")+" (+"+f(a.days*a.atom)+"%).");
    const opened=new Set([...document.querySelectorAll("details[open]")].map(x=>x.dataset.open));
    const cfg=`<details class="box" data-open="cfg"><summary>${t("Автосбор","Auto-collection")} · ${esc(r.c.name)} · ${f(r.c.rate)}% Qty · ${f(r.c.expRate)}% EXP · ×${r.c.pack} Shiny</summary>
      <p>${t("Выбери героя, активного в момент сброса. Для уточнения введи проценты из окна дрона. В текущем сборе учитываем Magnesium, в новом плане считаем его с нуля.","Choose the hero active at reset. Enter the drone percentages for calibration. Current rates include Magnesium. New placements start at zero stacks.")}</p>
      <div class="fields">${num("rate",t("Добыча без Magnesium, %","Qty before Magnesium, %"),r.c.rate)}${num("expRate",t("Опыт, %","EXP, %"),r.c.expRate)}</div></details>`;
    const layout=tab==="plan"||tab==="current"?board(r,tab==="current"):tab==="talents"?talentPanel(r):"";
    const body={plan:assignments,kits,fuel:refinery,compare:comparison,catalog,guide}[tab]?.(r)||"";
    $("#view").innerHTML=title+'<div class="tabs row">'+tabs+'</div></div>'+controls(r)+
      (messages.length?'<div class="flag">'+messages.join(" ")+"</div>":"")+layout+summary(r)+fuel(r)+(tab==="plan"?xpStatus(r):"")+cfg+body+
      '<p class="hint">'+t("Прогноз по выбранным комплектам. Количество слотов берём по инструментам владельцев в сохранении. Временные усиления, голосование, часть поздних бонусов и лимит места на складе могут изменить результат. Автосбор ограничен 2 млрд обычных зверьков за слот. Инструмент не изменяет игру.","Estimates use selected builds and slot counts from saved owner tools. Temporary buffs, voting, late bonuses and storage space may affect results. Auto-collection caps regular catches at 2B per slot. This tool does not modify the game.")+"</p>";
    faces();
    document.querySelectorAll("details").forEach(d=>d.open=opened.has(d.dataset.open));
  }
  function load(value,nick){
    request?.abort();
    try{
      const data=ToolboxProfile.parse(value),key=ToolboxProfile.key(data,nick);
      const next=T.load(data,ru?"ru":"en");
      if(!a||key!==profile||!key&&value!==raw){
        o={goal:"mix",kits:true,talents:"free",buffer:15,...(key?ToolboxProfile.decode(get("tr-settings:"+key)):null)};
        profile=key;
      }
      raw=value;a=next;
      if(!a.unlocked.includes(o.key))o.key="";
      $("#status").textContent="";render();return true;
    }catch(e){console.warn(e);a=null;raw=null;render();$("#status").textContent=t("Не удалось прочитать профиль.","Could not read profile.");return false}
  }
  async function nick(name){
    request?.abort();const req=request=new AbortController();
    $("#status").textContent=t("Загрузка…","Loading…");
    try{const data=await ToolboxProfile.fetchProfile(name,req.signal);if(!req.signal.aborted)load(data,name)}
    catch{if(!req.signal.aborted)$("#status").textContent=t("Профиль недоступен","Profile unavailable")}
  }
  function update(){if(profile)put("tr-settings:"+profile,JSON.stringify(o));render()}
  $("#view").onchange=e=>{
    if(e.target.dataset.free){
      const id=e.target.dataset.free;
      o.free??={};
      if(e.target.value==="")delete o.free[id];else o.free[id]=Math.max(0,Math.floor(+e.target.value));
      a.talentCache.clear();a.kitCache.clear();update();return;
    }
    const k=e.target.dataset.k;if(!k)return;
    o[k]=k==="kits"?e.target.value==="on":e.target.type==="number"?(e.target.value===""?undefined:Math.max(0,+e.target.value)):e.target.value;
    if(k==="owner"){
      if(o.owner!=="")o.xpOwner=o.owner;
      else delete o.xpOwner;
    }
    if(k==="collector"||(!o.collector&&["setter","owner","goal","key"].includes(k))){delete o.rate;delete o.expRate}
    if(["rate","expRate"].includes(k)&&o[k]&&!o.collector)o.collector=String(T.plan(a,o).c.index);
    if(k==="key"){o.inspect=o.key;delete o.order}
    if(k==="goal")delete o.order;
    update();
  };
  $("#view").onclick=e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.slot){
      activeSlot=b.dataset.slot;
      document.querySelectorAll("[data-slot]").forEach(el=>el.setAttribute("aria-pressed",el===b));
      const current=tab==="current";
      const x=(current?viewPlan.current:viewPlan.rows).find(x=>x.owner.index+"-"+x.slot===activeSlot);
      $("#slotDetail").innerHTML=slotInfo(x,current);
      return;
    }
    if(b.dataset.tab)tab=b.dataset.tab;
    if(b.dataset.target){
      o.goal=b.dataset.target.endsWith("A")?"S":"Q";o.inspect=o.key=b.dataset.target.replace(/A$/,"");
      if(!o.collector){delete o.rate;delete o.expRate}
      delete o.order;tab="plan";window.scrollTo(0,0);
    }
    update();
  };
  document.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{
    ru=b.dataset.lang==="ru";put("tr-lang",b.dataset.lang);
    if(a)a=T.load(raw,b.dataset.lang);render();
  });
  $("#go").onclick=()=>{if(load($("#save").value))$("#save").value=""};
  $("#file").onchange=async e=>{const file=e.target.files[0];if(file)load(await file.text());e.target.value=""};
  $("#nickForm").onsubmit=e=>{e.preventDefault();nick($("#nick").value.trim())};
  window.refreshToolbox=value=>load(value);
  function hash(){const id=location.hash.slice(1);if(/^[a-zA-Z0-9_-]{2,30}$/.test(id))nick(id)}
  render();hash();addEventListener("hashchange",hash);
})();
