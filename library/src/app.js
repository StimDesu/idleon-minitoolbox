const $=q=>document.querySelector(q);
const store={get:k=>{try{return localStorage.getItem("lib-"+k)}catch{}},set:(k,v)=>{try{if(v===null)localStorage.removeItem("lib-"+k);else localStorage.setItem("lib-"+k,v)}catch{}}};
let lang=store.get("lang")||(navigator.language.startsWith("ru")?"ru":"en");
let s=null,o={},tab=0,error=false,loading=false,request=0;
const tr=(a,b)=>lang==="ru"?a:b;
const fmt=n=>Number(n).toLocaleString(lang,{maximumFractionDigits:2,notation:Math.abs(n)>=1e6?"compact":"standard"});

function time(h){
  const m=Math.ceil(h*60);
  return (m>=60?Math.floor(m/60)+tr(" ч "," h "):"")+(m%60)+tr(" мин"," min");
}
function button(text,key,value,active=false){
  return `<button data-${key}="${value}" aria-pressed="${active}">${text}</button>`;
}
function select(key,label,values){
  return `<label>${label}<select id="${key}">${values.map(([id,text])=>`<option value="${id}" ${o[key]===id?"selected":""}>${text}</option>`).join("")}</select></label>`;
}
const field=(key,label,min,max)=>`<label>${label}<input type="number" step="any" id="${key}" min="${min}" max="${max}" value="${o[key]}"></label>`;
const tile=(name,val)=>`<div class="box"><small>${name}</small><strong>${val}</strong></div>`;
const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const cls=id=>D.classes[id].replaceAll("_"," ");
const overrides=new Set();
function defaults(){
  overrides.clear();
  return {char:-1,preset:2,max:s.max,slug:s.slug,goal:0,extra:{},query:"",limit:15,settings:false};
}
function overview(){
  const eta=n=>s.built?time(Library.wait(s,n)/3600):"—";
  const parts=(names,values)=>names.map((k,i)=>k+" +"+fmt(values[i])).join(" · ");
  const warning=s.unknown?tr("Спутники неизвестны. Проверь Rift Slug.","Companions unknown. Check Rift Slug."):"";
  return `<section class="card"><div class="cards">
    ${tile(tr("Выдачи","Checkouts"),s.books+" / 20")}
    ${tile(tr("Уровни книг ≈","Book levels ≈"),s.min+" – "+o.max)}
    ${tile(tr("До следующей по JSON, ≈","Next, ≈"),eta(s.books+1))}
    ${tile(tr("До 20 по JSON, ≈","To 20 at save time, ≈"),s.books>=20?tr("Готово","Ready"):eta(20))}
    </div><div>${!s.built?tr("Проверь постройку библиотеки в Construction.","Check the Library building in Construction."):
      s.guaranteed?tr("Гарантированная книга уровня ","Guaranteed book level ")+o.max+" · "+
        (s.books>=20?tr("Можно получить сейчас","Ready now"):tr("Осталось накопить ","Checkouts still needed ")+(20-s.books)) :
      tr("Обычная выдача даёт случайный уровень. Для гарантированного максимума нужен переключатель в Automation Arm и 20 выдач.","Normal checkouts roll a random level. Guaranteed maximum requires Automation Arm and 20 checkouts.")}
    <span class="warn">${warning}</span></div>
    <details id="settings" ${o.settings?"open":""}><summary>${tr("Лимиты, улучшения и поправки","Limits, upgrades & adjustments")} · Checkout Takeout ${s.progress}/1000</summary>
    <p><b>Min ${s.min}</b> · ${parts([tr("База","Base"),"Gems","Bribe","Oxygen"],s.low)}</p>
    <p><b>Max ≈ ${s.max}</b> · ${parts([tr("База","Base"),"Fury Relic","Summoning","Oxygen","Checkout Takeout","Salt Lick","Merit Shop"],s.high)}</p>
    <p>${tr("Где улучшить","Upgrade sources")} · <a href="../#sail" target="_top">Fury Relic · Cloudy Quay (+25)</a>
    ${s.high[3]?"":" · Oxygen +10"}${s.progress>=1000?"":" · Checkout Takeout +5"}${s.high[5]<20?" · Salt Lick +"+(20-s.high[5]):""}${s.high[6]<10?" · W3 Merit Shop +"+(10-s.high[6]):""}</p>
    <div class="row-in">${field("max",tr("Поправка максимума книги","Book maximum override"),s.min,999)}
    ${s.unknown?select("slug","Rift Slug",[[0,"+0"],[25,"+25"],[35,"+35"]]):"Rift Slug +"+s.slug}</div>
    <p>${tr("Поправка к бонусу талантов по персонажам. Введи разницу с игрой, например +2.","Adjust talent bonuses by character. Enter the difference from the game, e.g. +2.")}</p>
    <div class="row-in">${s.chars.map(c=>`<label>${esc(c.name)}<input type="number" min="-500" max="500" data-extra="${c.i}" value="${o.extra[c.i]||0}"></label>`).join("")}</div>
    <small>${tr("Расчёт приблизительный. Таймер по первому персонажу учитывает базовые бонусы, без всех усилителей лаборатории. На поздних этапах комплекты, усиления Summoning, богов и суперталантов могут менять итог. Поправки хранятся в этом браузере.","Estimates use the first character for timing and omit some Lab multipliers. Sets, Summoning, Divinity and super talent modifiers can affect results. Adjustments stay in this browser.")}</small>
    </details></section>`;
}
function effect(t,n){
  const value=i=>{
    const a=+t[2][i],b=+t[2][i+1],type=t[2][i+2];
    const v=type==="intervalAdd"?a+Math.floor(n/b):type==="decay"?a*n/(b+n):
      type==="decayMulti"?1+a*n/(b+n):type==="add"&&b===0?a*n:NaN;
    return Number.isFinite(v)?fmt(v):"X";
  };
  return esc(tr(t[4]||t[1],t[1]).replaceAll("{",value(0)).replaceAll("}",value(3)));
}
function reason(r,level){
  const reasons={
    account:tr("Бонус для аккаунта","Account benefit"),alchemy:tr("Алхимия и активный фарм","Alchemy & active farming"),
    industry:tr("Производство и навыки","Production & skills"),world:tr("Развитие навыков W4–W5","W4–W5 skills"),
    combat:tr("Боевой пресет","Combat build"),other:tr("Для выбранного билда","Build-specific"),
    symbols:tr("Каждые 20 очков дают +1 к талантам","Every 20 points adds +1 to talents")
  };
  if(r.id===483&&r.next>r.now&&r.next%200===0&&r.need<=o.max)return tr("Откат при срабатывании","Cooldown reduction")+" "+(2+Math.floor(r.now/200))+" → "+(2+Math.floor(r.next/200))+tr(" сек."," s");
  if(r.id===49)return tr("Новый эффект за каждые 25 очков до 250","New effect every 25 points up to 250");
  if(r.id===32)return tr("Ещё час печати за каждые 40 уровней","One more printer hour per 40 levels");
  if(r.id===505)return tr("Уровень меняет бога. Выбирай вручную.","Level changes the god. Choose manually.");
  if(r.group==="symbols")return reasons.symbols+" · +"+Library.symbol(r.n)+" → +"+Library.symbol(r.goal);
  if([59,178,328,43,56,490,168,373,506,508].includes(r.id))return effect(r.t,level);
  return reasons[r.group];
}
function entry(r,i){
  const {id,t,c,n,cap,bonus,now,after,next,need}=r;
  const name=lang==="ru"&&t[3]?t[3]:t[0];
  const buy=tab===0, spend=tab===1;
  const target=buy&&(!next||need>o.max)?o.max:r.goal;
  const want=buy?Math.max(cap+1,target,s.min):0;
  const action=buy?tr("Книга от ","Book ≥ ")+want:spend?tr("Без книги","No book needed"):
    next&&need>Math.max(cap,o.max)?tr("Нужен лимит ","Requires cap ")+need:tr("Потолок ","Ceiling ")+after;
  return `<article class="entry"><span class="rank">${i+1}</span><span class="sheet" style="background-position:-${id%20*56}px -${Math.floor(id/20)*56}px"></span>
    <div><b>${esc(name)}</b>${name!==t[0]?`<small>${esc(t[0])}</small>`:""}<small>${cls(r.tab)} · #${r.slot+1}</small></div>
    <div><b>${esc(c.name)}</b> · P${r.preset+1}<small>${cls(c.c)} · Lv ${+c.lv[0]||0}</small>
    <small>${tr("Очки / лимит","Points / cap")} ${n} / ${cap}</small></div>
    <div><b class="ok">${action}</b>${tab===2?"":` · +${Math.max(0,target-n)} ${tr("очк.","pts")}`}
    <div>${tr("Уровень","Level")} ${now} → ${tab===2?after:target+bonus} <small>(+${bonus} ${tr("бонус","bonus")})</small></div>
    <small>${reason(r,tab===2?after:target+bonus)}</small></div>
    <details><summary>${tr("Эффект и расчёт","Effect & calculation")}</summary>
    <p>Lv ${tab===2?after:target+bonus} · ${effect(t,tab===2?after:target+bonus)}</p>
    <p>${Library.excluded(id)?tr("Бонус всех талантов не действует.","All Talent Levels excluded."):
    `Rift Slug +${o.slug} · Symbols +${r.sym} · Arctis +${r.div} · Family +${s.family} · Super +${r.superLv} · ${tr("Прочее и поправка","Other & adjustment")} ${c.base-s.family+(o.extra[c.i]||0)}`}</p>
    <p>${tr("Вложено в активном / втором пресете","Invested in current / alternate preset")} · ${+c.points[0][id]||0} / ${+c.points[1][id]||0}</p>
    </details></article>`;
}
function results(){
  const q=o.query.trim().toLowerCase();
  const rows=Library.rank(s,D,o).filter(r=>(tab===2||(tab===1?r.points:r.book))&&
    [r.t[0],r.t[3],r.c.name,cls(r.tab),cls(r.c.c)].some(x=>x.toLowerCase().includes(q)));
  $("#list").innerHTML=rows.slice(0,o.limit).map(entry).join("")||tr("Нет подходящих талантов. Проверь фильтры.","No matching talents. Check filters.");
  $("#more").hidden=rows.length<=o.limit;
  $("#more").textContent=tr("Показать ещё","Show more")+" · "+(rows.length-o.limit);
}
function panel(){
  return `<section class="card"><nav class="row-in">${tr(["Очередь книг","Без книги","Классовые таланты"],["Book priority","Spend points only","Class talents"]).map((n,i)=>button(n,"tab",i,tab===i)).join("")}</nav>
    <div class="row-in">${select("char","",[[-1,tr("Все персонажи","All characters")],...s.chars.map(c=>[c.i,esc(c.name)])])}
    ${select("preset","",[[2,tr("Пресет с максимумом очков","Most invested")],[0,tr("Активный пресет","Active preset")],[1,tr("Второй пресет","Alternate preset")]])}
    ${select("goal",tr("Цель","Target"),[[0,tr("По эффекту","By effect")],[150,"150"],[200,"200"],[350,"350"]])}
    <input id="query" type="search" value="${esc(o.query)}" placeholder="${tr("Талант или класс","Talent or class")}"></div>
    <small>${tr("Сначала — достижимые пороги и польза для аккаунта с учётом вложенных очков. Книга повышает только лимит. Очки нужно вложить вручную, бонус включается с первого очка. Цели 150, 200 и 350 фильтруют очередь. В расчёте обычные книги до элитных классов и Voidwalker включительно.","Ranks reachable breakpoints and account benefits by investment. Books raise caps only. Spend points separately. Bonuses start at one point. Targets filter the queue. Covers standard books through elite classes and Voidwalker.")}</small>
    <div id="list"></div><button id="more"></button></section>`;
}
function render(){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
  $("#nick").placeholder=tr("Имя персонажа","Character name");$("#save").placeholder=tr("Вставь JSON сохранения","Paste save JSON");
  $("#go").textContent=tr("Загрузить JSON","Load JSON");$("#forget").textContent=tr("Сбросить профиль","Forget profile");
  $("#fileText").textContent=tr("Открыть файл","Open file");
  if(!s){
    $("#main").innerHTML=`<section class="card hero"><div><h2>${tr("Библиотека","Library")}</h2><p class="${error?"bad":"muted"}">${loading?tr("Загрузка…","Loading…"):error?tr("Не удалось прочитать профиль. Проверь JSON и данные талантов.","Could not load profile. Check JSON and talent data."):tr("Загрузи профиль, чтобы подобрать книги по персонажам.","Load a profile to prioritize talent books.")}</p></div></section>`;return;
  }

  $("#main").innerHTML=overview()+panel();
  $("#settings").ontoggle=e=>{if(e.target.isConnected){o.settings=e.target.open;saveSettings?.()}};
  $("#query").oninput=e=>{o.query=e.target.value;o.limit=15;results()};
  $("#more").onclick=()=>{o.limit+=30;results()};
  results();
}
window.refreshToolbox=text=>{
  const next=Library.read(text,D);
  if(!s){s=next;restoreSettings();error=loading=false;render();return}
  if(!overrides.has("max"))o.max=next.max;
  if(!next.unknown)overrides.delete("slug");
  if(!overrides.has("slug"))o.slug=next.slug;
  o.max=Math.max(next.min,o.max);
  if(!next.chars.some(c=>c.i===o.char))o.char=-1;
  s=next;
  render();
};
function load(text,nick=""){
  request++;error=false;loading=false;s=null;tab=0;
  try{s=Library.read(text,D);restoreSettings()}catch{error=true}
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
  if(t.id)overrides.add(t.id);
  if(t.id==="query")return;
  if(t.dataset.extra!=null)o.extra[t.dataset.extra]=Math.min(500,Math.max(-500,Math.round(+t.value)));
  else if(t.id==="max")o.max=Math.min(999,Math.max(s.min,Math.round(+t.value)));
  else if(t.tagName==="SELECT")o[t.id]=+t.value;
  else return;
  o.limit=15;render();
};
document.addEventListener("click",e=>{
  const d=e.target.closest("button")?.dataset;
  if(d?.lang){lang=d.lang;store.set("lang",lang)}
  else if(d?.tab!=null){tab=+d.tab;o.limit=15}
  else return;
  render();
});

const autoFields=['max', 'slug'];
function restoreSettings(){
  o=defaults();
  if(!window.ToolPrefs)return;
  const saved=ToolPrefs.read("library");
  if(Number.isInteger(saved.tab)&&saved.tab>=0&&saved.tab<3)tab=saved.tab;
  ToolPrefs.restore(o,saved.options);
  for(const k of autoFields)if(saved.options?.[k]!=null)overrides.add(k);
  if(!s.unknown){o.slug=s.slug;overrides.delete("slug")}
  o.max=Math.min(999,Math.max(s.min,o.max));
  if(!s.chars.some(c=>c.i===o.char))o.char=-1;
}
const saveSettings=window.ToolPrefs?.watch("library",input=>{
  if(!s)return null;
  const options={...o};
  for(const k of autoFields)if(!overrides.has(k))delete options[k];
  if(input&&typeof o[input.id]==="number")options[input.id]=+input.value;
  if(input?.dataset.extra!=null)options.extra={...o.extra,[input.dataset.extra]:+input.value};
  return {tab,options};
});
render();
if(location.hash.length>1)loadNick(decodeURIComponent(location.hash.slice(1)));
else if(window===window.top){
  if(store.get("src")==="nick")loadNick(store.get("nick"));
  else if(store.get("save"))load(store.get("save"));
}
