const overlayArchive="../overlay/overlay.zip?v=lab1";

// The guide only needs sprites, slot indices and base stats for moved cogs. No profile, player names or auth.
function cogOverlayCode(inventory, steps) {
  const icons = [""];
  const cells = Array.from({length:228}, (_, key) => {
    if (key >= 96 && key < 108) return 0;
    const icon = (inventory.cogs[key] || inventory.smallCogs?.[key])?.icon;
    if (icon?.type === "hat" || icon?.type === "head") return -1;
    const name = /^icons\/cogs\/(\w+)\.png$/.exec(icon?.path)?.[1];
    if (!name) return 0;
    if (!icons.includes(name)) icons.push(name);
    return icons.indexOf(name);
  });
  const moves = [];
  for (const {keyFrom:a,keyTo:b} of steps) {
    if (![a,b].every(i => Number.isInteger(i) && (i >= 0 && i < 96 || i >= 108 && i < 228)) || a === b)
      throw Error("slot");
    // Only one shelf page is visible. Use an occupied board slot as a temporary buffer.
    if (a >= 108 && b >= 108 && Math.floor((a-108)/15) !== Math.floor((b-108)/15)) {
      const pivot = cells.findIndex((v,i) => i < 96 && v > 0 && !inventory.cogs[i].fixed);
      if (pivot < 0) throw Error("buffer");
      moves.push([a,pivot],[b,pivot],[a,pivot]);
    } else moves.push([a,b]);
  }
  const stats = {};
  for (const key of new Set(moves.flat())) {
    const cog = inventory.cogs[key];
    if (cog && !cog.isPlayer) stats[key] = [cog.buildRate, cog.flaggy, cog.expBonus].map(v=>Number(v)||0);
  }
  return "COG1." + btoa(JSON.stringify([icons,cells,moves,stats]));
}

function mountCogOverlay(boardElem){
  const overlayBox=document.createElement("div");
  overlayBox.id="cog-overlay";
  overlayBox.style.cssText="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:10px 0";
  boardElem.appendChild(overlayBox);
  return function renderOverlay(inventory,optimalSteps,lang){
    const ru=lang==="ru";
    overlayBox.replaceChildren();
    const download=document.createElement("a");
    download.href=overlayArchive;
    download.download="IdleOn-Overlay.zip";
    download.textContent=ru?"Вспомогательный оверлей · Windows":"Companion overlay · Windows";
    const copy=document.createElement("button");
    copy.className="guide-btn";
    copy.textContent=ru?"Скопировать код оверлея":"Copy overlay code";
    copy.disabled=!optimalSteps?.length;
    const note=document.createElement("small");
    note.textContent=copy.disabled?(ru?"Сначала рассчитай перестановки.":"Solve a board with swaps first."):
      (ru?"Вставь код в режим «Шестерёнки» до первого обмена. При изменении доски пересчитай план.":"Paste into Cogs before the first swap. Recalculate if the board changes.");
    copy.onclick=async()=>{
      let code;
      try{code=cogOverlayCode(inventory,optimalSteps)}
      catch{note.textContent=ru?"В плане есть неподдерживаемые ячейки.":"Unsupported slots in plan.";return}
      await copyOverlayCode(code,note,copy,ru,ru?"Шестерёнки":"Cogs");
    };
    overlayBox.append(copy,download,note);
  }
}

function overlayPlan(r,characters) {
  return {format:'idleon-lab-route-v1',steps:r.positions.map(p=>{
    const player=characters[p.characterId], old=player.current;
    return {slot:p.characterId+1,name:player.name,start:old?[Math.round(old.x),Math.round(old.y)]:null,end:[p.x,p.y]};
  })};
}

function downloadLabPlan(route,characters){
  if(!route?.validation.valid||!route.positions.length)return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(overlayPlan(route,characters))],{type:'application/json'}));
  link.download='idleon-lab-route.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}

function labOverlayCode(route,characters){
  const bytes=new TextEncoder().encode(JSON.stringify(overlayPlan(route,characters)));
  return "LAB1."+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
}

async function copyOverlayCode(code,note,copy,ru,mode){
  try{
    await navigator.clipboard.writeText(code);
    note.textContent=ru?`Код скопирован. Открой Start.cmd → ${mode} → Вставить код.`:
      `Copied. Open Start.cmd → ${mode} → Paste code.`;
  }catch{
    const field=document.createElement("input");
    field.readOnly=true;
    field.value=code;
    field.setAttribute("aria-label",copy.textContent);
    note.replaceChildren(ru?"Скопируй вручную · Ctrl+C ":"Copy manually · Ctrl+C ",field);
    field.select();
  }
}

function copyLabPlan(route,characters,ru){
  if(!route?.validation.valid||!route.positions.length)return;
  return copyOverlayCode(labOverlayCode(route,characters),document.getElementById("overlay-note"),
    document.getElementById("overlay-copy"),ru,ru?"Лаборатория":"Lab");
}
