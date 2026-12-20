// Review the actual shelf after replaying the guide, including limited solutions.
// No inventory changes are written back to the solver or to the save.
function reviewShelf(original, save, steps, reserve=2) {
  const inv=original.clone();
  for(const s of steps) inv.move(s.keyFrom,s.keyTo);
  const codes=JSON.parse(save.CogO), stats=JSON.parse(save.CogM);
  const base=inv.score, entries=[];
  const fields=["buildRate","expBonus","flaggy"];
  const metrics=["buildRate","playerXp","flaggy","flagSpeed"];
  for(let key=108;key<228;key++){
    const c=inv.cogs[key] || original.smallCogs[key];
    const id=c?.initialKey ?? key;
    const code=codes[id];
    if(!c && (!code || code==="Blank" || stats[key])) continue;
    const row={key,c,kind:"keep",reason:"special"};
    entries.push(row);
    // Unknown properties, special types, directional bonuses and pinned cogs
    // are never suggested for disposal, even if they lose on the current board.
    if(!c || c.isPlayer || c.fixed || c.blocked || !/^Cog[0-3](A00|A[0-4]|B[0-4])$/.test(code)
        || c.boostRadius || !stats[id] || Object.keys(stats[id]).some(k=>!["a","c","d","k"].includes(k))
        || fields.some(f=>c[f]!=null && (!Number.isFinite(c[f]) || c[f]<0))) continue;
    row.kind="check";
    row.reason="mix";
    row.gains=metrics.map(()=>0);
    for(const slot of inv.availableSlotKeys){
      const other=inv.get(slot);
      if(other?.isPlayer || other?.fixed || other?.blocked) continue;
      inv.move(key,slot);
      const score=inv.score;
      inv.move(key,slot);
      metrics.forEach((f,i)=>{
        if(score[f]>base[f]) row.gains[i]=Math.max(row.gains[i],base[f]>0?score[f]/base[f]-1:Infinity);
      });
    }
    const gain=Math.max(...row.gains);
    row.gain=gain;
    row.metric=row.gains.indexOf(gain);
    if(gain>=.005){row.kind="keep";row.reason="gain"}
  }
  const ordinary=entries.filter(r=>r.gains);
  for(const field of fields){
    const sorted=ordinary.filter(r=>r.c[field]>0).sort((a,b)=>b.c[field]-a.c[field]);
    for(const row of sorted.slice(0,reserve)){
      row.kind="keep";row.reason="reserve";
    }
  }
  // Require real, retained substitutes in the shelf. Do not count board pieces
  // or other disposal candidates as substitutes.
  for(const row of ordinary){
    if(row.kind==="keep") continue;
    row.alternatives=ordinary.filter(r=>r.kind==="keep" &&
      fields.every(f=>(r.c[f]||0)>=(row.c[f]||0)));
    if(row.alternatives.length>=reserve){
      row.kind="weak";row.reason="covered";
    }
  }
  return entries;
}

function renderShelf(original,save,steps){
  const root=document.getElementById("shelfReview");
  const tr=(ru,en)=>LANG==="ru"?ru:en;
  const summary=root.querySelector("summary"), body=root.querySelector(".shelf-body");
  const reserve=root.querySelector("select")?.value||"2";
  const filter=root.querySelector("#shelfOnly")?.checked||false;
  const names={keep:tr("Оставить","Keep"),check:tr("Сравнить","Review"),weak:tr("На разбор","Surplus")};
  const loc=k=>[Math.floor((k-108)/15)+1,Math.floor((k-108)%15/3)+1,(k-108)%3+1].join("·");
  const metrics=[tr("стройка","build"),"EXP",tr("флажки","flaggy"),tr("скорость флагов","flag speed")];
  const pct=v=>Number.isFinite(v)?"+"+(100*v).toFixed(2)+"%":tr("с нуля","from zero");
  function paint(){
    const n=Number(body.querySelector("select").value);
    const rows=reviewShelf(original,save,steps,n);
    const count=k=>rows.filter(r=>r.kind===k).length;
    const stage=steps.length?tr("После всех обменов","After all swaps"):tr("По сохранению","Saved layout");
    summary.textContent=tr("Разбор шкафа","Shelf review")+" · "+stage+" · "+Object.keys(names).map(k=>names[k]+" "+count(k)).join(" / ");
    const list=body.querySelector(".shelf-list");
    list.replaceChildren();
    for(const r of rows){
      if(body.querySelector("#shelfOnly").checked && r.kind!=="weak") continue;
      const item=document.createElement("div");
      item.className="shelf-item "+r.kind;
      const cog=r.c;
      const tip=cog?BoardRenderer.tooltip(cog):"";
      const reason={
        special:tr("Особая, направленная или неизвестная","Special, directional or unknown"),
        reserve:tr("В числе лучших по одной из характеристик","Top reserve for a stat"),
        gain:tr("Даёт заметный прирост","Meaningful gain"),
        mix:tr("Мало равноценных замен","Few equivalent alternatives"),
        covered:tr("Не хуже по всем статам","Equal or better in every stat")+" · "+(r.alternatives||[]).slice(0,n).map(x=>loc(x.key)).join(", ")
      }[r.reason];
      const icon=document.createElement("img");
      icon.src=cog?.icon?.path||"assets/cog_blank.png";
      icon.alt="";
      const info=document.createElement("div");
      const title=document.createElement("b");
      title.textContent=loc(r.key)+"   "+names[r.kind];
      const detail=document.createElement("div");
      detail.textContent=tip.split("\n").join(" · ");
      const note=document.createElement("div");
      note.textContent=reason+(r.gain?" · "+tr("лучший обмен","best swap")+" "+metrics[r.metric]+" "+pct(r.gain):"");
      info.append(title,detail,note);
      item.append(icon,info);
      list.append(item);
    }
    if(!list.children.length) list.textContent=tr("Подходящих шестерёнок нет.","No matching cogs.");
  }
  body.innerHTML=`<p>${steps.length?tr("Сначала выполни все шаги. Если менял порядок, загрузи свежий сейв.","Finish all steps first. Reload the save if you changed the order."):""}
    ${tr("Координаты — страница · ряд · столбец. Сверяй характеристики перед удалением.","Coordinates are page · row · column. Check the stats before discarding.")}</p>
    <label>${tr("Запас лучших на каждый стат","Top spares per stat")} <select><option>1</option><option>2</option><option>3</option><option>5</option></select></label>
    <label><input id="shelfOnly" type="checkbox"> ${tr("Только на разбор","Surplus only")}</label>
    <p>${tr("На разбор попадают обычные шестерни, если в запасе хватает не худших замен и ни один обмен не даёт 0,5% по стройке, опыту или флагам. Это оценка для этой доски. Другая расстановка может изменить результат.","Surplus means enough retained alternatives match all stats and no single swap gains 0.5% in build, EXP or flags. This estimate depends on the layout.")}</p>
    <div class="shelf-list"></div>`;
  body.querySelector("select").value=reserve;
  body.querySelector("#shelfOnly").checked=filter;
  body.onchange=paint;
  paint();
}
