const $=q=>document.querySelector(q);
const store={get:k=>{try{return localStorage.getItem("mc-"+k)}catch{}},set:(k,v)=>{try{if(v===null)localStorage.removeItem("mc-"+k);else localStorage.setItem("mc-"+k,v)}catch{}}};
let lang=store.get("lang")||(navigator.language.startsWith("ru")?"ru":"en");
let s=null,o={},tab=0,error=false,loading=false,request=0;
const tr=(a,b)=>lang==="ru"?a:b;
const fmt=n=>Number(n).toLocaleString(lang,{maximumFractionDigits:2,notation:Math.abs(n)>=1e6?"compact":"standard"});

function button(text,key,value,active=false){
  return `<button data-${key}="${value}" aria-pressed="${active}">${text}</button>`;
}
function select(key,label,values){
  return `<label>${label}<select id="${key}">${values.map(([id,text])=>`<option value="${id}" ${o[key]===id?"selected":""}>${text}</option>`).join("")}</select></label>`;
}
const field=(key,label,min,max)=>`<label>${label}<input type="number" step="any" id="${key}" min="${min}" max="${max}" value="${o[key]}"></label>`;
const tile=(name,val)=>`<div class="box"><small>${name}</small><strong>${val}</strong></div>`;
const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const names=["Arcane Cultist","Wind Walker","Death Bringer","Royal Guardian"];
const trees=["Tesseract","Compass","Grimoire"];
const starts=[585,420,195,225];
const loc=x=>esc(tr(x[1]||x[0],x[0]));
const icon=(id,small=false)=>`<span class="icon ${small?"mini":""}"><span class="sheet" style="background-position:-${id%18*72}px -${Math.floor(id/18)*72}px"></span></span>`;
const listTable=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
function defaults(){
  tab=Math.max(0,s.trees.findIndex(t=>t.owners.length&&t.known));
  return {royalMode:0,world:-1,resource:-1,owner:0,preset:0,mode:0,steps:40,reserve:10,view:0,extra:0,stacks:10,points:50,titan:0};
}
function label(t){
  return `<b>${loc(t.name)}</b>${lang==="ru"&&t.name[1]?`<small>${esc(t.name[0])}</small>`:""}`;
}
const change=(a,b)=>fmt(a)+(fmt(a)===fmt(b)?"":" → "+fmt(b));
const statKeys=()=>({damage:tr("Урон","Damage"),acc:tr("Меткость","Accuracy"),yield:tr("Добыча","Loot")});
function description(t,x){
  const value=fmt(x.after);
  let text=loc(x.r.desc).replaceAll("{",value).replaceAll("}",fmt(1+x.after/100));
  if(t.k===0&&x.i===7)text=text.replace("$",fmt(x.end?.chance??x.after));
  if(t.k===0&&x.i===13)text=text.replace("$",fmt(x.end?.charge??200-x.after));
  if(t.k===2&&[13,21,31].includes(x.i))text=text.replace("$",fmt(t.ko[[13,21,31].indexOf(x.i)]));
  return text.replaceAll("$",tr("см. в игре","see game"));
}
function entry(t,x,j,missing=false){
  const cur=t.currencies[x.r.currency];
  const type=tr(["Добыча и темп","Меткость","Бой","Особое улучшение","Ветка компаса"],["Farming","Accuracy","Combat","Special upgrade","Compass path"])[x.type]||tr("Развитие аккаунта","Account");
  const effect=x.unlock!=null?tr("Откроет ","Unlocks ")+loc(t.rows[x.unlock].name):description(t,x);
  const changes=missing?"":Object.entries(statKeys()).map(([k,name])=>{
    const v=(x.end[k]/x.start[k]-1)*100;
    return Math.abs(v)<.005?"":`<span class="${v<0?"bad":"ok"}">${name} ${v>0?"+":""}${fmt(v)}%</span>`;
  }).filter(Boolean).join(" · ");
  return `<article class="entry"><span class="rank">${j+1}</span>${icon(x.r.icon)}
    <div>${label(x.r)}<small>Lv ${x.from} → ${x.to} · ${type}</small></div>
    <div class="item">${icon(cur.icon,true)}<div><span class="cost" title="${x.price}">${fmt(x.price)}</span> ${cur.name}
    <small>${missing?tr("Не хватает ","Short ")+fmt(x.price-x.money):tr("Остаток ","Left ")+fmt(x.left)}</small>${x.cheap?"<small>Daily Shopping Spree</small>":""}</div></div>
    <div>${effect}<small>${changes}</small></div></article>`;
}
function queue(t,b){
  const p=Master.plan(t,D,b.lv,o.mode,o.steps,o.reserve),now=Master.stats(t,D,b.lv),end=Master.stats(p.s,D,b.lv);
  const focuses=tr(["Баланс","Добыча","Меткость","Бой","Особые бонусы","Ветки компаса"],["Balanced","Farming","Accuracy","Combat","Special bonuses","Compass paths"]);
  const next=p.s.rows.find(x=>!x.missing&&x.req>p.s.total);
  const unlocks=t.k===1?Master.roots.map(i=>{
    const id=t.paths[t.rows[i].branch][p.s.levels[i]];
    return id==null?"":`<p>${loc(t.rows[i].name)} → ${loc(t.rows[id].name)}</p>`;
  }).join(""):next?`${loc(next.name)} · ${tr("ещё уровней","more levels")} ${next.req-p.s.total}`:"";
  return `<section class="card"><div class="row-in">
    ${select("mode",tr("Приоритет","Focus"),focuses.slice(0,t.k===1?6:5).map((x,i)=>[i,x]))}
    ${select("steps",tr("Лимит покупок","Purchase limit"),[5,10,20,40,100,250].map(i=>[i,i]))}
    ${select("reserve",tr("Запас по каждой валюте","Reserve"),[0,10,25,50,75].map(i=>[i,i+"%"]))}</div>
    <div class="row-in">${t.currencies.map((c,i)=>`<div class="item">${icon(c.icon,true)}<div><b>${c.name}</b><small>${change(t.cash[i],p.s.cash[i])}</small></div></div>`).join("")}</div>
    <div class="cards">${tile(trees[tab],change(t.total,p.s.total))}${Object.entries(statKeys()).map(([k,name])=>tile(name+" ≈",(k==="yield"?"×":"")+change(now[k],end[k]))).join("")}</div>
    <small>${tr("Оценка по классу и его талантам. Множитель добычи не включает временные эффекты. Внешние бонусы учтены частично. Падение статов возможно при расходе накоплений. Очереди независимы, дневная скидка общая.","Estimates omit some external bonuses and temporary loot effects. Spending stockpiles can reduce stats. Plans are independent and share daily discounts.")} · ${tr("Осталось льготных покупок","Daily discounts left")} ${t.cheap}</small>
    <h2>${tr("Порядок покупок","Purchase order")} · ${p.s.total-t.total}</h2>
    <small>${tr("Расчёт после каждого уровня. Учитываются цель, прирост, доля запаса и открытия. Соседние покупки объединены. В описании показан эффект на конечном уровне.","Recalculated per level using focus, gains, share of budget and unlocks. Consecutive purchases are merged. Descriptions show the resulting level.")}</small>
    <div>${p.queue.map((x,j)=>entry(t,x,j)).join("")||tr("Нет доступных покупок с выбранным запасом.","No purchases fit this reserve.")}</div>
    ${unlocks?`<div class="box"><b>${tr("Следующие открытия после плана","Next unlocks after this plan")}</b>${unlocks}</div>`:""}
    ${p.missing.length?`<h2>${tr("На что копить после очереди","Save up for these next")}</h2><div>${p.missing.slice(0,4).map((x,j)=>entry(p.s,x,j,true)).join("")}</div>`:""}
    <details><summary>${tr("Все улучшения в исходном JSON","All upgrades in original save")}</summary>
    ${listTable([tr("Улучшение","Upgrade"),"Lv",tr("Цена / условие","Cost / requirement")],t.rows.flatMap((r,i)=>{
      if(r.missing)return [];
      const parent=Master.roots[r.branch];
      const locked=t.k!==1?"Σ Lv "+r.req:i>=60&&i<106?esc(D.titans[i-60]?.[0]||"Titan"):
        i>=171?loc(t.rows[i-168].name):Master.roots.includes(i)||i===170?"Pathfinder":loc(t.rows[parent].name)+" "+(1+t.paths[r.branch].indexOf(i));
      return [[icon(r.icon,true)+loc(r.name),t.levels[i]+(r.cap<999999?" / "+r.cap:""),t.levels[i]>=r.cap?"MAX":Master.open(t,i)?fmt(Master.cost(t,i))+" "+t.currencies[r.currency].name:"🔒 "+locked]];
    }))}</details></section>`;
}
function combat(t,b,c){
  const a=Master.stats(t,D,b.lv);
  const stack=()=>`<div class="row-in">${field("stacks",tr("Убийств за действие навыка","Kills during skill"),0,10000)}
    <b>${tr("Временный бонус добычи","Temporary loot bonus")} +${fmt(a.stack*o.stacks)}%</b></div>`;
  if(tab===0){
    return `<div class="cards">
    ${tile(tr("Волна · Arcane Crystals","Wave · Arcane Crystals"),a.wave+(a.extra?" + ≈"+fmt(a.extra):""))}
    ${tile(tr("Убийств на заряд","Kills per charge"),a.charge)}
    ${tile("Tenteyecle",fmt(a.chance)+"% · "+a.seconds+tr(" сек."," s"))}
    ${tile("Raise Dead",a.radius+" px")}
    ${tile(tr("Предел бонуса карты","Map bonus cap"),"+"+fmt(a.cap)+"%")}</div>
    <p>${tr("Предел шанса от Tenteyecle Nostalgia","Tenteyecle Nostalgia cap")} ${fmt(Master.bonus(t,7))}% · Lv 200 → 3 ${tr("сек.","s")} · <a href="../#library" target="_top">${tr("Библиотека","Library")}</a></p>
    <div class="row-in">${c.gear.map(item=>`<div class="item">${icon(item.icon,true)}${esc(item.name)} · ${item.wp} WP · +${item.base}${esc(item.stat)} · +${item.extra}% Tachyons</div>`).join("")}</div>
    <details><summary>${tr("Бонусы карт","Map bonuses")} · ${t.maps.length}</summary>
    ${listTable([tr("Карта","Map"),"Drop Rate","EXP","AFK"],t.maps.map(m=>[esc(m.name),...m.kills.map(n=>`<span class="${a.cap&&Master.mapBonus(n)>=a.cap?"ok":""}">×${(1+Math.min(a.cap,Master.mapBonus(n))/100).toFixed(4)} (${fmt(n)})</span>`)]))}
    </details>`;
  }
  if(tab===2)return `<div class="cards">
    ${tile(tr("Кости за убийство в орде","Bones bonus per horde kill"),"+"+fmt(a.stack)+"%")}
    ${tile(tr("Возрождение обычных врагов","Normal enemy respawn"),"+"+fmt(a.respawn)+"%")}
    ${tile("Knockout / Elimination / Annihilation",t.ko.join(" / "))}</div>${stack()}`;
  const elements=["FIRE","WIND","GRASS","ICE"],e=[0,0,0,0];
  for(const item of c.gear){
    const j=elements.findIndex(x=>item.stat.includes(x+" ELEMENT"));
    if(j>=0)e[j]+=item.base;
  }
  const i=[1,0,2,3].find(j=>e[j]>0&&e[j]===Math.max(...e));
  const [,v,w]=D.titans[o.titan],weak=v<50?0:v<100?3:v<150?2:v<200?1:w%4;
  return `<div class="cards">${tile(tr("Сила оружия и колец Tempest","Tempest weapon & rings WP"),t.wp)}
    ${tile(tr("Медальоны · урон и меткость","Medallions · damage & accuracy"),t.medals+" · +"+fmt(a.medals)+"%")}
    ${tile(tr("Стихия экипировки","Equipped element"),i==null?"—":elements[i]+" +"+fmt(e[i]*a.element)+"%")}</div>
    <div class="row-in">${c.gear.map(item=>`<div class="item">${icon(item.icon,true)}${esc(item.name)} · ${item.wp} WP · +${item.base}${esc(item.stat)}</div>`).join("")}</div>
    <div class="row-in">${select("titan","Abomination",D.titans.map(([n],j)=>[j,esc(n)]))}
    <span class="${weak===i?"ok":"warn"}">${tr("Слабость","Weakness")} · ${elements[weak]} · ${weak===i?tr("Совпадает","Match"):tr("Подбери лук или кольцо этой стихии","Equip a matching bow or ring")}</span></div>${stack()}`;
}
function talents(t,b,c){
  const ids=[[588,599,586,589,590,591,585,587,592,594,595,596,597,598,593,483,529],
    [421,423,425,426,420,424,422,427,429,434,430,431,432,433,428],
    [198,196,200,195,199,197,201,202,203,204,205,206,207,208,209]][tab];
  const rows=ids.map(id=>{
    const skill=D.talents[id],n=+b.points[id]||0,cap=+c.cap[id]||100;
    const bonus=n?b.lv[id]-n:b.bonus;
    const step=[588,599,197].includes(id)?50:id===483?200:0;
    const target=step?Math.min(cap,step*(1+Math.floor(b.lv[id]/step))-bonus):cap;
    const spend=Math.min(o.points,Math.max(0,target-n));
    const lv={...b.lv,[id]:spend?n+spend+bonus:b.lv[id]};
    const value=(second=false)=>change(Master.talent(D,b.lv,id,second),Master.talent(D,lv,id,second));
    const effect=loc(skill.desc).replaceAll("{",value()).replaceAll("}",value(true));
    const a=Master.stats(t,D,b.lv),z=Master.stats(t,D,lv);
    const delta=Object.entries({...statKeys(),wave:tr("Волна","Wave"),charge:tr("Заряд","Charge"),cap:tr("Предел карты","Map cap"),chance:"Tenteyecle %",seconds:"Tenteyecle s",radius:"Raise Dead px",stack:tr("За убийство","Per kill")})
      .filter(([k])=>a[k]!==z[k]).map(([k,name])=>name+" "+change(a[k],z[k])).join(" · ");
    return {skill,id,n,cap,spend,lv:lv[id],effect,delta};
  }).sort((a,b)=>+!!b.spend-+!!a.spend);
  return `<section class="card"><div class="row-in">${field("points",tr("Очков на вариант","Points per alternative"),1,500)}
    ${field("extra",tr("Поправка бонуса","Bonus correction"),-500,500)}<b>${tr("Бонус талантов","Talent bonus")} +${b.bonus}</b></div>
    <small>${tr("Каждая строка — отдельный вариант вложения очков до порога или лимита. Сравнивай таланты одной вкладки. Доступность свободных очков проверь в игре. Вверху приоритетные навыки с запасом уровней.","Each row independently invests up to the next breakpoint or cap. Compare within a talent tab and check available points in game. Priority skills with spare levels come first.")}</small>
    <div>${rows.map((r,j)=>`<article class="entry"><span class="rank">${j+1}</span>${icon(r.skill.icon)}
      <div>${label(r.skill)}<small>${r.id===483?"Shaman":r.id===529?"Bubonic Conjuror":names[tab]}</small></div>
      <div><b>${r.n} / ${r.cap} · ${r.spend?"+"+r.spend:"MAX"}</b><small>Lv ${change(b.lv[r.id],r.lv)}</small></div>
      <div>${r.effect}<small class="ok">${r.delta}</small></div></article>`).join("")}</div></section>`;
}
function panel(){
  const t={...s.trees[tab]},c=t.owners[o.owner],b=c?.builds[o.preset];
  const nav=`<section class="card"><nav class="row-in">${names.map((n,i)=>button(icon(D.talents[starts[i]].icon,true)+n,"tab",i,tab===i)).join("")}</nav>`;
  if(!c||!t.known)return nav+`<p>${tr("В JSON нет этого мастер-класса или данных улучшений.","This class or its upgrade data is absent from the save.")}</p></section>`;
  if(tab===3)return royalPanel(nav,t,c,b);
  const bonus=Math.max(0,b.bonus+o.extra);
  const build={...b,bonus,lv:Object.fromEntries(Object.entries(b.lv).map(([id,v])=>[id,v?Math.max(+b.points[id],v+bonus-b.bonus):0]))};
  Object.assign(t,Master.gearStats(c.gear));
  return nav+`<div class="row-in">
    ${select("owner","",t.owners.map((x,j)=>[j,esc(x.name)]))}
    ${select("preset","",[[0,tr("Активный","Active")+" · P"+(c.builds[0].preset+1)],[1,tr("Другой","Alternate")+" · P"+(c.builds[1].preset+1)]])}
    ${button(trees[tab],"view",0,o.view===0)}${button(tr("Вложения в таланты","Talent options"),"view",1,o.view===1)}</div>
    ${!b.lv[starts[tab]]?`<span class="warn">${tr("Форма не изучена в этом пресете.","Form not learned in this preset.")}</span>`:""}
    ${t.unknown?tr("Нет данных спутников. Проверь бонус талантов.","Missing companion data. Check talent bonus."):""}
    ${combat(t,build,c)}
    <small>${tr("Это расчёт характеристик, без замера активного боя. Реальная добыча в час зависит от карты, скорости убийств и времени в форме.","These are calculated stats. Hourly results depend on map, kills and active form uptime.")}</small></section>
    ${o.view?talents(t,build,c):t.equipped?queue(t,build):tr("Не хватает OptLacc для расчёта бюджета.","Missing OptLacc balances.")}`;
}
function render(){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
  $("#nick").placeholder=tr("Имя персонажа","Character name");$("#save").placeholder=tr("Вставь JSON сохранения","Paste save JSON");
  $("#go").textContent=tr("Загрузить JSON","Load JSON");$("#forget").textContent=tr("Сбросить профиль","Forget profile");
  $("#fileText").textContent=tr("Открыть файл","Open file");
  if(!s){
    $("#main").innerHTML=`<section class="card hero"><div><h2>${tr("Мастер-классы","MasterClass Advisor")}</h2><p class="${error?"bad":"muted"}">${loading?tr("Загрузка…","Loading…"):error?tr("Не удалось прочитать профиль. Проверь JSON и данные талантов.","Could not load profile. Check JSON and talent data."):tr("Загрузи профиль, чтобы составить порядок улучшений.","Load a profile to prioritize masterclass upgrades.")}</p></div></section>`;return;
  }

  $("#main").innerHTML=panel();
}
window.refreshToolbox=text=>{
  const next=Master.read(text,D);
  if(!s){s=next;restoreSettings();error=loading=false;render();return}
  if(!next.trees[tab]?.owners[o.owner])o.owner=0;
  s=next;
  render();
};
function load(text,nick=""){
  request++;error=false;loading=false;s=null;tab=0;
  try{s=Master.read(text,D);restoreSettings()}catch{error=true}
  if(s){
    store.set("src",nick?"nick":"raw");store.set("nick",nick||null);store.set("save",nick?null:text);
  }
  render();
}
async function loadNick(name){
  if(!name)return;
  const n=++request;s=null;error=false;loading=true;$("#nick").value=name;render();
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
  request++;loading=error=false;s=null;$("#nick").value=$("#save").value="";
  ["src","nick","save"].forEach(k=>store.set(k,null));history.replaceState(null,"",location.pathname);render();
};


$("#main").onchange=({target:t})=>{
  if(t.tagName==="SELECT")o[t.id]=+t.value;
  else if(t.type==="number")o[t.id]=Math.max(+t.min,Math.min(+t.max,Math.round(+t.value)));
  else return;
  if(t.id==="resource")o.world=-1;
  if(t.id==="owner"||t.id==="preset")o.extra=0;
  render();
};
document.addEventListener("click",e=>{
  const d=e.target.closest("button")?.dataset;
  if(d?.lang){lang=d.lang;store.set("lang",lang)}
  else if(d?.tab!=null){tab=+d.tab;o.extra=o.owner=o.preset=0;if(o.mode===5&&tab!==1)o.mode=0}
  else if(d?.view!=null)o.view=+d.view;
  else return;
  render();
});

function restoreSettings(){
  o=defaults();
  if(!window.ToolPrefs)return;
  const saved=ToolPrefs.read("masterclass");
  if(Number.isInteger(saved.tab)&&saved.tab>=0&&saved.tab<4)tab=saved.tab;
  ToolPrefs.restore(o,saved.options);
  if(!s.trees[tab]?.owners[o.owner])o.owner=0;
}
const saveSettings=window.ToolPrefs?.watch("masterclass",input=>{
  if(!s)return null;
  const options={...o};
  if(input&&typeof o[input.id]==="number")options[input.id]=+input.value;
  return {tab,options};
});
render();
if(location.hash.length>1)loadNick(decodeURIComponent(location.hash.slice(1)));
else if(window===window.top){
  if(store.get("src")==="nick")loadNick(store.get("nick"));
  else if(store.get("save"))load(store.get("save"));
}
