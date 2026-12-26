const $=q=>document.querySelector(q);
const store={get:k=>{try{return localStorage.getItem("aa-"+k)}catch{}},set:(k,v)=>{try{if(v===null)localStorage.removeItem("aa-"+k);else localStorage.setItem("aa-"+k,v)}catch{}}};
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
const listTable=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const icon=(key,mini=false,master=false)=>{
 if(typeof key==="string"&&key.startsWith("/"))return `<img class="toolpic" alt="" src="../img/${key.slice(1)}.${key==="/stars"?"svg":"png"}">`;
 const id=master?key:D.icons[key];
 if(id==null)return "";
 return `<span class="icon ${mini?"mini":""}"><span class="sheet ${master?"mc":""}" style="background-position:-${master?id%18*72:id%16*112+20}px -${Math.floor(id/(master?18:16))*72}px"></span></span>`;
};
const cls=c=>esc((D.classes[c]||"?").replaceAll("_"," "));
const title=t=>esc(tr(t[3]||t[0],t[0]));
const name=t=>`<b>${title(t)}</b>${lang==="ru"&&t[3]?`<small>${esc(t[0])}</small>`:""}`;
const both=x=>esc(tr(x[1]||x[0],x[0]));
const link=(route,label)=>`<a href="../#${route}" target="_top">${label} ↗</a>`;
const pt=n=>fmt(n)+tr(" очк."," pts");
const level=(r,n)=>n?n+r.bonus:0;
const change=(a,b)=>a===b?fmt(a):fmt(a)+" → "+fmt(b);
const delta=(a,b)=>(b>a?"+":"")+fmt(b-a);
function effect(r,a,b){
 const calc=j=>{
   const f=n=>Advisor.effect(r.talent[2],level(r,n),j);
   return f(a)==null||f(b)==null?"…":change(f(a),f(b));
 };
 return esc(tr(r.talent[4]||r.talent[1],r.talent[1]).replaceAll("{",calc(0)).replaceAll("}",calc(3)));
}
function defaults(){
 return {char:s.moves[0]?.c.i??s.chars[0]?.i??0,mode:0,forsaken:{},cardGoals:{},cardJobs:{},minimum:false,changed:false,budgets:{},preset:0,goal:0,merits:1,focus:-1,spare:0,pins:new Set(),old:null,bad:false};
}
function reason(r){
 if(r.id===588)return tr("Каждые 50 итоговых уровней добавляют монстра в волну. Выше ближайшего порога очки пока не нужны.","Each 50 effective levels adds one enemy per wave. Stop at this breakpoint.");
 if(r.id===483)return tr("На 200 и 400 уровнях растёт сокращение перезарядки. В форме арканиста шанс ограничен тессерактом.","Cooldown reduction increases at 200 and 400. Tesseract limits proc chance in Arcanist Form.");
 if(r.id===49)return tr("Каждые 25 вложенных очков до 250 открывают новый эффект. Бонус уровней сюда не входит.","Every 25 invested points up to 250 unlock a new effect. Bonus levels do not count.");
 if(r.id===200)return tr("Влияет и на урон, и на меткость формы. Выгода растёт с числом улучшений гримуара.","Improves damage and accuracy in form, scaling with Grimoire levels.");
 if(r.id===427)return tr("Проверь реальный шанс крита бури. При достаточном шансе оставь ловкость.","Check actual Tempest crit chance. Keep AGI if crit is already sufficient.");
 if(r.can&&[203,428,593].includes(r.id))return tr("Даёт базовый стат. Снимай только ради формы, если не страдают пробы и обычный бой.","Base stat. Trade it for form power only if normal combat and samples remain adequate.");
 if(r.can)return tr("Сокращай, только если этот эффект не используется в данном пресете.","Trim only if this preset does not rely on this effect.");
 if(r.locked)return tr("Автоперенос не снимает отсюда очки.","Auto recommendations never remove these points.");
 return "";
}
function transfer(m){
 const r=m.to;
 return `<div class="box trade"><div class="item">${icon(r.id)}<div>${name(r.talent)}<small>${cls(r.tab)} · #${r.j+1}</small></div>
 <strong class="ok">+${pt(m.amount)}</strong></div>
 <p>${tr("Вложено","Invested")} ${r.n} → ${r.after} / ${r.cap} · Lv ${change(r.now,level(r,r.after))}</p>
 <p>${effect(r,r.n,r.after)}</p><small>${reason(r)}</small>
 ${m.manual?`<p>+${pt(m.manual)} · ${tr("Свободные","Unspent")}</p>`:""}
 ${m.merit?`<p>+${pt(m.merit)} · W${m.tier+1} Merit Shop</p>`:""}
 ${m.dungeon?`<p>+${pt(m.dungeon)} · Flurbo Shop</p>`:""}
 ${m.from.map(({x,start,end,take})=>`<div class="loss"><div class="item">${icon(x.id,true)}<div>${name(x.talent)}</div><b class="warn">−${pt(take)}</b> · ${start} → ${end}</div><p>${effect(x,start,end)}</p><small>${reason(x)}</small></div>`).join("")}</div>`;
}
function talentPanel(){
 const c=s.chars.find(c=>c.i===o.char);
 if(!c)return tr("Для расчёта нужны CharacterClass, SL и SM.","Requires CharacterClass, SL and SM.");
 const {moves,rows,pid,common}=Advisor.skills(s,c,o.preset,o.goal,o.merits,o.pins,o.focus,o.spare);
 const target=rows.find(x=>x.id===o.focus);
 const prof=tr(["Горное дело","Кузнечное дело","Рубка","Рыбалка","Алхимия","Ловля","Ловушки","Строительство","Поклонение"],["Mining","Smithing","Chopping","Fishing","Alchemy","Catching","Trapping","Construction","Worship"]);
 const milestones=prof.map((label,j)=>({label,n:+c.lv[j+1]||0})).filter(x=>x.n>0).map(x=>({...x,step:5-x.n%5})).sort((a,b)=>a.step-b.step||a.n-b.n);
 const options=rows.filter(x=>x.cap>x.n&&!x.locked||x.id===o.focus);
 return `<section class="card">
 <div class="row-in">${icon("c"+c.c,true)}${select("char","",s.chars.map(x=>[x.i,esc(x.name)+" · "+cls(x.c)+" · "+numLevel(x)]))}
 ${select("preset","",[[0,tr("Активный","Active")+" · P"+(c.active+1)],[1,tr("Другой","Alternate")+" · P"+((c.active^1)+1)]])}
 ${select("goal",tr("Цель","Goal"),[[0,tr("Баланс","Balanced")],[1,tr("Активный бой","Active combat")],[2,tr("Навыки и аккаунт","Skills & account")]])}</div>
 <div class="row-in">${select("merits",tr("Очки","Points"),[[1,"W5 / W6 Merit + Flurbo"],[2,"W5 / W6 Merit"],[0,tr("Без покупок","No purchases")]])}
 ${select("focus",tr("Куда вложить","Target"),[[-1,tr("Автоподбор","Automatic")],...options.map(x=>[x.id,"T"+x.tier+" · "+title(x.talent)])])}
 ${target?field("spare","T"+target.tier+" · "+tr("Свободные очки","Unspent points"),0,5000):""}</div>
 <small>${tr("Очки остаются в пределах одной вкладки и одного пресета. Варианты рассчитаны на сброс талантов. Сначала проверь свободные очки в игре. Выбери цель вручную, чтобы указать их число. По умолчанию сохраняется первое очко и предлагается один перенос на вкладку.","Transfers stay in one tab and preset and assume a talent reset. Check unspent points in game. Select a target to enter them. The planner keeps the first point and proposes one transfer per tab.")}</small>
 <p>P${pid+1} · ${tr("Бонус изученных талантов ≈","Learned talent bonus ≈")} +${common} · ${tr("Символы, лимиты и источники очков защищены. Снижение базовых статов может ослабить обычный бой и пробы.","Symbols, cap and point sources are protected. Lower base stats can weaken normal combat and samples.")}</p>
 ${s.lib.unknown?`<p class="warn">${tr("Спутники неизвестны. Проверь итоговый уровень в игре.","Companions unknown. Check effective levels in game.")}</p>`:""}
 ${moves.length?moves.map(transfer).join(""):`<p class="warn">${tr("Для выбранной цели не нашлось подходящего переноса. Проверь лимит, доступные очки и второй пресет.","No suitable transfer. Check caps, free points and alternate preset.")}</p>`}
 ${target&&target.next>target.cap+target.bonus?`<p>${tr("До порога нужен лимит","Required cap")} ${target.target} · ${link("library",tr("Библиотека","Library"))}</p>`:""}
 ${milestones.length?`<details><summary>${tr("Где получить очки без уровня класса","Get points without class levels")}</summary>
 <p>${tr("У первых девяти навыков каждый уровень даёт очко T1, каждые два — T2 и T3, каждые пять — T4 и T5. У Voidwalker своя формула T4, а у Royal Guardian особая T5. Ниже ближайшие пороги для обычных открытых вкладок.","For the first nine skills each level adds a T1 point, each pair adds T2 and T3, and every five adds T4 and T5. Voidwalker T4 and Royal Guardian T5 have separate rules.")}</p>
 ${listTable([tr("Навык","Skill"),"Lv","T1","T2 / T3","T4 / T5"],milestones.map(x=>[x.label,x.n+" → "+(x.n+x.step),"+"+x.step,"+"+(Math.floor((x.n+x.step)/2)-Math.floor(x.n/2)),c.c===4?"—":"+1"]))}</details>`:""}
 <h2>${tr("Приоритеты по вкладкам","Priorities by tab")}</h2>
 <small>${tr("Нажми «Закрепить», чтобы исключить талант из переноса. «По ситуации» означает, что автоподбор его не трогает.","Pin to exclude a talent. Situational talents are left unchanged automatically.")}</small>
 ${c.tabs.map((id,i)=>`<details ${i===c.tabs.length-1?"open":""}><summary>T${i+1} · ${cls(id)} · ${pt(rows.filter(x=>x.tab===id).reduce((a,r)=>a+r.n,0))}</summary>
 ${rows.filter(x=>x.tab===id).sort((a,b)=>(a.targetRank<0?999:a.targetRank)-(b.targetRank<0?999:b.targetRank)).map(r=>`<div class="skill">${icon(r.id,true)}<div>${name(r.talent)}<small>${r.n} / ${r.cap} · Lv ${r.now}</small></div>
 <div><b class="${r.can?"warn":"ok"}">${r.locked?tr("Сохранить","Keep"):r.can?tr("Можно сократить","Can trim"):r.targetRank>=0?tr("Приоритет","Priority"):tr("По ситуации","Situational")}</b>
 <small>${effect(r,r.n,r.after!==r.n?r.after:r.n||1)}${r.n===0&&r.after===0?tr(" · за первое очко"," · first point"):""}</small><small>${reason(r)}</small></div>
 ${button(o.pins.has(r.id)?tr("Открепить","Unpin"):tr("Закрепить","Pin"),"pin",r.id,o.pins.has(r.id))}</div>`).join("")}</details>`).join("")}
 </section>`;
}
const numLevel=c=>Number(c.lv[0])||0;
const systems=["Tesseract","Compass","Grimoire","Royal Armory"];
function dashboard(){
 const now=[],wait=[],later=[];
 function add(dest,key,source,action,cost,gain,tag="",master=false){
   dest.push(`<div class="task"><span class="rank">${dest.length+1}</span>${icon(key,false,master)}
   <div><small>${source}</small><b>${action}</b><small>${cost}</small></div><div>${gain}<small>${tag}</small></div></div>`);
 }
 const approx=tr("Оценка","Estimate"),exact=tr("По JSON","From save");
 for(const m of s.merits){
   const count=m.spend||1;
   add(m.spend?now:later,"tab"+m.tier,"W"+m.world+" · Merit Shop",tr("Первая награда","First reward")+" · "+m.level+" → "+(m.level+count),count+" Merit",
     "+"+pt(count*m.per)+tr(" на вкладку "," for tab ")+m.tier,exact);
 }
 if(s.flurbo&&s.flurbo.level<50){
   const f=s.flurbo;
   add(f.gain?now:wait,"tab5","Dungeons · Flurbo Shop","Talent Pts "+f.level+" → "+(f.level+(f.gain||1)),
     fmt(f.gain?f.spend:f.next)+" / "+fmt(f.stock)+" Flurbos","+"+pt(f.gain||1)+tr(" на обычные вкладки каждого персонажа"," per standard tab per character"),exact);
 }
 const book=s.books[0],shown=new Set();
 for(const {c,move:m} of s.moves){
   if(shown.has(c.i))continue;
   shown.add(c.i);
   const r=m.to;
   const source=`<button data-char="${c.i}">${tr("Разбор талантов","Talent details")} ↗</button>`;
   add(now,r.id,source,esc(c.name)+" · "+title(r.talent)+" "+r.n+" → "+r.after,
     [m.merit?"W"+(m.tier+1)+" Merit +"+m.merit:"",m.dungeon?"Flurbo +"+m.dungeon:"",...m.from.map(x=>title(x.x.talent)+" −"+x.take)].filter(Boolean).join(" · ")+
     (m.from.length?tr(" · при сбросе"," · on reset"):""),effect(r,r.n,r.after),tr("Вариант · проверь потери","Option · review trade-offs"));
 }
 if(book&&s.lib){
   const l=s.lib,goal=book.next&&book.need<=l.max?book.need:l.max;
   add(l.books>=20?now:wait,book.id,link("library/"+book.c.i+"/"+encodeURIComponent(book.t[0]),tr("Библиотека","Library")),
    esc(book.c.name)+" · "+title(book.t)+" ≥ "+Math.max(goal,l.min),
    (l.guaranteed?tr("Максимум включён","Max enabled"):tr("Включи максимум в Automation Arm","Enable max in Automation Arm"))+" · "+l.books+"/20 · ≈ "+fmt(Library.wait(l,20)/3600)+tr(" ч"," h"),
    "+"+pt(goal-book.n)+" → Lv "+(goal+book.bonus),tr("Книга только поднимает лимит","Book raises cap only"));
 }
 let cheapUsed=false;
 for(const {t,owner,row,wait:short} of s.masters){
   const x=row||short;if(!x)continue;
   if(row&&t.cheap&&cheapUsed)continue;
   if(row&&t.cheap)cheapUsed=true;
   const cur=t.currencies[x.r.currency];
   const gain=x.end?Object.entries({damage:tr("Урон","Damage"),acc:tr("Меткость","Accuracy"),yield:tr("Добыча","Loot")}).filter(([k])=>Math.abs(x.end[k]/x.start[k]-1)>.0001).map(([k,label])=>label+" "+delta(100,100*x.end[k]/x.start[k])+"%").join(" · "):"";
   add(row?now:wait,x.r.icon,link("masterclass/"+t.k,systems[t.k]),esc(owner.name)+" · "+both(x.r.name)+" "+x.from+" → "+x.to,
     (row?"":tr("Не хватает ","Short "))+fmt(row?x.price:x.price-x.money)+" "+cur.name,gain||both(x.r.desc).replaceAll("{",fmt(x.after)).replaceAll("}",fmt(1+x.after/100)).replaceAll("$","…"),approx,true);
 }
 for(const st of (s.stars||[]).slice(0,2)){
   add(now,"/stars",link("stars","Star Chart"),esc(st.id+" · "+st.map),st.eligible.map(c=>esc(c.name)).join(", "),
      tr(st.k==="skill"?"Зайди на карту":"Нажми на звезду",st.k==="skill"?"Enter map":"Click star")+" · +"+st.pts+" ★",esc(tr(st.req,st.req_en)));
 }
 if(s.lab){
   const a=s.lab;
   add(later,"/lab",link("lab",tr("Лаборатория","Lab")),esc(a.name)+" · "+a.l+" → "+(a.l+5),
     tr("Если не хватает длины связи","If line width limits your layout"),
     tr("Длина связи ","Line width ")+change(Math.floor((50+2*a.l)*a.mult),Math.floor((60+2*a.l)*a.mult)),approx);
 }
 if(s.fleet?.changes.length){
   const f=s.fleet;
   add(now,"/sailing",link("sail/plan",tr("Мореплавание","Sailing")),tr("Переназначить корабли","Reassign boats")+" · "+f.changes.length,
    tr("Потери прогресса ≈ ","Lost progress ≈ ")+fmt(f.loss)+tr(" ч суммарно"," h total"),
    "+"+(Number.isFinite(f.gain)?fmt(f.gain)+"%":tr("с нуля","from zero"))+tr(" к ожидаемому числу ступеней артефактов за 8 ч"," expected artifact tier gains in 8 h"),
    tr("Авто · порог 5% · проверь маршруты","Auto · 5% threshold · check routes"));
 }
 if(s.swap){
   const x=s.swap,loc=a=>a.i<0?tr("Запас","Storage")+" #"+(a.j+1):esc(D.territories[a.i])+" #"+(a.j+1);
   add(now,"/cooking",link("cook/pets",tr("Добыча специй","Foraging")),loc(x.a)+" ↔ "+loc(x.b),tr("Один обмен без потерь на других картах","One swap without losses elsewhere"),
     x.before.map((v,i)=>v!==x.after[i]?esc(D.territories[i])+" "+change(v,x.after[i]):"").filter(Boolean).join(" · "),approx);
 }
 for(const x of s.kitchens.slice(0,3)){
   const spice=D.food.spices[x.k*2];
   add(now,"/cooking",link("cook/kitchens",tr("Кулинария","Cooking")),tr("Скорость кухни №","Kitchen speed #")+(x.k+1)+" · "+x.level+" → "+(x.level+x.count),
     fmt(x.spent)+" "+esc(tr(spice.ru,spice.en)),"+"+fmt(x.gain)+tr("% к скорости этой кухни","% speed for this kitchen"),approx);
 }
 if(s.lib?.built&&s.lib.progress<1000)add(wait,"/library",link("library","Checkout Takeout"),s.lib.progress+" / 1000",tr("Получай книги в библиотеке","Check out books"),tr("+5 к максимуму книг","+5 to book cap"),exact);
 for(const a of s.slab)if(!a.tier)add(later,"/sailing",link("sail/plan","Sailing"),esc(D.sea.arts[a.id].name),a.id===18?"Toxic Bay Inc":"Candied Island","+"+fmt(a.base)+(a.id===18?"% Divinity":"% Bits"),tr("База за предметы Slab","Base Slab effect"));
 for(const t of s.stamps)add(later,t.icon,"W1 · Stamps",esc(t.name)+" · Lv "+t.level,t.max<=t.level?tr("Для лимита — ","Cap material · ")+esc(t.material):tr("Монеты","Coins"),t.i===19?tr("Скорость выдачи книг","Book speed"):tr("Дополнительные очки талантов","More talent points"),tr("Цена зависит от скидок","Price depends on discounts"));
 const goals={8:"Class EXP",9:tr("Шанс двойной прокачки","Double level chance"),11:tr("Размер пробы","Sample size"),13:tr("Скорость выдачи книг","Checkout speed"),17:tr("Кухни за блюдо Lv 11+","Kitchens per Lv 11+ meal"),21:"Divinity",22:"Gaming"};
 for(const b of s.bubbles)add(later,b.icon,"W2 · Alchemy",esc(b.name)+" "+b.level+" → "+(b.level+10),tr("10 уровней · жёлтый котёл","10 levels · yellow cauldron"),goals[b.i]+" "+(b.type==="decayMulti"?"×":"")+change(b.now,b.next)+(b.type==="decayMulti"?"":"%"),tr("База до усилителей","Before multipliers"));
 return `<section class="card"><small>${tr("Сначала общие очки и пороги талантов, затем покупки и маршруты. В каждом разделе показаны первые шаги. После изменений обнови JSON. Цели на будущее не списывают ресурсы.","Shared points and talent thresholds come first, followed by purchases and routes. Refresh the save after the first steps. Future goals do not spend resources.")}</small>
 ${[now,wait,later].map((list,i)=>`<h2>${tr(["Доступно сейчас","Накопление","Долгие цели"],["Available now","Save up","Long-term goals"])[i]} · ${list.length}</h2><div>${list.join("")||"—"}</div>`).join("")}</section>`;
}
function compare(){
 const a=o.old,stats={lab:"Lab Lv",stars:"Star Chart ★",flurbo:"Flurbo · Talent Pts",level:tr("Уровни персонажей","Character levels"),stamps:"Stamps",alchemy:"Alchemy",meals:"Meals",kitchen:tr("Уровни кухонь","Kitchen levels"),slab:"Slab",artifacts:tr("Ступени артефактов","Artifact tiers"),books:tr("Выдачи","Checkouts"),maxBook:tr("Максимум книги","Book cap"),checkout:"Checkout Takeout",merit5:"Merit W5 · T4",merit6:"Merit W6 · T5",tree0:systems[0],tree1:systems[1],tree2:systems[2],tree3:systems[3]};
 const rows=[];
 const put=(name,v,w)=>{if(v!=null&&w!=null)rows.push([name,fmt(v),fmt(w),delta(v,w)])};
 if(a){
   for(const [k,name] of Object.entries(stats))put(name,a.metrics[k],s.metrics[k]);
   for(const c of s.chars){
     const old=a.chars.find(x=>x.name===c.name);
     if(!old)continue;
     put(esc(c.name),old.lv[0],c.lv[0]);
     for(let pid=0;pid<2;pid++){
       const p=old.points[old.active^pid],q=c.points[c.active^pid];
       if(!p.length||!q.length)continue;
       for(const id of Object.keys(D.talents))if((+p[id]||0)!==(+q[id]||0))
         put(esc(c.name)+" · P"+(pid+1)+" · "+title(D.talents[id]),+p[id]||0,+q[id]||0);
     }
   }
   for(const [i,t] of (s.artifacts||[]).entries())if(a.artifacts?.[i]!=null&&a.artifacts[i]!==t)put(esc(D.sea.arts[i]?.name||"#"+i),a.artifacts[i],t);
 }
 const mismatch=a&&a.chars.length&&s.chars.length&&!s.chars.some(c=>a.chars.some(x=>x.name===c.name));
 return `<section class="card"><h2>${tr("Сравнение с текущим профилем","Compare against current profile")}</h2>
 <label class="file">${tr("Открыть предыдущий JSON","Load previous JSON")}<input type="file" id="previous" accept=".json,.txt"></label>
 <textarea id="past" placeholder="${tr("Или вставь старый JSON","Or paste an older save")}"></textarea>
 <div class="row-in"><button id="compare">${tr("Сравнить","Compare")}</button><button id="clear">${tr("Очистить","Clear")}</button></div>
 ${o.bad?tr("Проверь старый JSON","Check previous JSON"):""}
 ${mismatch?tr("Имена персонажей не совпадают.","Character names do not match."):a?listTable([tr("Показатель","Metric"),tr("Было","Old"),tr("Сейчас","Current"),"Δ"],rows):""}
 <small>${tr("Предыдущее сохранение используется только в этой вкладке. Суммы уровней считаются по общим разделам. Снижение запаса может означать покупку.","Previous save stays in this tab only. Totals compare available systems. A lower balance can reflect a purchase.")}</small></section>`;
}
function panel(){
 return `<section class="card"><div class="cards">
 ${tile(tr("Сумма уровней классов","Total class levels"),fmt(s.metrics.level||0))}
 ${tile(tr("Персонажи","Characters"),s.chars.length)}
 ${tile(tr("Merit · вкладка 5","Merit · tab 5"),"+"+pt(s.merits.find(x=>x.world===6)?.gain||0))}
 ${tile(tr("Предметы Slab","Slab items"),s.metrics.slab??"—")}</div>
 <nav class="row-in">${tr(["План аккаунта","Таланты и переносы","Сравнить JSON","Полные сборки"],["Account plan","Talent transfers","Compare saves","Full builds"]).map((n,i)=>button(n,"tab",i,tab===i)).join("")}</nav>
 ${s.warnings.length?`<span class="warn">${tr("Недостаточно данных","Unavailable")} · ${s.warnings.join(", ")}</span>`:""}
 ${s.slab.length?`<details><summary>Slab · ${s.slab.map(x=>esc(D.sea.arts[x.id].name)+" Lv "+x.tier).join(" · ")}</summary>
 ${s.slab.map(x=>`<p>${esc(D.sea.arts[x.id].name)} · Lv ${x.tier} · +${fmt(x.bonus)}${x.id===18?"% Divinity":"% Bits"}</p>`).join("")}
 <small>${tr("Базовые бонусы за полные десятки свыше 500, без усилителей. При расхождении после находки перезайди в игру.","Base bonuses per full ten above 500, before multipliers. If the game shows stale values after a find, log back in.")}</small></details>`:""}
 </section>${[dashboard,talentPanel,compare,buildPanel][tab]()}`;
}
function render(){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-lang]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.lang===lang));
  $("#nick").placeholder=tr("Имя персонажа","Character name");$("#save").placeholder=tr("Вставь JSON сохранения","Paste save JSON");
  $("#go").textContent=tr("Загрузить JSON","Load JSON");$("#forget").textContent=tr("Сбросить профиль","Forget profile");
  $("#fileText").textContent=tr("Открыть файл","Open file");
  if(!s){
    $("#main").innerHTML=`<section class="card hero"><div><h2>${tr("Развитие аккаунта","Account Advisor")}</h2><p class="${error?"bad":"muted"}">${loading?tr("Загрузка…","Loading…"):error?tr("Не удалось прочитать профиль. Проверь JSON и данные профиля.","Could not load profile. Check JSON and talent data."):tr("Загрузи профиль, чтобы составить порядок улучшений.","Load a profile to plan account upgrades.")}</p></div></section>`;return;
  }

  $("#main").innerHTML=panel();
}
window.refreshToolbox=text=>{
  const next=Advisor.read(text);
  if(!s){s=next;restoreSettings();error=loading=false;render();return}
  if(!next.chars.some(c=>c.i===o.char))o.char=next.chars[0]?.i??0;
  s=next;
  render();
};
function load(text,nick=""){
  request++;error=false;loading=false;s=null;o={};tab=0;
  try{s=Advisor.read(text);restoreSettings()}catch{error=true}
  if(s){
    store.set("src",nick?"nick":"raw");store.set("nick",nick||null);store.set("save",nick?null:text);
  }
  render();
}
async function loadNick(name){
  if(!name)return;
  const n=++request;s=null;o={};error=false;loading=true;$("#nick").value=name;render();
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
  request++;loading=error=false;s=null;o={};$("#nick").value=$("#save").value="";
  ["src","nick","save"].forEach(k=>store.set(k,null));history.replaceState(null,"",location.pathname);render();
};



function previous(text){
  try{o.old=Advisor.read(text);o.bad=false}catch{o.old=null;o.bad=true}
  render();
}
$("#main").onchange=async({target:t})=>{
  if(t.id==="cardFocus"||t.id==="cardJob"){
    if(t.id==="cardFocus")o.cardGoals[o.mode]=+t.value;
    else o.cardJobs[o.char]=+t.value;
    return render();
  }
  if(t.dataset.budget!=null){
    const map=o.budgets[o.char]??={};
    if(t.value==="")delete map[t.dataset.budget];
    else map[t.dataset.budget]=Math.min(99999,Math.max(0,Math.floor(+t.value)));
    return render();
  }
  if(t.id==="previous"){
    const id=request;if(!t.files[0])return;
    const text=await t.files[0].text();
    if(id===request)previous(text);
    return;
  }
  if(t.tagName==="SELECT")o[t.id]=+t.value;
  else if(t.id==="spare")o.spare=Math.min(5000,Math.max(0,Math.floor(+t.value)));
  else return;
  if(["char","preset"].includes(t.id))o.pins.clear();
  if(["char","preset","goal"].includes(t.id))o.focus=-1;
  if(t.id!=="spare")o.spare=0;
  render();
};
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const d=b.dataset;
  if(d.lang){lang=d.lang;store.set("lang",lang)}
  else if(d.forsaken)o.forsaken[o.char]=!o.forsaken[o.char];
  else if(d.exportsigns)return exportSigns();
  else if(d.exportcards)return exportCards();
  else if(d.exportbuilds)return exportBuilds();
  else if(d.resetbase!=null)delete o.budgets[o.char][d.resetbase];
  else if(d.mode!=null)o.mode=+d.mode;
  else if(d.minimum)o.minimum=!o.minimum;
  else if(d.changed)o.changed=!o.changed;
  else if(d.tab!=null)tab=+d.tab;
  else if(d.char!=null){tab=1;o={...defaults(),char:+d.char,old:o.old,forsaken:o.forsaken,cardGoals:o.cardGoals,cardJobs:o.cardJobs,minimum:o.minimum,budgets:o.budgets}}
  else if(d.pin!=null){
    const i=+d.pin;
    if(!o.pins.delete(i))o.pins.add(i);
  }
  else if(b.id==="compare")return previous($("#past").value);
  else if(b.id==="clear"){o.old=null;o.bad=false}
  else return;
  render();
  if(d.char!=null||d.tab!=null)$("nav").scrollIntoView({block:"start"});
});

function restoreSettings(){
  o=defaults();
  if(!window.ToolPrefs)return;
  const saved=ToolPrefs.read("account");
  if(Number.isInteger(saved.tab)&&saved.tab>=0&&saved.tab<4)tab=saved.tab;
  ToolPrefs.restore(o,saved.options);
  if(!s.chars.some(c=>c.i===o.char))o.char=s.chars[0]?.i??0;
}
const saveSettings=window.ToolPrefs?.watch("account",input=>{
  if(!s)return null;
  const options={...o};
  delete options.old;delete options.bad;options.pins=[...o.pins];
  if(input&&typeof o[input.id]==="number")options[input.id]=+input.value;
  if(input?.dataset.budget!=null)options.budgets={...o.budgets,[o.char]:{...o.budgets[o.char],[input.dataset.budget]:+input.value}};
  return {tab,options};
});
render();
if(location.hash.length>1)loadNick(decodeURIComponent(location.hash.slice(1)));
else if(window===window.top){
  if(store.get("src")==="nick")loadNick(store.get("nick"));
  else if(store.get("save"))load(store.get("save"));
}
