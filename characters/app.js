(() => {
  "use strict";
  const $=s=>document.querySelector(s);
  const esc=s=>String(s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const t=(ru,en)=>lang==="ru"?ru:en;
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}};
  const set=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
  const text={
    title:["Персонажи","Characters"],gear:["Снаряжение и камни","Gear & stones"],cards:["Карты","Cards"],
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
  let tab=get("ch-tab")==="cards"?"cards":"gear", save, players=[], overrides={}, selected=new Set();
  let profile, status="welcome", request=null;
  const activities=CardsOptimizer.activities;
  const isGoal=id=>activities.some(a=>a.id===id);
  const goal=p=>overrides[p.index]||CardsOptimizer.detectActivity(save,p.index);
  function options(value){
    return activities.map(a=>`<option value="${a.id}" ${value===a.id?"selected":""}>${esc(a[lang])}</option>`).join("");
  }
  function persist(){
    if(profile) set("tb-activities:"+profile,JSON.stringify(overrides));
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
        </select></div>`;
    }).join("");
    portraits();
  }
  function plan(){
    const active=!!save && !!selected.size;
    $("#counter").textContent=t("Выбрано","Selected")+" · "+selected.size+" / "+players.length;
    $("#groupGoal").disabled=!active;
    $("#empty").hidden=!save || active;
    for(const id of ["gear","cards"]){
      $("[data-tab="+id+"]").setAttribute("aria-pressed",tab===id);
      $("#"+id).hidden=!active || id!==tab;
    }
    if(!active)return;
    const context={save,players,lang,selected:[...selected],activities:Object.fromEntries(players.map(p=>[p.index,goal(p)])),
      activityNames:Object.fromEntries(activities.map(a=>[a.id,a[lang]]))};
    const engine=tab==="gear"?GearOptimizer:CardsOptimizer;
    engine.render($("#"+tab),context);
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
    save=null;players=[];profile=null;selected.clear();overrides={};
    for (const id of ["gear","cards"]){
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
          const stored=ToolboxProfile.decode(get("tb-activities:"+profile));
          for(const p of next)activity(p.index,stored?.[p.index]);
        }
      } else {
        const all=selected.size===players.length;
        selected=new Set(next.map(p=>p.index).filter(i=>all || selected.has(i)));
      }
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
    if(id!=="gear" && id!=="cards")return;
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
  $("#roster").onchange=event=>{
    const input=event.target, i=Number(input.dataset.index);
    if(input.tagName==="SELECT"){activity(i,input.value);persist()}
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
