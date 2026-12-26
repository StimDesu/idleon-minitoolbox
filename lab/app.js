const ASSET_ROOT = 'assets/idleon';
const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const layout = window.IDLEON_LAB_LAYOUT;
let characters = [{ name: t('char_n', 1), labLevel: 0, current: null, lineWidth: 50, imported: false }];
let acquiredJewels = new Set();
let importedLineCardBonus = 0;
let importedNodeRangeFlat = 0;
let targetModes = new Map((layout?.bonuses || []).map((entry) => [`b${entry.id}`, 'optional']));
const characterIcons = new Map();
let solving = false;
let route = null;
let statusTimer;
let solvedPlacement = null;   // the last calculated layout ("Back to the calculated route")
let dirtyWhileSolving = false;
const LAB_RU = window.IDLEON_LAB_RU || { b: {}, j: {} };
const nodeEntry = (key) => (key[0] === 'b' ? layout.bonuses : layout.jewels).find((e) => e.id === Number(key.slice(1)));
function nodeName(entry, type) {
  const ru = labLang === 'ru' && LAB_RU[type === 'bonus' ? 'b' : 'j'][entry.id];
  return (ru && ru.name) || entry.name;
}
// Game description: "}" is the bonus value, "{" a running total the page can't know (that part is dropped), "@" a line break.
function nodeDesc(entry, type) {
  const ru = labLang === 'ru' && LAB_RU[type === 'bonus' ? 'b' : 'j'][entry.id];
  const text = (ru && ru.desc) || entry.description || '';
  return text.split('@').map((s) => s.trim()).filter((s) => s && s !== '-' && !s.includes('{'))
    .map((s) => s.replace(/\}/g, entry.bonus ?? '')).join('\n');
}

let statusMsg = null;   // function returning the current status text (re-run on a language switch)
function showStatus(message, error = false) {
  const el = $('#status');
  statusMsg = typeof message === 'function' ? message : () => message;
  el.textContent = statusMsg();
  el.classList.toggle('error', error);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { el.textContent = ''; statusMsg = null; }, 9000);
}

function getArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') { try { return JSON.parse(value); } catch { return []; } }
  return [];
}

function unwrapSave(value) {
  let save = typeof value === 'string' ? JSON.parse(value.trim()) : value;
  if (save?.data && !save.Lab && !save.Lv0_0) save = { ...save.data, playerNames: save.playerNames || save.charNames || save.data.playerNames };
  return save;
}

function parseSave(value) {
  const save = unwrapSave(value);
  if (!save || typeof save !== 'object') throw new Error(t('e_json'));
  const names = Portraits.names(save);
  let lab = getArray(save.Lab);
  if (typeof save.Lab === 'string') lab = getArray(save.Lab);
  const gemShop = getArray(save.GemItemsPurchased);
  const tubeBonusSlots = Math.max(0, Number(gemShop[123]) || 0) * 2;
  const cards = save.Cards0 && typeof save.Cards0 === 'object' ? save.Cards0 : getArray(save.Cards0);
  const qty=Number(cards?.Crystal3)||0, opt=getArray(save.OptLacc);
  let cardLevel=qty>0?1:0;
  const maxStars=4+(getArray(save.Rift)[0]>=45)+(getArray(save.Spelunk)[0]?.[2]>=1);
  for(let j=0;j<maxStars;j++){
    if(qty>10*(j+1+Math.floor(j/3)+16*Math.floor(j/4)+100*Math.floor(j/5))**2)cardLevel=j+2;
  }
  if(String(opt[155]).split(',').includes('Crystal3'))cardLevel=Math.max(6,cardLevel);
  if(String(opt[603]).split(',').includes('Crystal3'))cardLevel=7;
  const meals=getArray(save.Meals)[0]||[];
  const lineCardBonus=2*(cardLevel+(+meals[11]||0)+(+meals[25]||0));
  const progress=getArray(save.Breeding)[23]?.[4]||0;
  let shiny=progress>0?1:0;
  while(shiny&&shiny<(getArray(save.Menagerie)[2]?.[11]>=1?30:20)&&progress>Math.floor((1+shiny**1.6)*1.7**shiny))shiny++;
  const linePct=shiny+(opt[89]>=150?20:0)+(+meals[40]||0);
  const taskLevels = getArray(save.TaskZZ2);
  const dream = getArray(save.Dream);
  const summon = getArray(save.Summon);
  const winRangeSummons = new Set(['slimeG', 'frogBIG', 'steak', 'ram', 'w5a4', 'w6b4', 'Pet10']);
  const winRangeCount = getArray(summon[1]).filter((name) => winRangeSummons.has(name)).length;
  const nodeRangeFlat = Math.max(0, Number(taskLevels[3]?.[4]) || 0) + (Number(dream[8]) || 0) + 3.5 * 0.3 * winRangeCount;
  const coords = getArray(lab[0]);
  const jewelFlags = getArray(lab[14]);
  let tubesUsed=0;
  const found = [];
  for (let i = 0; i < 30; i++) {
    const rawSkills = save[`Lv0_${i}`] ?? save[`Lv0${i}`];
    if (rawSkills == null) continue;
    const skills = getArray(rawSkills);
    const labLevel = Number(Array.isArray(skills) ? skills[12] : 0) || 0;
    const x = Number(coords[i * 2]);
    const y = Number(coords[i * 2 + 1]);
    const tube=save['AFKtarget_'+i]==='Laboratory' && tubesUsed++<tubeBonusSlots;
    found.push({
      slot:i,
      name: String(names[i] || t('char_n', i + 1)),
      labLevel,levelKnown:skills[12]!=null,
      current: Number.isFinite(x) && Number.isFinite(y) && !(x === 0 && y === 0) ? { x, y } : null,
      lineWidth: Math.floor((50 + 2 * labLevel) * (tube ? 1.3 : 1)),
      tubeBonus: tube ? 30 : 0,
      purple:Math.max(0,Number(getArray(save['SL_'+i])?.[535])||0),
      linePct:linePct+12*getArray(lab[1+i]).filter(x=>+x===6).length,
      lineWidthManual: false,
      imported: true,
      classId: Number(save[`CharacterClass_${i}`]) || 0,
      equipment: save[`EquipOrder_${i}`]
    });
  }
  if (!found.length) throw new Error(t('e_chars'));
  return { characters: found, jewelFlags, lineCardBonus, nodeRangeFlat };
}

let lastLabData="",labSearch=null,labVersion=0,customLayout=false;
const excludedSlots=new Set(),jewelOverrides=new Map();
let knownJewels=new Set();
window.refreshToolbox=async text=>{
  const version=++labVersion;
  if(labSearch)await labSearch;
  if(version!==labVersion)return;
  const repeat=!!solvedPlacement&&!customLayout;
  if(importSave(text,'raw JSON',true)&&repeat)await calculateRoute();
};
function importSave(value, source, refresh=false) {
  try {
    const parsed = parseSave(value);
    const signature=JSON.stringify(parsed);
    if(refresh&&lastLabData===signature)return false;
    const placement=refresh&&customLayout?currentPlacement():null;
    const previous=characters;
    if(refresh){
      const imported=new Map(previous.filter(c=>c.imported).map(c=>[c.slot,c]));
      parsed.characters=parsed.characters.filter(c=>!excludedSlots.has(c.slot));
      for(const c of parsed.characters){
        const old=imported.get(c.slot);
        if(!c.levelKnown&&old?.manualLevel){
          c.manualLevel=true;c.labLevel=old.labLevel;
          c.lineWidth=Math.floor((50+2*c.labLevel)*(1+c.tubeBonus/100));
        }
        if(old?.lineWidthManual){c.lineWidthManual=true;c.lineWidth=old.lineWidth}
      }
      parsed.characters.push(...previous.filter(c=>!c.imported));
    }else{
      excludedSlots.clear();jewelOverrides.clear();customLayout=false;
      const saved=ToolPrefs.read('lab');
      const slots=Array.isArray(saved.excluded)?saved.excluded:[];
      if(parsed.characters.some(c=>!slots.includes(c.slot))){
        for(const c of parsed.characters)if(slots.includes(c.slot))excludedSlots.add(c.slot);
        parsed.characters=parsed.characters.filter(c=>!excludedSlots.has(c.slot));
      }
      for(const c of parsed.characters){
        const values=saved.manual?.[c.slot];
        if(!c.levelKnown&&Number.isFinite(values?.level)){
          c.manualLevel=true;c.labLevel=values.level;
          c.lineWidth=Math.floor((50+2*c.labLevel)*(1+c.tubeBonus/100));
        }
        if(Number.isFinite(values?.width)){c.lineWidthManual=true;c.lineWidth=values.width}
      }
      for(const entry of layout.jewels){
        const value=saved.jewels?.[entry.id];
        if(typeof value==='boolean')jewelOverrides.set(entry.id,value);
      }
      targetModes=new Map(Object.entries(saved.modes||{}).filter(([,v])=>['optional','required','excluded'].includes(v)));
    }
    characters = parsed.characters;
    importedLineCardBonus = parsed.lineCardBonus;
    importedNodeRangeFlat = parsed.nodeRangeFlat;
    acquiredJewels = new Set(parsed.jewelFlags.flatMap((flag, index) => Number(flag) === 1 ? [index] : []));
    knownJewels=new Set(parsed.jewelFlags.flatMap((v,i)=>v==null?[]:[i]));
    for(const id of knownJewels)jewelOverrides.delete(id);
    for(const [id,on] of jewelOverrides)on?acquiredJewels.add(id):acquiredJewels.delete(id);
    const targets=[...layout.bonuses.map(entry=>'b'+entry.id),...[...acquiredJewels].map(id=>'j'+id)];
    targetModes=new Map(targets.map(key=>[key,targetModes.get(key)??'optional']));
    characterIcons.clear();
    renderCharacters();
    renderJewels();
    route = null; solvedPlacement = null;
    const points=placement?.flatMap(p=>{
      const old=previous[p.characterId];
      const id=characters.findIndex(c=>c===old||(old?.imported&&old.slot===c.slot));
      return id<0?[]:[{...p,characterId:id}];
    });
    showPlacement(points??placementFromCurrent(),true);
    $('#calc-hint').hidden = false;
    Portraits.ready.then(()=>{
      if(characters!==parsed.characters)return;
      for(const character of characters){
        const icon=Portraits.render(character);
        if(icon)characterIcons.set(character.name,icon);
      }
      if(route)drawRoute(lineWidths());
    });
    const coords = characters.filter((character) => character.current).length;
    showStatus(() => t('loaded', source === 'raw JSON' ? t('src_raw') : source, characters.length, coords, acquiredJewels.size));
    lastLabData=signature;
    return true;
  } catch (error) {
    if(refresh)throw error;
    showStatus(error.message, true);
  }
}

function fallbackCharacterMarkup(character,options){
  return Portraits.fallbackCharacterMarkup(character,options);
}

function renderCharacters() {
  $('#characters').innerHTML = characters.map((character, index) => {
    const pos = character.current ? `${Math.round(character.current.x)}, ${Math.round(character.current.y)}` : t('not_in_mf');
    return `<div class="char-row">
      <div class="char-name"><strong>${escapeHtml(character.name)}</strong><small>${character.imported ? t('from_raw') + (character.tubeBonus ? t('tube', character.tubeBonus) : '') : t('example')}</small></div>
      <label>${t('lab_lv')}<input data-character="${index}" data-key="labLevel" type="number" min="0" value="${character.labLevel}" ${character.levelKnown?"disabled":""}></label>
      <label title="${t('width_tip')}">${t('width')}<input data-character="${index}" data-key="lineWidth" type="number" min="0" value="${lineWidths(character.current)[index]}"></label>
      <div class="current-pos"><small>${t('now')}</small><span>${pos}</span></div>
      <button class="remove" data-remove="${index}" aria-label="${escapeHtml(t('remove', character.name))}">×</button>
    </div>`;
  }).join('');
  $('#characters').querySelectorAll('input').forEach((input) => input.addEventListener('input', () => {
    const character = characters[Number(input.dataset.character)];
    if (input.dataset.key === 'lineWidth') character.lineWidthManual = true;
    character[input.dataset.key] = Number(input.value) || 0;
    if (input.dataset.key === 'labLevel' && character.imported) {
      character.manualLevel=true;
      character.lineWidth = Math.floor((50 + 2 * character.labLevel) * (1 + (character.tubeBonus || 0) / 100));
      character.lineWidthManual = false;
      const widthInput = $('#characters').querySelector(`[data-character="${input.dataset.character}"][data-key="lineWidth"]`);
      if (widthInput) widthInput.value = lineWidths(character.current)[Number(input.dataset.character)];
    }
    markDirty();
  }));
  $('#characters').querySelectorAll('[data-remove]').forEach((button) => button.addEventListener('click', () => {
    if (characters.length <= 1 || solving) return;
    const idx = Number(button.dataset.remove);
    const points = currentPlacement().filter((p) => p.characterId !== idx).map((p) => ({ ...p, characterId: p.characterId > idx ? p.characterId - 1 : p.characterId }));
    if(characters[idx].imported)excludedSlots.add(characters[idx].slot);
    characters.splice(idx, 1);
    renderCharacters();
    solvedPlacement = null;
    showPlacement(points, true);
    $('#calc-hint').hidden = false;
  }));
}

function refreshAutoLineWidths() {
  characters.forEach((character, index) => {
    if (character.lineWidthManual) return;
    const input = $('#characters').querySelector(`[data-character="${index}"][data-key="lineWidth"]`);
    if (input) input.value = lineWidths(character.current)[index];
  });
}

const nodeImage = (entry,type) => `${ASSET_ROOT}/${type==='bonus'?'LabBonus':'ConsoleJwl'}${entry.id}.png`;
function renderJewels() {
  if (!layout) return;
  $('#jewel-controls').innerHTML = layout.jewels.map((jewel) => `<label class="jewel-toggle" data-node="j${jewel.id}">
    <input type="checkbox" data-jewel="${jewel.id}" ${knownJewels.has(jewel.id)?"disabled":""} ${acquiredJewels.has(jewel.id) ? 'checked' : ''}>
    <img alt="" src="${nodeImage(jewel,'jewel')}">
    <span>J${String(jewel.id).padStart(2, '0')} · ${escapeHtml(nodeName(jewel, 'jewel'))}</span></label>`).join('');
  $('#jewel-controls').querySelectorAll('[data-jewel]').forEach((input) => input.addEventListener('change', () => {
    const id = Number(input.dataset.jewel);
    jewelOverrides.set(id,input.checked);
    if (input.checked) { acquiredJewels.add(id); if (!targetModes.has(`j${id}`)) targetModes.set(`j${id}`, 'optional'); }
    else { acquiredJewels.delete(id); targetModes.delete(`j${id}`); }
    markDirty();
  }));
}

function gameDistance(a, b) {
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  return 0.9604339 * Math.max(dx, dy) + 0.397824735 * Math.min(dx, dy);
}

function gameRangePolygon(center, radius) {
  const axis = radius / 0.9604339;
  const diagonal = radius / (0.9604339 + 0.397824735);
  return [
    { x: center.x + axis, y: center.y }, { x: center.x + diagonal, y: center.y + diagonal },
    { x: center.x, y: center.y + axis }, { x: center.x - diagonal, y: center.y + diagonal },
    { x: center.x - axis, y: center.y }, { x: center.x - diagonal, y: center.y - diagonal },
    { x: center.x, y: center.y - axis }, { x: center.x + diagonal, y: center.y - diagonal }
  ];
}

function inLab(p){return p.x>=10&&p.x<=2071&&p.y>=85&&p.y<=440;}

function placementBlockers() {
  // The game draws each bonus tile from x/y - 38 with a second frame shifted
  // by +6 px; unlocked jewels are 68×68 and only exist when owned. A 2 px
  // clearance keeps clicks off the edge of the game's image hit area.
  const clearance = 2;
  return [
    ...layout.bonuses.map((node) => ({ key: `b${node.id}`, left: node.x - 38 - clearance, right: node.x + 38 + 6 + clearance, top: node.y - 38 - clearance, bottom: node.y + 38 + 6 + clearance })),
    ...layout.jewels.filter((node) => acquiredJewels.has(node.id)).map((node) => ({ key: `j${node.id}`, left: node.x - 34 - clearance, right: node.x + 34 + clearance, top: node.y - 34 - clearance, bottom: node.y + 34 + clearance }))
  ];
}

function isBlockedPlacement(point, blockers = placementBlockers()) {
  return blockers.some((box) => point.x > box.left && point.x < box.right && point.y > box.top && point.y < box.bottom);
}

function characterEdgeDistance(parent, child, childLineWidth) {
  // ActorEvents_548 connects an already-linked player to a new one by testing
  // the candidate/new player's own Dist(Player) value, not the parent's width.
  return childLineWidth - gameDistance(parent, child);
}

// Use learned levels as a lower bound. The source moves with the Bubo.
function purpleSource(points){
  let id=characters.length-1;
  while(id>=0&&!characters[id].purple)id--;
  return id<0?Infinity:(points?points.find(p=>p.characterId===id):characters[id].current)?.x??Infinity;
}
function lineWidths(site = null, purpleX = purpleSource()) {
  const lv=Math.max(0,...characters.map(c=>c.purple||0));
  const purple=site&&site.x>=purpleX?40*lv/(100+lv):0;
  const flat = (Number($('#linePx').value) || 0) + importedLineCardBonus;
  const percent = Number($('#linePct').value) || 0;
  const sapphire = layout.jewels[5];
  return characters.map((character) => {
    if (character.lineWidthManual) {
      let exact = Math.max(0, Number(character.lineWidth) || 0);
      if (acquiredJewels.has(5) && site) {
        const wasNear = character.current && gameDistance(character.current, sapphire) < 150;
        const willBeNear = gameDistance(site, sapphire) < 150;
        if (!wasNear && willBeNear) exact *= 1.25;
        if (wasNear && !willBeNear) exact /= 1.25;
      }
      return Math.floor(exact);
    }
    let base = 50 + 2 * (Number(character.labLevel) || 0);
    if (acquiredJewels.has(5) && site && gameDistance(site, sapphire) < 150) base *= 1.25;
    return Math.max(0, Math.floor((base + flat) * (1 + (percent + purple + (character.linePct || 0) + (character.tubeBonus || 0)) / 100)));
  });
}

function targetRanges(rangeMods) {
  const px = Number($('#rangePx').value) || 0;
  const pct = Number($('#rangePct').value) || 0;
  // Node activation uses Lab Dist Bonus/Gem from the game, independently of
  // character line width. Both are measured with DistanceEqn, but node radii
  // start at 80 (or 100 for the last three jewels) and include Lab range buffs.
  const range = (base, fixed = false) => fixed ? base : Math.floor(80 * (1 + (rangeMods.pct + pct) / 100) + rangeMods.px + importedNodeRangeFlat + px);
  const targets = layout.bonuses.map((entry) => ({ ...entry, type: 'bonus', key: `b${entry.id}`, eligible: true,
    mode: targetModes.get(`b${entry.id}`) || 'excluded', reach: range(entry.baseRange || 80, entry.id === 8 || entry.id === 13) }));
  layout.jewels.forEach((entry) => {
    const fixed = entry.id === 9 || entry.id === 19 || entry.id >= 21;
    const base = entry.id >= 21 ? 100 : 80;
    targets.push({ ...entry, type: 'jewel', key: `j${entry.id}`, eligible: acquiredJewels.has(entry.id),
      mode: targetModes.get(`j${entry.id}`) || 'excluded', reach: range(base, fixed) });
  });
  targets.forEach((target) => { target.safeReach = target.reach; });
  return targets;
}

function validateRoute(positions, targets) {
  const purpleX=purpleSource(positions);
  const errors = [], links = [], blockers = placementBlockers(), usedCharacters = new Set(), seenPositions = new Set();
  if (!positions.length && characters.length) errors.push(t('v_noprism'));
  positions.forEach((point, index) => {
    const key = `${point.x},${point.y}`;
    if (!inLab(point)) errors.push(t('v_outside', point.characterId + 1));
    if (isBlockedPlacement(point, blockers)) errors.push(t('v_blocked', point.characterId + 1));
    if (seenPositions.has(key)) errors.push(t('v_same', key));
    seenPositions.add(key);
    if (usedCharacters.has(point.characterId)) errors.push(t('v_twice', point.characterId + 1));
    usedCharacters.add(point.characterId);
    const childWidth = lineWidths(point,purpleX)[point.characterId] || 0;
    if (index > 0 && point.characterId < positions[0].characterId && gameDistance(layout.origin, point) < childWidth) {
      errors.push(t('v_before', point.characterId + 1));
    }
    if (index === 0) {
      const slack = characterEdgeDistance(layout.origin, point, childWidth);
      if (slack <= 0) errors.push(t('v_reach', point.characterId + 1));
      else links.push({ fromIndex: -1, toIndex: index, slack });
      return;
    }
    const incoming = [];
    for (let parentIndex = 0; parentIndex < index; parentIndex++) {
      const slack = characterEdgeDistance(positions[parentIndex], point, childWidth);
      if (slack > 0) { incoming.push(parentIndex); links.push({ fromIndex: parentIndex, toIndex: index, slack }); }
    }
    if (!incoming.length) errors.push(t('v_unlinked', point.characterId + 1));
    else if (!incoming.includes(point.parentId)) errors.push(t('v_parent', point.characterId + 1));
  });
  const connected = targets.filter((target) => target.eligible && positions.some((point) => gameDistance(point, target) < target.reach));
  return { valid: errors.length === 0, errors, links, connected, connectedPlayers: usedCharacters.size };
}

// Range multipliers that depend on what is connected (Viral Connection, Pyrite Rhombol × Spelunker Obol).
function rangeMods(connected) {
  const has = (type, id) => connected.some((target) => target.type === type && target.id === id);
  return { pct: (has('bonus', 13) ? 50 : 0) + (has('jewel', 9) ? 30 * (has('bonus', 8) ? (has('jewel',19) ? 1.6 : 1.5) : 1) : 0), px: 0 };
}
// Checks a layout placed by hand (or read from the save) by the game's rules: the lowest save slot whose own
// line reaches the Prism starts the chain, then every character within its own line width of a linked one joins.
function evaluateWith(points, targets) {
  const purpleX=purpleSource(points);
  const width = (p) => lineWidths(p,purpleX)[p.characterId] || 0;
  const rest = points.filter((p) => characters[p.characterId]).map((p) => ({ x: p.x, y: p.y, characterId: p.characterId })).sort((a, b) => a.characterId - b.characterId);
  const linked = [];
  const rootIndex = rest.findIndex((p) => gameDistance(layout.origin, p) < width(p));
  if (rootIndex >= 0) {
    linked.push({ ...rest.splice(rootIndex, 1)[0], parentId: -1 });
    for (let added = true; added;) {
      added = false;
      for (let i = 0; i < rest.length && !added; i++) {
        let parentId = -1, gap = 0;
        linked.forEach((q, qi) => { const slack = characterEdgeDistance(q, rest[i], width(rest[i])); if (slack > gap) { gap = slack; parentId = qi; } });
        if (parentId >= 0) { linked.push({ ...rest.splice(i, 1)[0], parentId }); added = true; }
      }
    }
  }
  const validation = validateRoute(linked, targets);
  rest.forEach((p) => validation.errors.push(t('v_unlinked', p.characterId + 1)));
  if (rest.length) validation.valid = false;
  const requiredTotal = targets.filter((target) => target.eligible && target.mode === 'required').length;
  const optionalTotal = targets.filter((target) => target.eligible && target.mode === 'optional').length;
  const connected = validation.connected;
  const requiredConnected = connected.filter((target) => target.mode === 'required');
  const optionalConnected = connected.filter((target) => target.mode === 'optional');
  return { positions: linked, loose: rest, targets, connected, links: validation.links, validation, requiredTotal, optionalTotal,
    requiredConnected, optionalConnected, excludedConnected: connected.filter((target) => target.mode === 'excluded').length,
    complete: requiredConnected.length === requiredTotal };
}
function evaluatePositions(points) {
  let mods = { pct: 0, px: 0 }, result;
  for (let i = 0; i < 4; i++) {
    result = evaluateWith(points, targetRanges(mods));
    const next = rangeMods(result.connected);
    if (next.pct === mods.pct) break;
    mods = next;
  }
  return result;
}
function placementFromCurrent() {
  return characters.flatMap((c, i) => c.current ? [{ x: Math.round(c.current.x), y: Math.round(c.current.y), characterId: i }] : []);
}
function currentPlacement() {
  if (!route) return placementFromCurrent();
  return [...route.positions, ...(route.loose || [])].map(({ x, y, characterId }) => ({ x, y, characterId }));
}
function showPlacement(points, manual) {
  if(solving)dirtyWhileSolving=true;
  route = evaluatePositions(points);
  route.manual = manual;
  lastDone=null; $('#progress-wrap').hidden=true;
  drawRoute(lineWidths());
}
// A setting changed: re-check the layout on the map right away (cheap); a new search only on the button.
function markDirty() {
  if (!layout) return;
  if (solving) { dirtyWhileSolving = true; return; }
  refreshAutoLineWidths();
  showPlacement(currentPlacement(), route ? route.manual : true);
  $('#calc-hint').hidden = false;
}

// How good a checked layout is, compared key by key: a valid chain, required targets, fewer excluded ones,
// wanted ones, all lit nodes, characters in the chain, then the smallest margin (links and node ranges).
function routeScore(r) {
  const margins = r.links.map((link) => link.slack)
    .concat(r.connected.map((target) => target.reach - Math.min(...r.positions.map((p) => gameDistance(p, target)))));
  return [r.validation.valid ? 1 : 0, r.requiredConnected.length, -r.excludedConnected, r.optionalConnected.length,
    r.connected.length, r.positions.length, margins.length ? Math.floor(Math.min(...margins)) : 0];
}
function betterScore(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}
// Explore full placements. Booster nodes have fixed reach, so their coverage
// determines every other radius in one lookup, including nodes behind the frontier.
async function optimizeNetwork(seeds, deadline, report) {
  const N=characters.length, blocks=placementBlockers();
  const variants=[0,30,45,50,80,95,0,30,48,50,80,98].map(pct=>targetRanges({pct,px:0}).filter(t=>t.eligible));
  const targets=variants[0], ix=key=>targets.findIndex(t=>t.key===key);
  const viral=ix('b13'), obol=ix('b8'), pyrite=ix('j9'), opal=ix('j19');
  const normal=lineWidths(), near=lineWidths(layout.jewels[5],Infinity);
  const purpleNormal=lineWidths({x:0,y:0},0), purpleNear=lineWidths(layout.jewels[5],0);
  const mode=$('#order').value;
  const fixed=mode!=='optimal';
  const order=normal.map((_,i)=>i);
  if(mode==='wide')order.splice(1,N-1,...order.slice(1).sort((a,b)=>normal[b]-normal[a]));
  const widths=new Float64Array(N), linked=new Uint8Array(N);
  const nearest=new Float64Array(targets.length);
  function widthAt(p,sourceX=Infinity){
    const boosted=acquiredJewels.has(5)&&gameDistance(p,layout.jewels[5])<150;
    return (p.x>=sourceX?(boosted?purpleNear:purpleNormal):(boosted?near:normal))[p.characterId];
  }
  const start=performance.now(), duration=Math.max(1,deadline-start);
  let seed=1234567, moves=0, iter=0, last=start;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const int=n=>Math.floor(rand()*n);
  let best=evaluatePositions([]), score=routeScore(best), origin='search';
  function consider(points,source) {
    const checked=evaluatePositions(points), value=routeScore(checked);
    if(betterScore(value,score)){
      best=checked; score=value; origin=source;
      if(iter)moves++;
    }
  }
  for(const [source,points] of seeds)consider(points,source);
  if(!N)return {route:best,moves,origin};
  // This continuous objective guides trial moves only. Every record is
  // independently checked and compared with both the save and the drawn route.
  function merit(a,source){
    const sourceX=purpleSource(a);
    linked.fill(0); nearest.fill(Infinity);
    let root=-1,spacing=1000;
    for(let i=0;i<N;i++){
      const p=a[i];widths[i]=widthAt(p,sourceX);
      if(root<0&&gameDistance(layout.origin,p)<widths[i])root=i;
      for(let j=0;j<i;j++)spacing=Math.min(spacing,gameDistance(p,a[j]));
    }
    if(root<0||!spacing||(fixed&&root!==0))return -1e6;
    linked[root]=1;
    let count=1, margin=widths[root]-gameDistance(layout.origin,a[root]);
    for(let change=true;change;){
      change=false;
      for(const i of order)if(!linked[i]){
        let gap=-Infinity;
        for(let j=0;j<N;j++)if(linked[j])gap=Math.max(gap,widths[i]-gameDistance(a[i],a[j]));
        if(gap>0){margin=Math.min(margin,gap);linked[i]=1;count++;change=true;break;}
        if(fixed)break;
      }
    }
    let missing=0;
    for(let i=0;i<N;i++){
      if(!linked[i]){
        let d=3000;
        for(let j=0;j<N;j++)if(linked[j])d=Math.min(d,gameDistance(a[i],a[j])-widths[i]);
        missing+=d;continue;
      }
      for(let k=0;k<targets.length;k++)nearest[k]=Math.min(nearest[k],gameDistance(a[i],targets[k]));
    }
    const group=(nearest[opal]<80?6:0)+(nearest[viral]<80?3:0)+(nearest[pyrite]<80?(nearest[obol]<80?2:1):0);
    const active=variants[group];
    let req=0,opt=0,bad=0,cost=0;
    for(let k=0;k<active.length;k++){
      const diff=active[k].reach-nearest[k], mode=active[k].mode;
      if(mode==='excluded'){if(diff>0)bad++;continue;}
      if(diff>0){if(mode==='required')req++;else opt++;margin=Math.min(margin,diff);}
      else cost+=Math.min(450,-diff)*(mode==='required'?2:1);
    }
    if((count===N||!score[0]||!best.positions.length)&&betterScore([1,req,-bad,opt,req+opt+bad,count,Math.floor(margin)],score)){
      consider(count===N?a:a.filter((_,i)=>linked[i]),source);
    }
    return 40*req+10*opt-25*bad-18*(N-count)-.045*missing-.012*cost
      +Math.min(20,margin)*.13-Math.max(0,42-spacing)*.1;
  }
  function allowed(p){return inLab(p)&&!isBlockedPlacement(p,blocks);}
  const snap=(x,y,id)=>({x:Math.round(x),y:Math.round(y),characterId:id});
  function scaffold(){
    const a=Array(N), ids=normal.map((_,i)=>i);
    for(let k=0;k<N;k++){
      const id=fixed?order[k]:ids.splice(int(ids.length),1)[0], prev=k?a.last:layout.origin;
      let p;
      for(let j=0;j<90;j++){
        const angle=(rand()-.5)*(j<40?1.55:5);
        const dist=normal[id]*(.55+rand()*.4);
        p=snap(prev.x+Math.cos(angle)*dist,prev.y+Math.sin(angle)*dist,id);
        if(allowed(p)&&gameDistance(prev,p)<widthAt(p))break;
      }
      if(!allowed(p))p=snap(30,120+id*4,id);
      a[id]=p;a.last=p;
    }
    return a;
  }
  const clean=points=>points.map(({x,y,characterId})=>({x,y,characterId})).sort((a,b)=>a.characterId-b.characterId);
  let cycle=0;
  while(performance.now()<deadline&&!dirtyWhileSolving){
    const base=cycle%4===2?seeds[0][1]:best.positions;
    const fresh=base.length!==N||!base.every(allowed)||cycle%4===1;
    const a=fresh?scaffold():clean(base), source=fresh?'search':base===seeds[0][1]?'map':origin;
    let value=merit(a,source);
    const steps=cycle%2?14000:6500;
    for(let k=0;k<steps;k++){
      if(++iter%256===0){
        const now=performance.now();
        if(now>=deadline||dirtyWhileSolving)break;
        if(now-last>36){report((now-start)/duration,best);await new Promise(r=>setTimeout(r,0));last=now;}
      }
      const i=int(N),j=int(N),p=a[i],q=a[j],kind=rand(), cool=1-k/steps;
      const scale=[2,8,24,65,155][int(5)];
      let dx=Math.round((rand()*2-1)*scale),dy=Math.round((rand()*2-1)*scale);
      if(kind<.15&&i!==j){
        a[i]=snap(q.x,q.y,i);a[j]=snap(p.x,p.y,j);
      }else if(kind<.31){
        const t=targets[int(targets.length)];
        a[i]=snap(t.x+int(251)-125,t.y+int(251)-125,i);
      }else{
        a[i]=snap(p.x+dx,p.y+dy,i);
        if(kind<.46&&i!==j)a[j]=snap(q.x+dx,q.y+dy,j);
      }
      if(allowed(a[i])&&allowed(a[j])){
        const trial=merit(a,source);
        if(trial>=value||rand()<Math.exp((trial-value)/(.025+cool*cool*(cycle%2?8:2)))){value=trial;continue;}
      }
      a[i]=p;a[j]=q;
    }
    cycle++;
  }
  return {route:best,moves,origin};
}

let lastDone = null, lastOrigin = null;
function doneMessage() {
  if (!route || lastDone == null) return '';
  const check = route.validation.valid
    ? t('check_ok', route.validation.connectedPlayers, characters.length, route.links.length)
    : t('check_bad', route.validation.errors.join(' '));
  return t('done', lastDone, route.requiredConnected.length, route.requiredTotal, route.optionalConnected.length, route.optionalTotal, route.excludedConnected, check)
    + (lastOrigin ? ' ' + t('origin', t('from_' + lastOrigin.from), lastOrigin.moves) : '');
}
function calculateRoute(){
  if(!labSearch){
    customLayout=false;
    labSearch=searchRoute().finally(()=>{labSearch=null});
  }
  return labSearch;
}
async function searchRoute() {
  if (solving) return;
  if (!layout) return showStatus(t('e_map'), true);
  solving = true;dirtyWhileSolving=false;
  $('#solve').disabled = true;
  $('#solve').textContent = t('busy');
  $('#progress-wrap').hidden = false;
  $('#progress').value = 0;
  $('#progress-message').textContent = t('preparing');
  const started = performance.now();
  const timeLimit = Math.min(120, Math.max(1, Number($('#solve-time').value) || 12)) * 1000;
  const deadline = started + timeLimit;
  const widths = lineWidths();
  const onMap = currentPlacement(), fromSave = placementFromCurrent();
  try {
    const solution=await optimizeNetwork([['map',onMap],['save',fromSave]],deadline,(progress,best)=>{
        $('#progress').value=Math.floor(progress*100);
        $('#progress-message').textContent=t('lit',best.requiredConnected.length,best.requiredTotal,best.optionalConnected.length,best.optionalTotal)
          +' · '+t('secs',((performance.now()-started)/1000).toFixed(1),timeLimit/1000);
      });
    if(dirtyWhileSolving)return;
    route=solution.route;
    lastOrigin={from:solution.origin,moves:solution.moves};
    route.manual = false;
    solvedPlacement = currentPlacement();
    $('#calc-hint').hidden = true;
    drawRoute(widths);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    $('#progress').value = 100;
    lastDone = seconds;
    $('#progress-message').textContent = doneMessage();
    showStatus(doneMessage, !route.complete || !route.validation.valid);
  } finally {
    solving = false; $('#solve').disabled = false; $('#solve').textContent = t('solve');
    if (dirtyWhileSolving) { dirtyWhileSolving = false; markDirty(); }
  }
}

function overlayPlan(r) {
  return {format:'idleon-lab-route-v1',steps:r.positions.map(p=>{
    const player=characters[p.characterId], old=player.current;
    return {slot:p.characterId+1,name:player.name,start:old?[Math.round(old.x),Math.round(old.y)]:null,end:[p.x,p.y]};
  })};
}

function drawRoute(widths) {
  const svg = $('#map');
  if (!route) return;
  const connectedKeys = new Set(route.connected.map((target) => target.key));
  const distToRoute = (target) => route.positions.reduce((best, point) => Math.min(best, gameDistance(point, target)), Infinity);
  const margins = route.connected.map((target) => target.reach - distToRoute(target));
  route.links.forEach((link) => margins.push(link.slack));
  const actualMinSlack = margins.length ? Math.floor(Math.min(...margins)) : 0;
  const rangePolygons = route.targets.filter((target) => target.eligible && target.mode !== 'excluded').map((target) => {
    const points = [];
    gameRangePolygon(target, Math.max(0, target.reach - 1)).forEach((point) => points.push(`${Math.round(point.x)},${Math.round(point.y)}`));
    return `<polygon class="node-range ${target.mode} ${connectedKeys.has(target.key) ? 'active' : ''}" points="${points.join(' ')}"><title>${escapeHtml(t('zone', nodeName(target, target.type), target.reach))}</title></polygon>`;
  }).join('');
  const targetSvg = (entry, type) => {
    const active = connectedKeys.has(`${type === 'bonus' ? 'b' : 'j'}${entry.id}`);
    const locked = type === 'jewel' && !acquiredJewels.has(entry.id);
    const label = `${type === 'bonus' ? 'B' : 'J'}${entry.id}`;
    const size = type === 'bonus' ? 82 : 68;
    const half = size / 2;
    const icon = `<image class="target-icon" href="${nodeImage(entry,type)}" x="-28" y="-28" width="56" height="56" preserveAspectRatio="xMidYMid meet"/>`;
    const opacity = locked ? '.38' : '1';
    const rect = `<rect x="${type === 'bonus' ? -38 : -half}" y="${type === 'bonus' ? -38 : -half}" width="${size}" height="${size}" rx="1" fill="${active ? '#253b2b' : '#172735'}" stroke="${active ? '#c6f36b' : '#8298a8'}" stroke-width="2"/>`;
    const labelY = entry.y + half + 13 <= 466 ? half + 13 : -half - 4;
    return `<g class="target ${type} ${active ? 'active' : ''}" data-node="${type === 'bonus' ? 'b' : 'j'}${entry.id}" transform="translate(${entry.x},${entry.y})" opacity="${opacity}">${rect}${icon}<text y="${labelY}" text-anchor="middle">${label}</text></g>`;
  };
  const targetMarkup = layout.jewels.map((entry) => targetSvg(entry, 'jewel')).join('') + layout.bonuses.map((entry) => targetSvg(entry, 'bonus')).join('');
  const lines = route.links.map((link) => {
    const from = link.fromIndex < 0 ? layout.origin : route.positions[link.fromIndex];
    const to = route.positions[link.toIndex];
    return `<line class="link" x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"><title>${t('link', link.fromIndex < 0 ? t('prism') : t('char_l', route.positions[link.fromIndex].characterId + 1), to.characterId + 1, Math.floor(link.slack))}</title></line>`;
  }).join('');
  const loose = route.loose || [];
  const onMap = new Set([...route.positions, ...loose].map((p) => p.characterId));
  const parked = characters.map((_, i) => i).filter((i) => !onMap.has(i)).map((characterId, k) => ({ x: 130 + k * 64, y: 512, characterId }));
  const playerSvg = (point, kind, step) => {
    const character = characters[point.characterId];
    const icon = characterIcons.get(character?.name);
    const actualWidth = lineWidths(point,purpleSource(route.positions))[point.characterId];
    const rosterNumber = point.characterId + 1;
    const tip = kind === 'parked' ? `${character?.name || t('char_n', rosterNumber)} · ${t('parked')}` : t('player_tip', character?.name || t('char_n', rosterNumber), rosterNumber, step, actualWidth, point.x, point.y) + (kind === 'loose' ? ` · ${t('loose')}` : '');
    return `<g class="player ${kind}" data-ci="${point.characterId}" transform="translate(${point.x},${point.y})"><title>${escapeHtml(tip)}</title><path class="player-crosshair" d="M-7 0H7M0-7V7"/>${icon ? `<image href="${icon}" x="-25" y="-42" width="50" height="50" preserveAspectRatio="xMidYMid meet"/>` : fallbackCharacterMarkup(character, { slot: point.characterId, placement: true })}<circle class="player-order" cy="19" r="9"/><text class="player-number" y="22" text-anchor="middle">${rosterNumber}</text><rect class="player-hit" x="-24" y="-44" width="48" height="74"/></g>`;
  };
  const players = route.positions.map((point, index) => playerSvg(point, 'linked', index + 1)).join('')
    + loose.map((point) => playerSvg(point, 'loose', '—')).join('') + parked.map((point) => playerSvg(point, 'parked', '—')).join('');
  const bench = `<rect class="bench" x="0" y="472" width="2110" height="68"/><text class="bench-label" x="8" y="490">${escapeHtml(t('bench'))}</text>`;
  const grid = [];
  const axes = [];
  for (let x = 0; x <= 2100; x += 100) { grid.push(`<line class="map-grid" x1="${x}" y1="0" x2="${x}" y2="470"/>`); axes.push(`<text class="axis-label" x="${x + 3}" y="94">${x}</text>`); }
  for (let y = 0; y <= 450; y += 50) { grid.push(`<line class="map-grid" x1="0" y1="${y}" x2="2110" y2="${y}"/>`); if (y % 100 === 0) axes.push(`<text class="axis-label" x="4" y="${y - 3}">${y}</text>`); }
  const current = characters.map((character, index) => character.current ? `<g class="current-player" transform="translate(${character.current.x},${character.current.y})"><title>${escapeHtml(t('current_tip', index + 1, character.name, Math.round(character.current.x), Math.round(character.current.y)))}</title>${characterIcons.get(character.name) ? `<image href="${characterIcons.get(character.name)}" x="-18" y="-30" width="36" height="36" preserveAspectRatio="xMidYMid meet"/>` : fallbackCharacterMarkup(character, { slot: index, placement: true })}</g>` : '').join('');
  svg.innerHTML = `<image class="map-bg" href="${ASSET_ROOT}/LabBG.png" x="0" y="0" width="2110" height="470" preserveAspectRatio="none"/><g>${grid.join('')}${axes.join('')}</g>${rangePolygons}<text class="origin-label" x="${layout.origin.x + 14}" y="${layout.origin.y + 28}">Prism · 43, 229</text>${lines}${current}${targetMarkup}${bench}${players}`;
  $('#map-coordinate').textContent = t('coord_idle');
  if (!svg.dataset.coordinateListener) {
    svg.addEventListener('pointermove', (event) => {
      const point = svg.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
      const mapPoint = point.matrixTransform(svg.getScreenCTM().inverse());
      $('#map-coordinate').textContent = t('coord', Math.round(mapPoint.x), Math.round(mapPoint.y));
    });
    svg.addEventListener('pointerleave', () => { $('#map-coordinate').textContent = t('coord_idle'); });
    svg.dataset.coordinateListener = 'true';
    enableDragging(svg);
  }
  $('#lit-count').textContent = t('lit', route.requiredConnected.length, route.requiredTotal, route.optionalConnected.length, route.optionalTotal);
  $('#player-count').textContent = String(route.positions.length);
  $('#overlay-export').disabled=!route.validation.valid||!route.positions.length;
  $('#accuracy').textContent = margins.length ? `${actualMinSlack} px` : '—';
  const check = route.validation.valid
    ? t('check_ok', route.validation.connectedPlayers, characters.length, route.links.length)
    : t('check_bad', route.validation.errors.join(' '));
  $('#map-check').textContent = `${route.manual ? t('layout_manual') : t('layout_solved')} ${t('lit', route.requiredConnected.length, route.requiredTotal, route.optionalConnected.length, route.optionalTotal)} — ${check}`;
  $('#map-check').textContent+=' · '+t('radius_result',rangeMods(route.connected).pct,route.targets[0].reach);
  $('#map-check').classList.toggle('error', !route.validation.valid);
  $('#reset-route').hidden = !(route.manual && solvedPlacement);
  $('#placement-list').innerHTML = route.positions.map((point, index) => {
    const character = characters[point.characterId];
    const rosterNumber = point.characterId + 1;
    const nearest = route.targets.reduce((best, target) => gameDistance(point, target) < gameDistance(point, best) ? target : best, route.targets[0]);
    const dx = Math.round(point.x - nearest.x), dy = Math.round(point.y - nearest.y);
    const relative = `${nearest.type === 'bonus' ? 'B' : 'J'}${String(nearest.id).padStart(2, '0')}: ${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy} px`;
    const avatar = characterIcons.get(character?.name)
      ? `<img src="${characterIcons.get(character.name)}" alt="">`
      : fallbackCharacterMarkup(character, { slot: point.characterId });
    const incoming = route.links.filter((link) => link.toIndex === index).length;
    return `<div class="placement-step"><b title="${t('slot_no')}">${rosterNumber}</b><span class="roster-avatar">${avatar}</span><strong>${escapeHtml(character?.name || t('char_n', rosterNumber))}</strong><code>x ${point.x} · y ${point.y}</code><small>${t('step_line', index + 1, incoming, relative, lineWidths(point,purpleSource(route.positions))[point.characterId])}</small></div>`;
  }).join('') + [...loose.map((p) => [p, t('loose')]), ...parked.map((p) => [null, t('parked'), p.characterId])].map(([point, why, id]) => {
    const characterId = point ? point.characterId : id, character = characters[characterId];
    const avatar = characterIcons.get(character?.name) ? `<img src="${characterIcons.get(character.name)}" alt="">` : fallbackCharacterMarkup(character, { slot: characterId });
    return `<div class="placement-step off"><b title="${t('slot_no')}">${characterId + 1}</b><span class="roster-avatar">${avatar}</span><strong>${escapeHtml(character?.name || t('char_n', characterId + 1))}</strong><code>${point ? `x ${point.x} · y ${point.y}` : '—'}</code><small>${why}</small></div>`;
  }).join('');
  $('#active-nodes').innerHTML = [
    ...layout.bonuses.map((entry) => ({ ...entry, type: 'bonus' })),
    ...layout.jewels.map((entry) => ({ ...entry, type: 'jewel' }))
  ].map((entry) => {
    const key = `${entry.type === 'bonus' ? 'b' : 'j'}${entry.id}`;
    const active = connectedKeys.has(key);
    const locked = entry.type === 'jewel' && !acquiredJewels.has(entry.id);
    const target = route.targets.find((item) => item.key === key);
    const nearest = target ? distToRoute(target) : Infinity;
    const slack = target ? Math.floor(target.reach - nearest) : -Infinity;
    const gap = Number.isFinite(slack) ? `${Math.max(0, -slack)} px` : '—';
    const mode = targetModes.get(key) || 'excluded';
    const detail = locked ? t('d_locked') : active ? t('d_on', slack) : mode === 'excluded' ? t('d_excluded') : t('d_short', gap);
    const icon = `<img class="node-icon" src="${nodeImage(entry,entry.type)}" alt="">`;
    const status = active ? `● ${slack} px` : (locked ? t('s_closed') : mode === 'excluded' ? t('s_excl') : gap);
    return `<div class="node-line ${active ? 'lit' : ''}" data-node="${key}"><span class="node-id">${entry.type === 'bonus' ? 'B' : 'J'}${String(entry.id).padStart(2, '0')}</span><select class="target-mode ${mode}" data-target-mode="${key}" ${locked ? 'disabled' : ''} aria-label="${escapeHtml(t('mode_aria', nodeName(entry, entry.type)))}"><option value="required" ${mode === 'required' ? 'selected' : ''}>${t('m_req')}</option><option value="optional" ${mode === 'optional' ? 'selected' : ''}>${t('m_opt')}</option><option value="excluded" ${mode === 'excluded' ? 'selected' : ''}>${t('m_exc')}</option></select>${icon}<div><strong>${escapeHtml(nodeName(entry, entry.type))}</strong><small>${entry.x}, ${entry.y} px · ${detail}</small></div><span class="node-state">${status}</span></div>`;
  }).join('');
  $('#active-nodes').querySelectorAll('[data-target-mode]').forEach((select) => select.addEventListener('change', () => {
    targetModes.set(select.dataset.targetMode, select.value);
    markDirty();
  }));
}

// ---------- moving characters by hand ----------
function enableDragging(svg) {
  let drag = null;
  const toMap = (event) => {
    const point = svg.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const p = point.matrixTransform(svg.getScreenCTM().inverse());
    return { x: Math.round(Math.max(0, Math.min(2110, p.x))), y: Math.round(Math.max(0, Math.min(530, p.y))) };
  };
  svg.addEventListener('pointerdown', (event) => {
    const g = event.target.closest('.player');
    if (!g || solving || event.button > 0) return;
    event.preventDefault();
    hideTip();
    drag = { g, id: Number(g.dataset.ci), pointerId: event.pointerId, moved: false };
    g.classList.add('dragging');
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const p = toMap(event);
    drag.moved = true; drag.p = p;
    drag.g.setAttribute('transform', `translate(${p.x},${p.y})`);
    $('#map-coordinate').textContent = p.y > 470 ? t('drop_bench') : t('coord', p.x, p.y) + (isBlockedPlacement(p) ? ` · ${t('drop_blocked')}` : '');
  });
  const end = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { id, moved, p } = drag;
    drag = null;
    if (!moved || !p) { drawRoute(lineWidths()); return; }
    const points = currentPlacement().filter((q) => q.characterId !== id);
    if (p.y <= 470) {
      p.x=Math.min(2071,Math.max(10,p.x));p.y=Math.min(440,Math.max(85,p.y));
      if (points.some((q) => q.x === p.x && q.y === p.y)) p.x += p.x===2071?-1:1;   // two characters never share a point
      points.push({ x: p.x, y: p.y, characterId: id });
    }
    customLayout=true;
    showPlacement(points, true);
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
}

// ---------- node and jewel descriptions ----------
const tipBox = document.createElement('div');
tipBox.id = 'lab-tip'; tipBox.hidden = true; document.body.appendChild(tipBox);
function hideTip() { tipBox.hidden = true; tipFor = null; }
function nodeTipHtml(key) {
  const entry = nodeEntry(key); if (!entry) return '';
  const type = key[0] === 'b' ? 'bonus' : 'jewel', name = nodeName(entry, type);
  const target = route?.targets.find((item) => item.key === key);
  const locked = type === 'jewel' && !acquiredJewels.has(entry.id);
  const on = route?.connected.some((item) => item.key === key);
  const icon = `<img class="node-icon" src="${nodeImage(entry,type)}" alt="">`;
  return `<div class="hd">${icon}<div><b>${escapeHtml(name)}</b>${name !== entry.name ? `<small>${escapeHtml(entry.name)}</small>` : ''}<small>${type === 'bonus' ? 'B' : 'J'}${String(entry.id).padStart(2, '0')} · ${t(type === 'bonus' ? 'tip_bonus' : 'tip_jewel')}</small></div></div>`
    + `<p>${escapeHtml(nodeDesc(entry, type)).replace(/\n/g, '<br>')}</p>`
    + `<small>${[locked ? t('d_locked') : on ? t('tip_on') : t('tip_off'), target ? t('tip_range', target.reach) : '', `${entry.x}, ${entry.y}`].filter(Boolean).join(' · ')}</small>`;
}
let tipFor = null;
function placeTip(x, y) {
  const rc = tipBox.getBoundingClientRect();
  tipBox.style.left = Math.max(8, Math.min(x + 14, innerWidth - rc.width - 8)) + 'px';
  tipBox.style.top = Math.max(8, y + 16 + rc.height <= innerHeight - 8 ? y + 16 : y - rc.height - 10) + 'px';
}
document.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch') return;
  const el = event.target.closest?.('[data-node]');
  if (!el || !layout) { hideTip(); return; }
  if (tipFor !== el) { tipFor = el; tipBox.innerHTML = nodeTipHtml(el.dataset.node); tipBox.hidden = false; }
  placeTip(event.clientX, event.clientY);
});
document.addEventListener('pointermove', (event) => { if (!tipBox.hidden) placeTip(event.clientX, event.clientY); });
addEventListener('scroll', hideTip, true);

$('#load-json').addEventListener('click', () => importSave($('#raw-json').value, 'raw JSON'));
$('#file').addEventListener('change', async (event) => { if (event.target.files?.[0]) $('#raw-json').value = await event.target.files[0].text(); });
$('#load-profile').addEventListener('click', async () => {
  const name = $('#username').value.trim();
  if (!name) return showStatus(t('e_name'), true);
  showStatus(t('loading_profile'));
  try {
    const response = await fetch(`https://cdn.idleonefficiency.com/profiles/${encodeURIComponent(name.toLowerCase())}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    importSave(await response.json(), t('src_profile', name));
  } catch (error) { showStatus(t('e_profile', error.message), true); }
});
$('#tab-raw').addEventListener('click', () => { $('#tab-raw').classList.add('selected'); $('#tab-name').classList.remove('selected'); $('#raw-panel').hidden = false; $('#name-panel').hidden = true; });
$('#tab-name').addEventListener('click', () => { $('#tab-name').classList.add('selected'); $('#tab-raw').classList.remove('selected'); $('#raw-panel').hidden = true; $('#name-panel').hidden = false; });
$('#add-character').addEventListener('click', () => { characters.push({ name: t('char_n', characters.length + 1), labLevel: 0, current: null, lineWidth: 50, imported: false }); renderCharacters(); markDirty(); });
function setNodeRanges(on) {
  const button = $('#node-ranges');
  $('#map').classList.toggle('hide-ranges', !on);
  button.setAttribute('aria-pressed',String(on));
  button.dataset.i = on ? 'ranges_on' : 'ranges_off';
  button.textContent = t(button.dataset.i);
}
let initialRanges = true;
try { initialRanges = localStorage.getItem('lr-ranges') !== 'off'; } catch {}
setNodeRanges(initialRanges);
$('#node-ranges').addEventListener('click', () => {
  const on = $('#map').classList.contains('hide-ranges');
  setNodeRanges(on);
  try { localStorage.setItem('lr-ranges',on?'on':'off'); } catch {}
});
$('#overlay-export').addEventListener('click',()=>{
  if(!route?.validation.valid||!route.positions.length)return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(overlayPlan(route))],{type:'application/json'}));
  link.download='idleon-lab-route.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
});
$('#solve').addEventListener('click', calculateRoute);
$('#order').addEventListener('change', () => { $('#calc-hint').hidden = false; });
$('#reset-route').addEventListener('click', () => { if (solvedPlacement && !solving) {customLayout=false;showPlacement(solvedPlacement, false)} });
$('#use-current').addEventListener('click', () => { if (!solving) {customLayout=false;solvedPlacement=null;showPlacement(placementFromCurrent(), true)} });
$('#all-optional').addEventListener('click', () => {
  layout.bonuses.forEach((entry) => targetModes.set(`b${entry.id}`, 'optional'));
  acquiredJewels.forEach((id) => targetModes.set(`j${id}`, 'optional'));
  markDirty();
});
$('#no-targets').addEventListener('click', () => {
  layout.bonuses.forEach((entry) => targetModes.set(`b${entry.id}`, 'excluded'));
  acquiredJewels.forEach((id) => targetModes.set(`j${id}`, 'excluded'));
  markDirty();
});
document.querySelectorAll('[data-recalc]').forEach((input) => input.addEventListener('input', markDirty));

function setLabLang(lang) {
  if (lang !== 'en' && lang !== 'ru') return;
  labLang = lang;
  try { localStorage.setItem('lr-lang', lang); } catch (e) {}
  applyLabStatic();
  if (!solving) $('#solve').textContent = t('solve');
  characters.forEach((c, i) => { if (!c.imported) c.name = t('char_n', i + 1); });   // example rows follow the language
  if (!layout) return;
  renderCharacters(); renderJewels();
  if (route) drawRoute(lineWidths());
  if (route && lastDone != null && !solving) $('#progress-message').textContent = doneMessage();
  if (statusMsg) $('#status').textContent = statusMsg();
}
document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => setLabLang(b.dataset.lang)));
const labFields=['linePx','linePct','rangePx','rangePct','order','solve-time'];
const labPrefs=ToolPrefs.read('lab');
ToolPrefs.apply(labFields,labPrefs.fields);
if(labPrefs.raw)$('#tab-raw').click();
ToolPrefs.watch('lab',()=>{
  const data={fields:ToolPrefs.fields(labFields),raw:window===window.top?$('#tab-raw').classList.contains('selected'):labPrefs.raw};
  if(!lastLabData)return {...labPrefs,...data};
  const manual={};
  for(const c of characters)if(c.imported&&(c.manualLevel||c.lineWidthManual)){
    manual[c.slot]={level:c.manualLevel?c.labLevel:undefined,width:c.lineWidthManual?c.lineWidth:undefined};
  }
  return {...data,manual,excluded:[...excludedSlots],jewels:Object.fromEntries(jewelOverrides),modes:Object.fromEntries(targetModes)};
});
applyLabStatic();
$('#solve').textContent = t('solve');

if (!layout) showStatus(t('e_layout'), true);
else { renderCharacters(); renderJewels(); showPlacement(placementFromCurrent(), true); }   // the search runs only on the button
