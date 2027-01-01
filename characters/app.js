(() => {
  "use strict";
  const $=s=>document.querySelector(s);
  const esc=s=>String(s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const t=(ru,en)=>lang==="ru"?ru:en;
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}};
  const set=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
  const text={
    fishing:["Рыбалка","Fishing"],title:["Персонажи","Characters"],gear:["Снаряжение и камни","Gear & stones"],cards:["Карты","Cards"],
    all:["Выбрать всех","Select all"],none:["Снять выбор","Deselect all"],group:["Для выбранных","For selected"],
    autoInfo:["Авто берёт занятие из последней АФК-цели. Для неизвестной цели выбран активный бой. Можно изменить занятие у каждого героя.","Auto uses the last AFK target. Unknown targets default to active combat. You can override each activity."],
    empty:["Выберите хотя бы одного персонажа.","Select at least one character."],
    load:["Загрузить по нику","Load profile"],read:["Разобрать JSON","Read JSON"],file:["Открыть файл…","Open file…"],
    welcome:["Войдите в miniToolBox или загрузите сохранение для расчёта.","Sign in to miniToolBox or load a save to start planning."],
    bad:["Не удалось прочитать персонажей. Проверьте JSON и поля Lv0_0, Lv0_1…","No character data found. Check the JSON and Lv0_0, Lv0_1… fields."],
    fail:["Профиль не загрузился. Проверьте ник и публикацию на IdleOn Efficiency.","Could not load the profile. Check the username and publish it on IdleOn Efficiency."],
    loading:["Загрузка профиля…","Loading profile…"]
  };
  const names="0 Beginner Journeyman Maestro Voidwalker Infinilyte - Warrior Barbarian Squire Blood_Berserker - Divine_Knight - Death_Bringer - Royal_Guardian - - Archer Bowman Hunter Siege_Breaker - - Beast_Master - - - Wind_Walker - Mage Wizard Shaman Elemental_Sorcerer Spiritual_Monk Bubonic_Conjuror - - - Arcane_Cultist".split(" ");
  let lang=get("ch-lang") || (/^ru/i.test(navigator.language)?"ru":"en");
  let tab=["cards","fishing"].includes(get("ch-tab"))?get("ch-tab"):"gear", save, players=[], overrides={}, selected=new Set();
  let profile, status="welcome", request=null;
  const activities=CardsOptimizer.activities;
  const isGoal=id=>activities.some(a=>a.id===id);
  const goal=p=>overrides[p.index]||CardsOptimizer.detectActivity(save,p.index);
  const observed=new Map();
  let training={};
  const profession=p=>goal(p)==="divinity"||Object.hasOwn(SkillXP.ids,goal(p));
  function focus(p){
    const skill=goal(p),pref=training[p.index+":"+skill];
    return {skill,xp:pref?.xp??(skill==="divinity"),target:SkillXP.selected(save,p.index,skill,pref?.target)};
  }
  function toggle(p){
    const xp=p?focus(p).xp:null;
    return [p&&goal(p)==="divinity"?t("Очки","Points"):t("Эффективность","Efficiency"),t("Опыт","EXP")].map((label,j)=>
      `<button type="button" data-focus="${j}" ${p?'data-index="'+p.index+'" aria-pressed="'+(xp===!!j)+'"':""}>${label}</button>`).join("");
  }
  function trainingControls(p){
    if(goal(p)==="divinity"){
      const xp=focus(p).xp,style=SkillXP.meditation(save,p.index,xp);
      return `<div class="focus">${toggle(p)}</div><small>${t("Стиль","Style")} · ${style.name} · ${style.rate} ${xp?t("баз. опыта/ч","base EXP/h"):t("баз. очков/ч","base points/h")}</small>`;
    }
    if(!profession(p))return "";
    const {skill,xp,target}=focus(p),list=SkillXP.targets(skill,lang==="ru");
    return `<div class="focus">${toggle(p)}</div>`+(xp&&list.length?
      `<select data-resource data-index="${p.index}" aria-label="${esc(p.name)} · ${t("Ресурс","Resource")}">${list.map(([key,label])=>
        `<option value="${key}" ${key===target?"selected":""}>${esc(label)}</option>`).join("")}</select>`:"");
  }
  function setFocus(p,xp,target){
    if(!profession(p))return;
    const key=p.index+":"+goal(p);
    training[key]={xp,target:target??training[key]?.target};
  }
  function forecasts(context){
    const ru=lang==="ru", box=$("#impact");
    const fmt=v=>Impact.format(v,ru);
    const note=(v)=>'<strong class="'+(v>0?'ok':v<0?'bad':'muted')+'">'+Impact.percent(v,ru)+'</strong>';
    const title=t("Прогноз по занятию","Activity forecast");
    const headers=t(["Персонаж","Показатель","Сейчас","Вещи¹","Карты²","Вместе","Прирост"],
      ["Character","Metric","Now","Gear¹","Cards²","Combined","Change"]);
    const rows=[],edit=[],formulas=[];
    let world;
    const multi=x=>"×"+fmt(x);
    for(const p of players){
      if(!selected.has(p.index))continue;
      const id=goal(p), m=context.engine.forPlayer(p,id);
      const activity=esc(context.activityNames[id]), name=esc(p.name);
      const first='<th scope="row">'+name+'<small>'+activity+'</small></th>';
      if(id==="divinity"&&!context.training[p.index].xp){
        const style=SkillXP.meditation(save,p.index,false);
        rows.push('<tr>'+first+'<td>'+t("Очки/ч до бонусов","Base points/h")+'</td><td>'+style.before+'</td><td colspan="4">'+style.name+' → '+style.rate+' · '+t("Вещи и карты не влияют","Unaffected by gear and cards")+'</td></tr>');
        continue;
      }
      if(!m){
        rows.push('<tr>'+first+'<td colspan="6">'+(id==="dungeon"?t("Доступен подбор карт подземелья","Dungeon deck only"):context.training?.[p.index]?.xp?t("Нет добычи или данных. Выберите более доступный ресурс.","No yield or missing data. Select an easier resource."):t("Недостаточно данных","Insufficient data"))+'</td></tr>');
        continue;
      }
      const gear=context.gearRows.filter(r=>r.player.index===p.index);
      const deck=context.cardPlan?.plans.find(q=>q.player.index===p.index);
      const current=m.compare(), withGear=m.compare(gear);
      const withCards=deck?.impact;
      const both=withCards?m.compare(gear,deck.plannedCards,deck.plannedSet):withGear;
      const detail=v=>v.toLocaleString(ru?"ru":"en",{maximumFractionDigits:4});
      const cell=r=>r?'<td title="'+detail(r.after)+'">'+note(r.percent)+'</td>':'<td>—</td>';
      const label=Impact.label(m,ru);
      rows.push('<tr data-hero="'+p.index+'">'+first+'<td>'+label+(m.observed?' *':'')+'</td>'+
        '<td title="'+detail(m.before)+'">'+fmt(current.before)+'</td>'+cell(gear.length?withGear:null)+cell(withCards)+
        '<td title="'+detail(both.after)+'"><b>'+fmt(both.after)+'</b></td><td>'+note(both.percent)+
        '<small title="'+detail(both.delta)+'">'+(both.delta>0?'+':'')+fmt(both.delta)+'</small></td></tr>');
      if(m.training){
        const r=m.explain(m.base);
        const parts=[[t("Опыт профессии","Skill EXP"),multi(r.xp)]];
        if(r.away)parts.push([t("Доля АФК","AFK rate"),multi(r.away)],
          [t("Действий/ч","Actions/h"),fmt(r.actions)],[t("Базовый опыт","Base EXP"),fmt(r.unit)],
          [t("Удвоение при сборе","Claim roll"),multi(r.claim)]);
        const source=SkillXP.targets(id,ru).find(([key])=>key===m.target)?.[1];
        formulas.push('<li><b>'+name+' · '+activity+(source?' · '+esc(source):'')+'</b><div>'+
          parts.map(([label,value])=>'<span>'+label+' <strong>'+value+'</strong></span>').join("")+'</div></li>');
      }
      if(m.training||m.kind==="divinity"){
        edit.push('<label>'+name+' · '+activity+' · '+label+
          '<input type="text" autocomplete="off" data-anchor="'+m.anchor+'" data-min="0" value="'+
          (m.observed||'')+'" placeholder="≈ '+fmt(m.raw)+'"></label>');
      }
      if(m.kind==="damage"||m.kind==="skill"){
        world=m.base.model.world;
        const r=m.explain(m.base);
        const parts=m.kind==="damage"?[
          [t("Базовый урон","Base damage"),fmt(r.baseDamage)],
          [t("Бонус урона","Damage bonus"),multi(r.percent)],
          [t("Общий урон","Total damage"),multi(r.total)],
          [t("Итоговые множители","Final multipliers"),multi(r.finalMultiplier)]
        ]:[[t("Общая эффективность","All efficiency"),multi(r.all)]];
        parts.push([t("Очки Тома ≈","Tome points ≈"),fmt(world.tome.points)],
          [t("Бонус Тома","Tome bonus"),Impact.percent(m.kind==="damage"?world.tome.damage:world.tome.skill,ru)]);
        if(r.power)parts.push([t("Сила инструмента","Tool power"),fmt(r.power)]);
        if(r.mining)parts.push([t("Карты руды","Ore cards"),multi(r.mining.ores)],
          [t("Подарки и игрушки","Gifts and plushies"),multi(r.mining.gifts)],
          ["Ore Munch",multi(r.mining.munch)],[t("Магазин события","Event shop"),multi(r.mining.event)]);
        formulas.push('<li><b>'+name+' · '+activity+' ≈ '+fmt(m.raw)+'</b><div>'+
          parts.map(([label,value])=>'<span>'+label+' <strong>'+value+'</strong></span>').join("")+'</div></li>');
        edit.push('<label>'+name+' · '+(m.kind==="skill"?activity:label)+
          '<input type="text" autocomplete="off" data-anchor="'+m.anchor+'" data-min="'+m.offset+'" value="'+
          (m.observed||'')+'" placeholder="≈ '+fmt(m.raw)+'"></label>');
      }
    }
    const opened=box.querySelector("#manual")?.open;
    const expanded=box.querySelector("#math")?.open;
    const account=world?[
      t("Героев в цепи лаборатории ≈ ","Linked lab characters ≈ ")+world.lab.linked.length,
      t("Активных узлов ≈ ","Active nodes ≈ ")+world.lab.nodes.filter(Boolean).length,
      t("Самоцветов ≈ ","Jewels ≈ ")+world.lab.gems.filter(Boolean).length
    ].join(" · "):"";
    const folded=box.querySelector(".forecast-body")?.hidden || false;
    box.innerHTML='<div class="row"><strong>'+title+'</strong><small class="muted">'+
      t("≈ Авторасчёт по сохранению","≈ Calculated from save")+'</small><button type="button" aria-controls="forecastBody"></button></div>'+
      '<div class="forecast-body" id="forecastBody">'+
      '<div class="gear-table"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+
      rows.join("")+'</tbody></table></div><small class="muted">'+
      t("¹ Снаряжение со средним результатом камней. ² Карты с набором. Итог пересчитывается для обеих замен сразу. Для боя показан максимум обычного удара без крита. Оценка может отличаться из-за временных эффектов и неполных данных о бонусах аккаунта.",
        "¹ Gear with expected stone results. ² Cards and set. The combined result is recalculated from both changes. Combat uses maximum normal non-critical hit. Temporary effects and incomplete account bonuses can affect these estimates.")+'</small>'+
      (context.selected.some(i=>context.training?.[i]?.xp)?'<p class="muted">'+t("Опыт/ч рассчитан для выбранной точки и надетого инструмента при непрерывной АФК-добыче. Проверьте ресурс в карточке героя. Если он неизвестен, выбрана первая точка. Учитывается среднее удвоение при сборе. Для ловушек и поклонения сравнивается множитель опыта за действие.","EXP/h assumes uninterrupted AFK gathering at the selected spot with the equipped tool and includes expected double claims. Check the resource. Unknown targets default to the first spot. Trapping and worship compare EXP multipliers per action.")+'</p>':"")+
      (formulas.length?'<details id="math" '+(expanded?'open':'')+'><summary>'+t("Из чего складывается прогноз","Forecast breakdown")+'</summary>'+
        '<p>'+account+'</p><small class="muted">'+t("Текущая экипировка без ручной поправки. Бонусы Тома уже учтены в группах. Для навыков показаны отдельные составляющие формулы.",
        "Current gear without manual adjustment. Tome bonuses are included in the groups. Skill rows show selected terms.")+
        '</small><ul>'+formulas.join("")+'</ul></details>':'')+
      (edit.length?'<details id="manual" '+(opened?'open':'')+'><summary>'+t("Сверить с игрой вручную (необязательно)","Compare with the game (optional)")+'</summary>'+
      '<small class="muted">'+t("Введите текущее значение указанного показателя с теми же вещами и картами. Для опыта в час используйте среднее с учётом удвоений. Подойдут 1,25e9, 1.25B или 1250000000. Звёздочка означает ручную базу. Скрытые множители считаются постоянными. Новое сохранение сбросит эти поля.",
      "Enter each displayed metric with the saved gear and cards. For hourly EXP, use the average including double claims. Examples include 1.25e9, 1.25B or 1250000000. An asterisk marks a manual baseline. Hidden multipliers are treated as constant. A new save clears these fields.")+
      '</small><form id="calibrate"><div>'+edit.join("")+'</div><div class="row"><button class="primary">'+t("Применить","Apply")+
      '</button><button type="reset">'+t("Сбросить","Reset")+'</button></div></form></details>':'')+'</div>';
    const fold=box.querySelector("[aria-controls]"),body=$("#forecastBody");
    function collapse(value){
      body.hidden=value;
      fold.setAttribute("aria-expanded",String(!value));
      fold.textContent=value?t("Показать","Show"):t("Свернуть","Collapse");
    }
    fold.onclick=()=>collapse(!body.hidden);
    collapse(folded);
    box.querySelectorAll("tbody td").forEach(td=>{td.dataset.label=headers[td.cellIndex]});
    const form=$("#calibrate");
    if(form){
      form.oninput=e=>e.target.setCustomValidity("");
      form.onsubmit=e=>{
        e.preventDefault();
        const updates=new Map();
        for(const input of form.querySelectorAll("input")){
          const value=input.value.trim(), v=Impact.parseAmount(value);
          if(value && !(v>Number(input.dataset.min))){
            input.setCustomValidity(t("Нужно число больше ","Enter a number above ")+input.dataset.min);
            input.reportValidity();return;
          }
          updates.set(input.dataset.anchor,v);
        }
        updates.forEach((v,k)=>v?observed.set(k,v):observed.delete(k));
        plan();
      };
      form.onreset=e=>{e.preventDefault();observed.clear();plan()};
    }
  }
  function options(value){
    return activities.map(a=>`<option value="${a.id}" ${value===a.id?"selected":""}>${esc(a[lang])}</option>`).join("");
  }
  function persist(){
    if(profile){
      set("tb-activities:"+profile,JSON.stringify(overrides));
      set("ch-training:"+profile,JSON.stringify(training));
    }
  }
  function activity(i,value){
    if(isGoal(value)) overrides[i]=value; else delete overrides[i];
  }
  function portraits(){
    Portraits.ready.then(()=>{
      for(const player of players){
        const el=$("#face"+player.index);
        if(!el || el.hasChildNodes()) continue;
        const url=Portraits.render(player);
        if(url){const img=new Image();img.alt="";img.src=url;el.append(img)}
      }
    });
  }
  function roster(){
    $("#roster").innerHTML=players.map(p=>{
      const i=p.index, auto=CardsOptimizer.detectActivity(save,i);
      const automatic=activities.find(a=>a.id===auto)?.[lang];
      return `<div class="member">
        <label><span id="face${i}" class="face"></span>
          <span class="who"><b>${esc(p.name)}</b><small>${p.level} · ${(names[p.classId]||"?").replaceAll("_"," ")}</small></span>
          <input type="checkbox" data-index="${i}" ${selected.has(i)?"checked":""}></label>
        <select id="goal${i}" aria-label="${esc(p.name)} · ${t("Занятие","Activity")}" data-index="${i}">
          <option value="auto">${t("Авто","Auto")} · ${esc(automatic)}</option>${options(overrides[i])}
        </select>${trainingControls(p)}</div>`;
    }).join("");
    portraits();
  }
  function plan(){
    const active=!!save && (!!selected.size || tab==="fishing");
    $("#team").hidden=!save || tab==="fishing";
    $("#counter").textContent=t("Выбрано","Selected")+" · "+selected.size+" / "+players.length;
    $("#groupGoal").disabled=!active;
    $("#groupFocus").innerHTML=players.some(p=>selected.has(p.index)&&profession(p))?toggle(null):"";
    $("#empty").hidden=!save || active;
    for(const id of ["gear","cards","fishing"]){
      $("[data-tab="+id+"]").setAttribute("aria-pressed",tab===id);
      $("#"+id).hidden=!active || id!==tab;
    }
    $("#impact").hidden=!active || tab==="fishing";
    if(!active)return;
    const context={save,players,lang,observed,selected:[...selected],activities:Object.fromEntries(players.map(p=>[p.index,goal(p)])),
      activityNames:Object.fromEntries(activities.map(a=>[a.id,a[lang]]))};
    if(tab!=="fishing")context.training=Object.fromEntries(players.filter(profession).map(p=>[p.index,focus(p)]));
    context.cardState=CardsOptimizer.read(save,players);
    context.engine=Impact.create(context);
    if(tab==="fishing")return Fishing.render($("#fishing"),context);
    context.selected=context.selected.filter(i=>{
      const pref=context.training[i];
      if(!pref)return true;
      if(pref.skill==="divinity")return pref.xp;
      return !pref.xp||context.engine.forPlayer(players.find(p=>p.index===i),pref.skill);
    });
    if(!context.selected.length){
      context.gearRows=[];context.cardPlan=null;
      forecasts(context);
      $("#"+tab).innerHTML='<div class="box">'+t("Нет применимых замен. Проверьте цель в прогнозе выше.","No applicable swaps. Check the forecast above.")+'</div>';
      return;
    }
    context.onGear=result=>{
      context.gearRows=result.rows;
      context.cardPlan=CardsOptimizer.calculate(context);
      forecasts(context);
    };
    if(tab==="gear")GearOptimizer.render($("#gear"),context);
    else{
      context.onGear(GearOptimizer.optimize(context,GearOptimizer.settings($("#gear"))));
      CardsOptimizer.render($("#cards"),context);
    }
  }
  function render(){
    document.documentElement.lang=lang;
    document.title=t(...text.title)+" · IdleOn miniToolBox";
    document.querySelectorAll("[data-i]").forEach(el=>el.textContent=t(...text[el.dataset.i]));
    document.querySelectorAll("[data-lang]").forEach(el=>el.setAttribute("aria-pressed",el.dataset.lang===lang));
    $("#nick").placeholder=t("Ник IdleOn","IdleOn username");
    $("#save").placeholder=t("Вставьте JSON сохранения","Paste your save JSON");
    $("#groupGoal").innerHTML=`<option value="" disabled selected>${t("Изменить занятие…","Change activity…")}</option><option value="auto">${t("Авто","Auto")}</option>`+options();
    $("#msg").hidden=!status;
    $("#msg").textContent=status?t(...text[status]):"";
    $("#team").hidden=!save;
    roster();
    plan();
  }
  function clear(){
    save=null;players=[];profile=null;selected.clear();overrides={};training={};
    observed.clear();
    $("#impact").replaceChildren();
    for (const id of ["gear","cards","fishing"]){
      const section=$("#"+id);
      section.replaceWith(section.cloneNode(false));
    }
  }
  function load(value,nick){
    request?.abort();
    try{
      const data=ToolboxProfile.parse(value);
      const next=ToolboxProfile.players(data,lang);
      if(!next.length)throw Error("empty");
      const key=ToolboxProfile.key(data,nick);
      if(!save || profile!==key){
        clear();profile=key;
        selected=new Set(next.map(p=>p.index));
        if(profile){
          const savedTraining=ToolboxProfile.decode(get("ch-training:"+profile));
          if(savedTraining&&typeof savedTraining==="object"&&!Array.isArray(savedTraining))training=savedTraining;
          const stored=ToolboxProfile.decode(get("tb-activities:"+profile));
          for(const p of next)activity(p.index,stored?.[p.index]);
        }
      } else {
        const all=selected.size===players.length;
        selected=new Set(next.map(p=>p.index).filter(i=>all || selected.has(i)));
      }
      observed.clear();
      save=data;players=next;status="";
    }catch{clear();status="bad"}
    render();
    return !!save;
  }
  async function loadNick(name){
    request?.abort();
    const current=request=new AbortController();
    clear();status="loading";render();
    try{
      const data=await ToolboxProfile.fetchProfile(name,current.signal);
      if(!current.signal.aborted) load(data,name);
    }catch{
      if(!current.signal.aborted){status="fail";render()}
    }
  }
  window.refreshToolbox=raw=>load(raw);
  window.showCharacterTab=id=>{
    if(id!=="gear" && id!=="cards" && id!=="fishing")return;
    tab=id;set("ch-tab",tab);plan();
  };
  document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>window.showCharacterTab(b.dataset.tab));
  document.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{
    lang=b.dataset.lang;set("ch-lang",lang);
    if(save)players=ToolboxProfile.players(save,lang);
    render();
  });
  $("#all").onclick=()=>{selected=new Set(players.map(p=>p.index));roster();plan()};
  $("#none").onclick=()=>{selected.clear();roster();plan()};
  $("#groupFocus").onclick=$("#roster").onclick=event=>{
    const button=event.target.closest("[data-focus]");
    if(!button)return;
    for(const p of players){
      if(button.dataset.index==null?selected.has(p.index):+button.dataset.index===p.index)
        setFocus(p,button.dataset.focus==="1");
    }
    persist();roster();plan();
  };
  $("#roster").onchange=event=>{
    const input=event.target, i=Number(input.dataset.index);
    if(input.tagName==="SELECT"){
      if(input.hasAttribute("data-resource"))setFocus(players.find(p=>p.index===i),true,input.value);
      else activity(i,input.value);
      persist();roster();
    }
    else if(input.checked)selected.add(i);else selected.delete(i);
    plan();
  };
  $("#groupGoal").onchange=event=>{
    for(const i of selected)activity(i,event.target.value);
    event.target.value="";persist();roster();plan();
  };
  $("#go").onclick=()=>{if(load($("#save").value))$("#save").value=""};
  $("#file").onchange=async e=>{
    const file=e.target.files[0];e.target.value="";
    if(file)load(await file.text());
  };
  $("#nickForm").onsubmit=e=>{e.preventDefault();loadNick($("#nick").value.trim())};
  function hash(){const name=location.hash.slice(1);if(/^[a-zA-Z0-9_-]{2,30}$/.test(name))loadNick(name)}
  render();hash();addEventListener("hashchange",hash);
})();
