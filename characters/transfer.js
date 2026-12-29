// Only send final craft targets. The anvil planner owns the recursive recipe expansion.
const GearTransfer=(()=>{
  function pack(rows,player) {
    return rows.filter(r=>player===undefined || r.player.index===player).map(r=>({
      player:r.player.index,slot:r.slot,
      craft:r.plan ? r.item.id : null,
      wear:r.plan?.usesWorn ? r.current.id : null,
      reserved:r.item.source && !r.item.modified ? r.item.id : null
    }));
  }
  // Standalone tools use the new same-origin tab's opener for a one-time handoff.
  // The save stays in memory and is never placed in the address or in storage.
  const pending=new WeakMap();
  function take(tab){
    const request=pending.get(tab);
    pending.delete(tab);
    return request;
  }
  function mount(container,context,result){
    const totals=container.querySelector(".gear-totals");
    if(!totals || !result.rows.some(r=>r.plan))return;
    const t=(ru,en)=>context.lang==="ru"?ru:en;
    const bar=document.createElement("div");
    bar.className="row";
    const note=document.createElement("small");
    note.className="muted";
    note.setAttribute("role","status");
    note.textContent=t("Выберите персонажей вверху. Ручной план сохранится.",
      "Select characters above. Your manual crafts will be kept.");
    const label=document.createElement("label");
    label.className="gear-toggle";
    const keep=document.createElement("input");
    keep.type="checkbox";
    keep.checked=container.dataset.keepCraft==="1";
    keep.onchange=()=>{container.dataset.keepCraft=keep.checked?"1":"0"};
    label.append(keep,t("Сохранить прежние рекомендации для других слотов",
      "Keep previous suggestions for other slots"));
    function button(player) {
      const batch=player===undefined;
      const slots=pack(result.rows,player);
      const count=slots.filter(r=>r.craft).length;
      const b=document.createElement("button");
      b.type="button";
      b.dataset.craftFor=batch?"selected":player;
      if(batch)b.className="primary";
      b.textContent=(batch?t("В план крафта для выбранных","Plan crafts for selected"):t("В план крафта","Plan crafts"))+" · "+count;
      if(!batch)b.setAttribute("aria-label",b.textContent+" · "+context.players.find(p=>p.index===player).name);
      b.onclick=event=>{
        event.preventDefault();
        event.stopPropagation();
        const request={slots,profile:ToolboxProfile.key(context.save),keep:keep.checked};
        if(window.parent!==window && typeof window.parent.openGearCraft==="function") {
          if(window.parent.openGearCraft(window,request))return;
          note.textContent=t("Профиль обновился. Пересчитайте план.","The profile changed. Refresh the plan.");
        }else{
          const tab=window.open("../craft/?from=characters","_blank");
          if(tab){
            pending.set(tab,{request,save:context.save,lang:context.lang});
            return;
          }
          note.textContent=t("Разрешите открыть вкладку планировщика.","Allow the planner to open in a new tab.");
        }
        note.className="bad";
        note.scrollIntoView({block:"nearest"});
      };
      return b;
    }
    bar.append(button(),label,note);
    totals.after(bar);
    for(const i of new Set(result.rows.filter(r=>r.plan).map(r=>r.player.index))){
      container.querySelector('.gear-player[data-id="p'+i+'"] > summary')?.append(button(i));
    }
  }
  return {pack,mount,take};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=GearTransfer;
else window.GearTransfer=GearTransfer;
