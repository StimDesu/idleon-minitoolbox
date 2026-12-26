const overlayArchive="../overlay/overlay.zip?v=cog4";

// The guide only needs sprites, slot indices and base stats for moved cogs and reference slots. No profile, player names or auth.
function cogOverlayCode(inventory, steps, save={}) {
  const icons = [""];
  const cells = Array.from({length:228}, (_, key) => {
    if (key >= 96 && key < 108) return 0;
    const icon = (inventory.cogs[key] || inventory.smallCogs?.[key])?.icon;
    if (inventory.cogs[key]?.isPlayer || icon?.type === "hat" || icon?.type === "head") return -1;
    const name = /^icons\/cogs\/(\w+)\.png$/.exec(icon?.path)?.[1];
    if (!name) return 0;
    if (!icons.includes(name)) icons.push(name);
    return icons.indexOf(name);
  });
  const moves = [], staged = cells.slice();
  function swap(a,b) {
    if ((a < 96 && b >= 108 && staged[a] === -1) || (b < 96 && a >= 108 && staged[b] === -1))
      throw Error("player");
    moves.push([a,b]);
    [staged[a],staged[b]]=[staged[b],staged[a]];
  }
  for (const {keyFrom:a,keyTo:b} of steps) {
    if (![a,b].every(i => Number.isInteger(i) && (i >= 0 && i < 96 || i >= 108 && i < 228)) || a === b)
      throw Error("slot");
    // Only one shelf page is visible. Use an occupied board slot as a temporary buffer.
    if (a >= 108 && b >= 108 && Math.floor((a-108)/15) !== Math.floor((b-108)/15)) {
      const pivot = staged.findIndex((v,i) => i < 96 && v > 0 && !inventory.cogs[i]?.fixed);
      if (pivot < 0) throw Error("buffer");
      // A player from the shelf must not serve as the temporary buffer.
      if (staged[a]===-1 || staged[b]===-1) throw Error("player");
      swap(a,pivot); swap(b,pivot); swap(a,pivot);
    } else swap(a,b);
  }
  // Anonymous rank in CogOrder stays fixed when a player moves or gets boosted.
  const order=typeof save.CogO==="string"?JSON.parse(save.CogO):save.CogO||[];
  const players=order.slice(0,228).filter(v=>typeof v==="string"&&v.startsWith("Player_")).sort();
  const stats = {};
  // A few untouched cogs identify the original board even after the first swap.
  const keys = new Set(moves.flat());
  let anchors = 0;
  for (let i=0; i<96 && anchors<16; i++) {
    const cog = inventory.cogs[i];
    if (!keys.has(i) && cog && !cog.isPlayer && (cog.buildRate || cog.flaggy || cog.expBonus)) {
      keys.add(i);
      anchors++;
    }
  }
  for (const key of keys) {
    const cog = inventory.cogs[key];
    const rank=players.indexOf(order[key])+1;
    if (rank && cells[key]===-1) stats[key]=[rank,0,0];
    else if (cog && !cog.isPlayer) stats[key] = [cog.buildRate, cog.flaggy, cog.expBonus].map(v=>Number(v)||0);
  }
  return "COG1." + btoa(JSON.stringify([icons,cells,moves,stats]));
}

function mountCogOverlay(boardElem){
  const overlayBox=document.createElement("div");
  overlayBox.id="cog-overlay";
  overlayBox.style.cssText="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:10px 0";
  boardElem.appendChild(overlayBox);
  return function renderOverlay(inventory,optimalSteps,lang,save){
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
      (ru?"Вставь код в оверлей до первого обмена. При изменении доски пересчитай план.":"Paste into the overlay before the first swap. Recalculate if the board changes.");
    copy.onclick=async()=>{
      let code;
      try{code=cogOverlayCode(inventory,optimalSteps,save)}
      catch{note.textContent=ru?"В плане есть неподдерживаемые ячейки.":"Unsupported slots in plan.";return}
      await copyOverlayCode(code,note,copy,ru);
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

async function copyOverlayCode(code,note,copy,ru){
  try{
    await navigator.clipboard.writeText(code);
    note.textContent=ru?`Код скопирован. Открой Start.cmd → Вставить код.`:
      `Copied. Open Start.cmd → Paste code.`;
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
    document.getElementById("overlay-copy"),ru);
}
