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
 ${plan.sections.map(section).join("")}`;
}
function exportBuilds(){
 const rows=[["Character","Class","Preset","Build","Tab","Slot","Talent","Talent RU","Current","Target","Change","Cap","Effective","Budget","Left","Base source"]];
 for(const c of s.chars)roles().forEach((role,i)=>{
   const plan=buildFor(c,i);
   for(const x of plan.sections)for(const r of x.rows)rows.push([c.name,D.classes[c.c],"P"+(plan.pid+1),role,(x.t===5?"★":"T")+r.page,r.slot,r.talent[0],r.talent[3]||r.talent[0],r.n,r.target,r.target-r.n,r.cap,r.after,x.base+x.linked,x.remaining,x.manual?"manual":x.minimum?"minimum":"estimate"]);
 });
 const cell=v=>typeof v==="number"?v:'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(row=>row.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
 a.download="IdleOn-builds.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
