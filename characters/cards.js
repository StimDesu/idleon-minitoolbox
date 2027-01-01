// Read-only deck planning. Both pages use the same card and set rules from Account Advisor.
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports)
    module.exports = factory(require("./cards-data.js"), require("../account/src/cards.js"),require("./impact"));
  else root.CardsOptimizer = factory(CardsCatalog, CardPlan, Impact);
})(globalThis, (catalog, cardPlan, Impact) => {
  "use strict";
  const activities = [
    ["afk", "АФК-бой · урон", "AFK combat · damage"],
    ["afkrate", "АФК-бой · процент АФК", "AFK combat · AFK rate"],
    ["fight", "Активный бой", "Active combat"],
    ["drop", "Дроп", "Drops"],
    ["classxp", "Опыт класса в активном бою", "Active class EXP"],
    ["crystal", "Кристальные монстры", "Crystal mobs"],
    ["money", "Монеты", "Coins"],
    ["accuracy", "Меткость", "Accuracy"],
    ["dungeon", "Подземелья", "Dungeons"],
    ["mining", "Горное дело", "Mining"],
    ["chopping", "Рубка", "Chopping"],
    ["fishing", "Рыбалка", "Fishing"],
    ["catching", "Ловля насекомых", "Catching"],
    ["trapping", "Ловушки", "Trapping"],
    ["worship", "Поклонение", "Worship"],
    ["cooking", "Кулинария", "Cooking"],
    ["lab", "Лаборатория", "Laboratory"],
    ["divinity", "Божественность", "Divinity"],
    ["spelunking", "Спелеология", "Spelunking"],
    ["skillxp", "Опыт навыков", "Skill EXP"]
  ].map(([id, ru, en]) => ({id, ru, en}));
  const parse = v => {
    if (typeof v === "string" && /^\s*[\[{"-]/.test(v)) {
      try { return JSON.parse(v); } catch {}
    }
    return v;
  };
  const raw = save => parse(save?.data) || save || {};
  function detectActivity(save, index) {
    const target = parse(raw(save)["AFKtarget_" + index]);
    return Object.hasOwn(catalog.targets, target) ? catalog.targets[target] : "fight";
  }
  const num = v => Number.isFinite(+v) ? +v : 0;
  const list = value => {
    const v = parse(value);
    if (!v || typeof v !== "object") return [];
    // Preserve holes in indexed objects so Lab chips and saved card positions stay aligned.
    const length = Math.max(num(v.length), ...Object.keys(v).filter(k => /^\d{1,3}$/.test(k)).map(k => +k + 1));
    return Array.from({length: Math.min(64, length)}, (_, i) => v[i]);
  };
  const defs = new Map(catalog.groups.flatMap(g => g.cards.map(c => [c.id, c])));
  function read(save, players) {
    const src = raw(save);
    const get = (k, ...indices) => indices.reduce((v, i) => parse(v?.[i]), parse(src[k]));
    const number = (...args) => num(get(...args));
    const chars = players.map(p => ({...p, i:p.index, lv:list(get("Lv0_" + p.index))}));
    const cards = cardPlan.read(chars, get, number, list, catalog.groups);
    if (!cards) return null;
    const pool = new Map(cards.pool.map(c => [c.id, c]));
    const passive = new Map(cards.auto.map(c => [c.id, c]));
    const multiplier = 1 + Math.round(catalog.legend * number("Spelunk",18,21)) / 100;
    for (const p of chars) {
      p.deck.slots = Math.trunc(p.deck.slots);
      p.deck.known = !!get("CardEquip_" + p.i);
      p.deck.slotEstimate = get("GemItemsPurchased",63) == null;
      p.deck.setKnown = !!get("CSetEq_" + p.i);
      p.deck.equipped = Array.from({length:p.deck.slots}, (_, i) => {
        const key = p.deck.equipped[i];
        return typeof key === "string" && key !== "B" ? key : "";
      });
    }
    return {chars, pool, passive, multiplier, sets:cards.sets};
  }

  // Heuristic priorities per point of card bonus, not simulated DPS or resources/hour.
  // Card IDs and set indexes below use CardStuff / CardSets order, not IDforCardSETbonus.
  function priorities(activity, player) {
    const main = player.classId < 6 ? 2 : player.classId < 18 ? 9 : player.classId < 30 ? 7 : 5;
    const battle = {42:1, 96:3, 18:1, 82:1, 10:.6, 101:1.2, 44:.5, 100:1, [main]:.03};
    const skill = {46:5, 47:1.5, 84:2, 50:1, 48:.5, 82:.8};
    const skillSets = {2:1, 5:5, 3:.4, 10:.8};
    switch (activity) {
      case "afkrate":
      case "afk": return [{...battle, 43:9, 47:2, 80:5, 42:1.8, 96:5}, {7:8, 8:2, 12:1.4}];
      case "drop": return [{...battle, 10:10, 101:25, 12:.5}, {13:1, 12:1}];
      case "classxp": return [{...battle, 44:6, 100:14, 20:4}, {9:3, 12:1, 0:player.level < 50 ? 1 : 0}];
      case "crystal": return [{...battle, 14:10, 10:3, 101:8, 20:1}, {12:2, 13:1}];
      case "money": return [{...battle, 11:10, 14:.5}, {12:2, 13:1}];
      case "accuracy": return [{...battle, 17:20, 23:5}, {4:1}];
      case "dungeon": return [{63:4, 65:3, 67:2, 69:1, 70:2, 71:4, 72:5, 74:3}, {11:1}];
      case "mining": return [{...skill, 24:3, 25:1, 33:6, 34:3, 9:.12}, skillSets];
      case "chopping": return [{...skill, 27:3, 28:1, 36:6, 37:3, 5:.12}, skillSets];
      case "fishing": return [{...skill, 30:3, 31:1, 39:6, 45:3, 9:.12}, skillSets];
      case "catching": return [{...skill, 32:3, 40:1, 41:6, 75:3, 7:.12}, skillSets];
      case "trapping": return [{53:2, 57:4, 58:2, 84:2, 50:1, 7:.12, 82:.8}, {2:2, 3:1, 10:2}];
      case "worship": return [{52:2, 54:3, 55:1, 84:2, 50:1, 5:.12, 82:.8}, {2:2, 3:1, 10:2}];
      case "cooking": return [{...skill, 85:4, 9:.12}, skillSets];
      case "lab": return [{46:4, 47:1.5, 79:5, 84:1, 5:.12, 82:.8}, {2:.5, 5:4, 10:2}];
      // Divinity AFK is fixed at 100%. DivPerHr_EXP reads AllSkillxpMULTI, not AllSkillxpz.
      case "divinity": return [{47:1, 89:1}, {10:1}];
      case "spelunking": return [{97:2, 98:4, 99:6, 46:.5, 47:1, 84:.5}, {2:.5, 5:.5, 10:1}];
      case "skillxp": return [{50:8, 46:3, 47:4, 84:.5, 88:1, 95:1}, {3:1, 10:2}];
      default: return [{...battle, 42:3, 96:6, 13:1, 19:1, 14:.6, 20:.6}, {12:2, 6:.75}];
    }
  }
  // The AFK claim only applies up to 20 points of card 47 to the EXP roll.
  const bonus = (card, doubled, multiplier) =>
    Math.min(card.stat === 47 ? 20 : Infinity, card.value * (doubled ? 2 : 1) * multiplier);

  // Exact assignment for the selected weights. Two kinds of slots: normal and ×2.
  // A capped card need not be the best choice for ×2 even if it is the strongest card.
  function assign(cards, deck, weights, multiplier) {
    const {slots, equipped, doubles} = deck;
    const doubled = i => i >= 0 && doubles.includes(i);
    const nDouble = doubles.filter(i => i >= 0 && i < slots).length;
    const nNormal = slots - nDouble;
    const table = Array.from({length:nNormal+1}, () => Array(nDouble+1));
    table[0][0] = {score:0, keeps:0, worn:0, picks:[]};
    function better(a, b) {
      if (!b) return true;
      if (Math.abs(a.score - b.score) > 1e-8) return a.score > b.score;
      return a.keeps !== b.keeps ? a.keeps > b.keeps : a.worn > b.worn;
    }
    for (const card of cards.values()) {
      if (!weights[card.stat]) continue;
      const from = equipped.indexOf(card.id);
      for (let i=nNormal; i>=0; --i) for (let j=nDouble; j>=0; --j) {
        const prev = table[i][j];
        if (!prev) continue;
        for (const dbl of [false,true]) {
          const ni = i + !dbl, nj = j + dbl;
          if (ni > nNormal || nj > nDouble) continue;
          const value = bonus(card, dbl, multiplier);
          const next = {
            score:prev.score + weights[card.stat] * value,
            keeps:prev.keeps + (from >= 0 && dbl === doubled(from)),
            worn:prev.worn + (from >= 0),
            picks:[...prev.picks, {...card, from, dbl, bonus:value}]
          };
          if (better(next, table[ni][nj])) table[ni][nj] = next;
        }
      }
    }
    const best = table.flat().filter(Boolean).reduce((a,b) => better(a,b) ? a : b);
    const result = Array(slots).fill(null);
    const ids = new Set(best.picks.map(x => x.id));
    const pinned = x => x.from >= 0 && doubled(x.from) === x.dbl;
    for (const x of best.picks) if (pinned(x)) result[x.from] = x;
    for (const x of best.picks) if (!pinned(x)) {
      // Reuse vacated slots first, including cards made passive by Rift or Vault.
      const fit = (v, i) => !v && doubled(i) === x.dbl;
      let slot = result.findIndex((v,i) => fit(v,i) && equipped[i] &&
        (ids.has(equipped[i]) || !cards.has(equipped[i])));
      if (slot < 0) slot = result.findIndex((v,i) => fit(v,i) && !equipped[i]);
      if (slot < 0) slot = result.findIndex(fit);
      result[slot] = x;
    }
    return result;
  }

  // Score complete decks. Search changes of set, single-card replacements and moves
  // between doubled and regular slots. Start with the worn deck and keep it on ties.
  function optimizeDeck(state, player, metric, gearRows) {
    const {deck}=player, {pool, multiplier}=state, equipped=deck.equipped;
    const relevant=metric.relevant || {
      damage:[1,2,3,4,5,6,7,8,9,18,19,29,42,48,82,96],skill:[5,7,9,24,27,30,32,57,82,84,98],
      drop:[2,10,82,101],accuracy:[2,5,6,7,9,17,23,82],defence:[15,26],afkrate:[43],divinity:[47],
      money:[5,7,9,11,82],classxp:[2,44,82,100],skillxp:[50]
    }[metric.kind];
    const candidates=[...pool.values()].filter(c=>relevant.includes(c.stat));
    const loadout=metric.loadout(gearRows);
    const measure=(ids,set)=>metric.evaluate(metric.project(loadout,metric.fromDeck(ids),set?{[set.id]:set.value}:{}));
    let ids=equipped.slice(), set=state.sets[deck.current], value=measure(ids,set);
    const baseline=value;
    for(let round=0;round<deck.slots*2+2;round++){
      let next=null;
      function consider(proposed,target){
        const v=measure(proposed,target);
        if(v>value+Math.abs(value)*1e-12){
          value=v;
          next={ids:proposed,set:target};
        }
      }
      for(const choice of state.sets)if(choice.lv && choice!==set)consider(ids,choice);
      const positions=ids.map((_,i)=>i).sort((a,b)=>Number(!!ids[a])-Number(!!ids[b]));
      for(const c of candidates){
        const from=ids.indexOf(c.id);
        for(const pos of positions){
          if(pos===from || (from>=0 && deck.doubles.includes(pos)===deck.doubles.includes(from)))continue;
          const proposed=ids.slice();
          if(from>=0)proposed[from]=ids[pos];
          proposed[pos]=c.id;
          consider(proposed,set);
        }
      }
      if(!next)break;
      ({ids,set}=next);
    }
    // Fill an unused or passive slot with an activity bonus only on an exact tie.
    // It may be useful for AFK gains even when it cannot increase efficiency.
    const [extras]=priorities(metric.training?"skillxp":metric.activity,player);
    const fillers=metric.training?[]:[...pool.values()].filter(c=>extras[c.stat] && !ids.includes(c.id))
      .sort((a,b)=>extras[b.stat]*b.value-extras[a.stat]*a.value);
    for(let i=0;i<ids.length && fillers.length;i++){
      if(pool.has(ids[i]))continue;
      const trial=ids.slice();
      trial[i]=fillers[0].id;
      if(measure(trial,set)>=value){ids=trial;fillers.shift()}
    }
    const picks=ids.map((id,i)=>{
      const card=pool.get(id),dbl=deck.doubles.includes(i);
      if(!card)return null;
      return {...card,from:equipped.indexOf(id),dbl,bonus:bonus(card,dbl,multiplier)};
    });
    return {picks,set,relevant,improvement:value-baseline};
  }

  function plan(state, player, activity, metric, gearRows=[]) {
    const {pool, passive, multiplier, sets} = state;
    const {deck} = player;
    const [weights, setWeights] = priorities(metric?.training?"skillxp":activity, player);
    const optimized = metric?.primary && optimizeDeck(state,player,metric,gearRows);
    const recommended = optimized ? optimized.picks : assign(pool, deck, weights, multiplier);
    const picked = new Set(recommended.filter(Boolean).map(x => x.id));
    const totals = new Map();
    const add = (card, side, value) => {
      if (!card || passive.has(card.id)) return;
      if (!totals.has(card.stat)) totals.set(card.stat, {card, before:0, after:0});
      totals.get(card.stat)[side] += value;
    };
    const slots = recommended.map((card, index) => {
      const current = deck.equipped[index];
      const dbl = deck.doubles.includes(index);
      const old = pool.get(current);
      const target = card?.id || (!picked.has(current) ? current : "");
      if (old) add(old, "before", bonus(old, dbl, multiplier));
      if (card) add(card, "after", card.bonus);
      else if (old && target) add(old, "after", bonus(old, dbl, multiplier));
      const slot={index, dbl, current, target, card, changed:current !== target};
      if(metric?.primary && deck.known && slot.changed && card){
        const test=deck.equipped.slice();
        if(card.from>=0)test[card.from]=current;
        test[index]=target;
        slot.single=metric.compare([],metric.fromDeck(test));
      }
      return slot;
    });
    const deltas = [...totals.values()].filter(x => Math.abs(x.after-x.before) > .0001)
      .sort((a,b) => (b.after-b.before)*(weights[b.card.stat] || 0) - (a.after-a.before)*(weights[a.card.stat] || 0));
    const currentSet = sets[deck.current];
    const setScore = s => s.value * setWeights[s.id];
    const choices = sets.filter(s => s.lv > 0 && setWeights[s.id])
      .sort((a,b) => setScore(b)-setScore(a) || (b.id === deck.current) - (a.id === deck.current));
    const targetSet = optimized ? optimized.set : choices[0];
    const auto = [...passive.values()].filter(x => (optimized ? optimized.relevant.includes(x.stat) : weights[x.stat]) || deck.equipped.includes(x.id));
    const plannedCards=metric?.fromDeck(slots.map(s=>s.target));
    const activeSet=targetSet || currentSet;
    const plannedSet=activeSet?{[activeSet.id]:activeSet.value}:{};
    const impact=metric && deck.known ? metric.compare([],plannedCards,plannedSet) : null;
    const setImpact=metric?.primary && deck.setKnown && metric.compare([],undefined,plannedSet);
    return {player, activity, slots, auto, currentSet, targetSet, deltas,metric,impact,plannedCards,plannedSet,setImpact,
      setChange:!!targetSet && targetSet.id !== deck.current,
      changes:slots.filter(x => x.changed).length, matched:picked.size};
  }

  function calculate(context) {
    const {save, players, selected, activities:goals = {}}=context;
    const state = context.cardState || read(save, players);
    if (!state) return null;
    const engine=context.engine || Impact.create({...context,cardState:state});
    const plans = state.chars.filter(p => selected.includes(p.index)).map(p=>{
      const goal=goals[p.index] || detectActivity(save,p.index);
      return plan(state,p,goal,engine.forPlayer(p,goal),context.gearRows?.filter(r=>r.player.index===p.index));
    });
    return {state, plans};
  }

  const escape = s => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

  function render(container, context) {
    const ru = context.lang === "ru";
    const t = (r, e) => ru ? r : e;
    const goal = id => activities.find(x => x.id === id)?.[ru ? "ru" : "en"] || "";
    const format = new Intl.NumberFormat(ru ? "ru" : "en", {maximumFractionDigits:3});
    const fmt = n => format.format(n);
    const data = context.cardPlan || calculate(context);
    if (!data || !data.state.pool.size && !data.state.passive.size) {
      container.innerHTML = `<p class="box">${t("В сохранении нет открытых карт (Cards0).", "No unlocked cards found in this save (Cards0).")}</p>`;
      return;
    }
    const {state, plans} = data;
    if (!plans.length) {
      container.innerHTML = `<p class="box">${t("Выбери персонажей выше.", "Select characters above.")}</p>`;
      return;
    }
    const name = key => {
      const card = defs.get(key);
      return escape((ru && card?.nameRu) || card?.name || key || "—");
    };
    const effect = (card, value) => escape(((ru && card.ru) || card.en).replace("{", fmt(value)));
    const sprite = (i, set = false, level = 1) => {
      if (!Number.isInteger(i)) return "";
      const x = (i % 16) * (set ? 112 : 56) + (set ? 42 : 14);
      const y = Math.floor(i / 16) * (set ? 72 : 36) + (set ? 18 : 0);
      const stars=Math.min(6,Math.max(0,level-1));
      const frame=!set && stars ? `<img class="cards-frame" alt="" src="frame-${stars}.png">` : "";
      return `<i aria-hidden="true" class="cards-icon${set ? " cards-set-icon" : ""}" style="background-position:-${x}px -${y}px">${frame}</i>`;
    };
    const setLine = p => {
      const target = p.targetSet, current = p.currentSet;
      const before = current ? effect(current,current.value) : p.player.deck.setKnown ? "—" : "?";
      if (!target) return `<span class="muted">${t("Нет подходящего набора", "No matching set")} · ${before}</span>`;
      return `${sprite(catalog.groups[target.id].icon,true)}<div>
        <span class="muted">${p.setChange ? before + " → " : t("Уже выбран", "Already active") + " · "}</span>
        <b>${effect(target,target.value)}</b>
        ${p.setChange && p.setImpact?`<small>${t("Только набор","Set only")} · ${Impact.percent(p.setImpact.percent,ru)}</small>`:""}
        <small>${t("Страница", "Page")} ${Math.floor(target.id/3)+1} · #${target.id%3+1} · Lv ${target.lv} · ${target.owned}/${target.size} ${t("карт", "cards")}</small></div>`;
    };
    const slotView = (slot, known) => {
      const {card, dbl, current, target, changed, index} = slot;
      let status;
      if (!known) status = t("Нет данных о колоде", "Current deck unknown");
      else if (!changed) status = card ? t("На месте", "In place") : t("Без изменений", "Unchanged");
      else if (!target) status = t("Перенести карту", "Move card");
      else if (card?.from >= 0) status = t("Перенести из #", "Move from #") + (card.from+1);
      else status = t("Поставить", "Equip");
      return `<div class="cards-slot ${changed ? "cards-changed" : "cards-keep"}">
        <div class="cards-slothead"><b>#${index+1} ${dbl ? "×2" : ""}</b><span>${status}</span></div>
        <div class="cards-pick">${sprite(defs.get(target)?.icon,false,(card||state.pool.get(target)||state.passive.get(target))?.lv)}<div>
          <b>${name(target)}</b>${card ? ` <span class="cards-stars">${card.lv-1}★</span>` : ""}
          ${card ? `<small>${effect(card,card.bonus)}</small>` : ""}</div></div>
        ${changed && current ? `<small class="muted">${t("Сейчас", "Now")} · ${name(current)}</small>` : ""}
        ${slot.single ? `<small class="${slot.single.percent<0?'bad':slot.single.percent>0?'ok':'muted'}">${card.from>=0?t("Перестановка","Swap"):t("Одна замена","Single change")} · ${Impact.percent(slot.single.percent,ru)}</small>` : ""}
      </div>`;
    };
    const delta = ({card,before,after}) => {
      const positive = before < after;
      const label = effect(card,Math.abs(after-before)).replace(/^\+/, positive ? "+" : "−");
      return `<span class="${positive ? "ok" : "bad"}">${label}</span>`;
    };
    const expanded = new Set([...container.querySelectorAll(".cards-person[open]")].map(x => x.dataset.player));
    const previous = container.querySelector(".cards-planner");
    const filtered = previous?.classList.contains("cards-filtered") || false;
    const person = (p,i) => {
      const {player, slots, auto, deltas} = p;
      const known = player.deck.known;
      const compare = known && deltas.length;
      const open = previous ? expanded.has(String(player.index)) : i === 0;
      const summary = !p.matched && !p.setChange ? t("Нет подходящих карт", "No matching cards")
        : !known ? t("Рекомендации", "Suggestions")
        : p.changes ? t("Замены", "Changes") + " · " + p.changes
        : t("Карты на месте", "Cards in place");
      const best = p.impact ? Impact.label(p.metric,ru)+" ≈ "+Impact.summary(p.impact,ru) : compare && deltas[0].after > deltas[0].before ? delta(deltas[0]) : "";
      return `<details class="cards-person box" data-player="${player.index}" ${open ? "open" : ""}>
        <summary><span class="cards-who"><b>${escape(player.name)}</b><span class="muted">${goal(p.activity)}${p.metric?.training?t(" · Опыт"," · EXP"):""}</span></span>
          <span class="cards-preview">${best}</span>
          <span class="cards-count">${summary}${p.setChange ? t(" + набор"," + set") : ""}</span>
        </summary>
        <div class="cards-body">
          <div class="cards-set row"><b>${t("Набор", "Set")}</b> ${setLine(p)}</div>
          ${p.activity === "divinity" ? `<small class="muted">${t("У Божественности АФК фиксирован. Учитываются шанс удвоения опыта при сборе и набор с множителем опыта навыков.", "Divinity has a fixed AFK rate. The plan considers double EXP on claim and the multiplicative skill EXP set.")}</small>` : ""}
          ${player.deck.slotEstimate ? `<small class="muted">${t("Число слотов оценено по занятым ячейкам.", "Slot count estimated from the equipped cards.")}</small>` : ""}
          ${!p.matched ? `<small>${t("Для этой цели нет подходящих активных карт.", "No active cards match this goal.")}</small>` : ""}
          <div class="cards-grid">${slots.map(x => slotView(x,known)).join("")}</div>
          ${compare ? `<div class="cards-deltas"><b>${t("Изменения от карт без набора", "Changes from cards, excluding the set")}</b>
            <div class="row">${deltas.map(delta).join("")}</div></div>` : ""}
          ${auto.length ? `<details><summary>${t("Уже действуют без экипировки", "Already active without equipping")} · ${auto.length}</summary>
            <div class="cards-grid">${auto.map(c => `<div class="cards-pick">${sprite(c.icon,false,c.lv)}<div><b>${name(c.id)}</b>
              <small>${effect(c,c.value)}</small></div></div>`).join("")}</div></details>` : ""}
        </div>
      </details>`;
    };
    container.innerHTML = `<div class="cards-planner ${filtered ? "cards-filtered" : ""}">
      <div class="cards-toolbar row">
        <b>${t("Коллекция", "Collection")} · ${state.pool.size + state.passive.size}</b>
        <span class="muted">${t("Пассивные", "Passive")} · ${state.passive.size}</span>
        ${state.multiplier !== 1 ? `<span>${t("Легенда", "Legend")} ×${fmt(state.multiplier)}</span>` : ""}
        <label><input type="checkbox" ${filtered ? "checked" : ""}> ${t("Только замены", "Changes only")}</label>
        <button type="button" class="cards-toggle"></button>
      </div>
      <small class="muted">${t("Для урона и эффективности подбираем колоду и набор под рекомендованное снаряжение. Строка героя показывает эффект карт отдельно на текущем снаряжении. Чипы ×2 и пассивные карты учтены. Дельты бонусов внизу указаны в процентных пунктах. Для подземелий и кристаллов используются приоритеты бонусов.",
        "Damage and efficiency decks and sets are chosen for the proposed equipment. Each character row shows the cards alone on current gear. Includes ×2 chips and passive cards. Bonus differences below use percentage points. Dungeons and crystal mobs use bonus priorities.")}</small>
      ${plans.map(person).join("")}
    </div>`;
    const planner = container.querySelector(".cards-planner");
    const toggle = planner.querySelector(".cards-toggle");
    const rows = [...planner.querySelectorAll(".cards-person")];
    const allOpen = () => rows.every(el => el.open);
    const sync = () => { toggle.textContent = allOpen() ? t("Свернуть все","Collapse all") : t("Развернуть все","Expand all"); };
    rows.forEach(el => el.addEventListener("toggle",sync));
    sync();
    toggle.onclick = () => {
      const open = !allOpen();
      rows.forEach(el => { el.open = open; });
      sync();
    };
    planner.querySelector("input").onchange = e => planner.classList.toggle("cards-filtered",e.target.checked);
  }
  return {optimizeDeck,activities, detectActivity, read, plan, calculate, render};
});
