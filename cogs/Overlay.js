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

if (typeof module !== "undefined") module.exports = cogOverlayCode;
