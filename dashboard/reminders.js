// IdleOn saves mix plain arrays, JSON strings and Flash-style objects with numeric keys.
(function (root) {
  "use strict";
  const DAY = 86400000, WEEK = 7 * DAY;
  const read = value => {
    if (typeof value !== "string") return value;
    try { return JSON.parse(value); } catch { return undefined; }
  };
  const number = v => typeof v === "number" && Number.isFinite(v) ? v :
    typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null;
  function list(value) {
    const raw = read(value);
    if (Array.isArray(raw)) return raw;
    if (!raw || typeof raw !== "object") return [];
    const keys = Object.keys(raw).filter(k => /^(0|[1-9]\d*)$/.test(k) && +k < 2048);
    const result = [];
    for (const key of keys) result[key] = raw[key];
    return result;
  }
  function source(save) {
    const raw = read(save);
    const data = raw?.data && !raw?.Lv0_0 ? read(raw.data) : raw;
    const cache = new Map();
    return key => {
      if (!cache.has(key)) cache.set(key, read(data?.[key]));
      return cache.get(key);
    };
  }
  // Keep the first boundary for staleness and project the next one for countdowns.
  function advance(first, now, step) {
    return first == null || now < first ? first : first + (1 + Math.floor((now - first) / step)) * step;
  }
  const boundary = (time, interval, shift = 0) => time == null ? null :
    (1 + Math.floor((time + shift) / interval)) * interval - shift;
  function clock(get, now) {
    const time = get("TimeAway"), seconds = number(time?.GlobalTime);
    const snapshot = seconds > 0 && seconds < 1e11 ? Math.round(seconds * 1000) : null;
    const shop = number(time?.ShopRestock), days = number(get("OptLacc")?.[39]);
    const daily = snapshot != null && shop != null && Math.abs(shop) <= 172800 ? snapshot + Math.round(shop * 1000) : null;
    const weekly = daily != null && Number.isInteger(days) && days >= 0 && days <= 7 ? daily + days * DAY : null;
    const serverWeekly = boundary(snapshot, WEEK);
    return {snapshot, daily, weekly, serverWeekly, next: {
      snapshot, daily: advance(daily, now, DAY), weekly: advance(weekly, now, WEEK),
      serverWeekly: advance(serverWeekly, now, WEEK)
    }};
  }
  function resets(save, nowMs = Date.now()) {
    return clock(source(save), nowMs).next;
  }

  // The ninth task is the daily slot. Its index is TaskZZ5[world], independent of permanent tasks.
  const tasks = [
    [
      [69,"Победить Poop","Defeat Poops"],[1,"Сказать hi персонажу Funguy","Say hi to Funguy"],
      [250,"Дубовые брёвна","Oak logs"],[200,"Белые брёвна","Bleach logs"],[150,"Брёвна джунглей","Jungle logs"],
      [100,"Лесное волокно","Forest fibres"],[75,"Туалетные брёвна","Toilet logs"],[50,"Жилистые брёвна","Veiny logs"],
      [200,"Медная руда","Copper ore"],[125,"Железная руда","Iron ore"],[80,"Золотая руда","Gold ore"],
      [50,"Платиновая руда","Platinum ore"],[1,"Помочь Picnic Stowaway","Help Picnic Stowaway"],
      [3,"Очки в Spiketrap Surprise","Spiketrap Surprise score"],[1,"Сказать sit noob после победы над Амароком","Say sit noob after beating Amarok"],
      [1,"Продать ключ от босса в городе W1","Sell a boss key in W1 town"],[1,"Найти Бабу-ягу","Visit Baba Yaga"],
      [1,"Бросить зелёный лист на Stiltzcho","Drop a green leaf on Stiltzcho"],[1,"Надеть шапку из магазина самоцветов","Wear a Gem Shop hat"],
      [1,"Отправить бонус другу","Send a friend bonus"],[1,"Добавить друга","Add a friend"],
      [1,"Дважды нажать на игрока выше 50 уровня","Double-tap a player above level 50"],
      [1,"Сдать статую","Deposit a statue"],[1,"Забрать стопку из 25 железных слитков","Collect a stack of 25 iron bars"],
      [5,"Создать Farmer Brim","Craft Farmer Brims"],[1,"Создать Flip Flops","Craft Flip Flops"],
      [3,"Создать Torn Jeans","Craft Torn Jeans"],[4,"Создать Orange Tee","Craft Orange Tees"]
    ],
    [
      [150,"Поймать Goldfish","Catch Goldfish"],[80,"Поймать Hermit Can","Catch Hermit Cans"],
      [50,"Поймать Jellyfish","Catch Jellyfish"],[20,"Поймать Bloach","Catch Bloaches"],
      [200,"Поймать мух","Catch flies"],[150,"Поймать бабочек","Catch butterflies"],
      [100,"Поймать Cereal","Catch Cereal"],[50,"Поймать фруктовых мух","Catch fruit flies"],
      [2,"Разобрать оболы","Dismantle obols"],[1,"Произнести фразу задания в Sands of Time","Say the task phrase at Sands of Time"],
      [1,"Попасть под сильнейший удар Эфанта","Take Efaunt’s strongest hit"],[1,"Бросить Bobjoepickle в котёл","Drop Bobjoepickle into a cauldron"],
      [300,"Подобрать предметы","Pick up items"],[0,"Сегодня выходной","Rest day"],
      [69,"Крабокейки в активном бою","Active Crabcake kills"],[69,"Песочные замки в активном бою","Active Sandcastle kills"],
      [69,"Картофельное пюре в активном бою","Active Mashed Potato kills"]
    ],
    [
      [1,"Забрать Froge из ловушки","Collect a trapped Froge"],[1,"Забрать Scorpie из ловушки","Collect a trapped Scorpie"],
      [1,"Забрать Mousey из ловушки","Collect a trapped Mousey"],[1,"Забрать Pingy из ловушки","Collect a trapped Pingy"],
      [150,"Глоблины в защите башни","Glublins in tower defence"],[100,"Moonmoon в защите башни","Moonmoons in tower defence"],
      [80,"Nutto в защите башни","Nuttos in tower defence"],[60,"Снеговики в защите башни","Snowmen in tower defence"],
      [4,"Создать шестерёнки","Make cogs","cogs"],[1,"Взять книгу Star Player","Check out Star Player","library"],
      [10,"Скелеты из черепа Колизея","Colosseum Skull Rock skeletons"],[300,"Монстры в защите башни","Monsters in tower defence"],
      [1,"Сказать LMNOP Gang рядом с игроком на L–P","Say LMNOP Gang near a player whose name starts with L–P"],
      [1,"Очистить соль","Refine salt"],[69,"Овцы в активном бою","Active Sheepie kills"],
      [69,"Bloque в активном бою","Active Bloque kills"],[69,"Quenchie в активном бою","Active Quenchie kills"]
    ],
    [[1,"Победить кристального монстра","Defeat a crystal monster"],[1,"Победить мини-босса","Defeat a miniboss"]]
  ];

  function evaluate(save, nowMs = Date.now(), lang = "en") {
    const get = source(save);
    const {snapshot, daily, weekly, serverWeekly} = clock(get, nowMs);
    const tr = (ru, en) => lang === "ru" ? ru : en;
    const duration = ms => {
      const minutes = Math.max(0, Math.ceil(ms / 60000));
      const hours = Math.floor(minutes / 60);
      return (hours ? hours + tr(" ч ", "h ") : "") + (minutes % 60) + tr(" мин","m");
    };
    const rows = [], opt = i => number(get("OptLacc")?.[i]);
    const players = [];
    let world = 0;
    for (let i = 0; i < 32; i++) {
      const levels = get("Lv0_" + i), kla = get("KLA_" + i);
      if (!levels && !kla && !get("NPCdialogue_" + i) && !get("PldTraps_" + i)) continue;
      players.push({i, levels, kla, npc:get("NPCdialogue_" + i)});
      // The portal out of the previous town, not that world's first monster map.
      for (let w = 2; w <= 7; w++) {
        const left = number(kla?.[50 * (w - 2)]?.[0]);
        if (left != null && left <= 0) world = Math.max(world, w);
        else if (w === 2 && left != null) world = Math.max(world, 1);
      }
    }
    const unlocked = w => world === 0 || world >= w;
    const skill = index => Math.max(0, ...players.map(p => number(p.levels?.[index]) ?? 0));
    function add(id, period, title, detail, done, fields = {}, first = period === "weekly" ? weekly : daily) {
      if (fields.world && !unlocked(fields.world)) return;
      const stale = first != null && nowMs >= first;
      // One-off timers (trap harvest, etc.) cannot be extrapolated without a newer save.
      const resetAt = period === "other" && stale ? null : advance(first, nowMs, period === "weekly" ? WEEK : DAY);
      rows.push({id, period, title, detail, done: stale ? null : done, ...fields, resetAt, stale});
    }
    const remaining = n => tr("Осталось попыток — ", "Attempts left · ") + n;

    // Gifts use a Sunday-based week at 08:00 UTC, unrelated to shop restocking.
    const gift = get("DailyGift"), firstDay = number(gift?.[1]?.[4]);
    if (snapshot != null && firstDay != null) {
      const day = Math.floor((snapshot - 8 * 3600000) / DAY);
      const rootDay = Math.floor((day + 4) / 7) * 7 - 4;
      const status = firstDay < rootDay ? 0 : firstDay === rootDay ? number(gift?.[2]?.[day - firstDay]) : null;
      if (status != null) add("gift","daily",tr("Ежедневный подарок","Daily gift"),
        status ? tr("Сегодняшний подарок получен","Today’s gift claimed") : tr("Забрать в календаре подарков","Claim in the gift calendar"),
        status !== 0, {}, boundary(snapshot,DAY,-8 * 3600000));
    }
    if (opt(491) === 0 && opt(492) != null && (opt(492) === 1 ||
        list(get("ChestOrder")).includes("Quest114") || players.some(p => list(get("InventoryOrder_" + p.i)).includes("Quest114")))) {
      add("candle","daily",tr("Свеча Glimmerwick","Glimmerwick Candle"),
        opt(492) ? tr("Желание уже загадано","Wish already made") : tr("Зажать свечу в инвентаре","Hold the candle in your inventory"), opt(492) === 1);
    }
    const orders = list(get("PostOfficeInfo0")).map(v => number(v?.[2])).filter(v => v === 0 || v === 1);
    if (orders.length) {
      const current = orders.filter(Boolean).length;
      add("post","daily",tr("Почта","Post office"),tr("Выполнено заказов · ","Orders completed · ") + current + "/" + orders.length,
        current === orders.length, {current, max:orders.length, world:2});
    }
    const atom = opt(135);
    if (atom != null && number(get("Atoms")?.[4]) > 0) {
      add("particles","daily",tr("Улучшения пузырей за атомы","Atom bubble upgrades"),
        tr("Осталось улучшений в алхимии · ","Alchemy upgrades left · ") + Math.max(0,Math.round(atom)), atom <= 0, {world:3});
    }
    const vials = number(get("CauldronP2W")?.[5]?.[0]);
    if (vials != null) add("vials","daily",tr("Открытие пробирок","Vial discovery"),
      remaining(Math.max(0, vials)), vials <= 0, {world:2});
    if (opt(88) != null && skill(11) >= 8) {
      add("arena","daily",tr("Арена питомцев","Pet arena"),opt(88) ? tr("Есть бесплатная попытка","Free attempt available") :
        tr("Бесплатная попытка использована","Free attempt used"), !opt(88), {world:4,tool:"cook"});
    }
    if (opt(33) != null) add("minigames","daily",tr("Мини-игры","Minigames"),remaining(Math.max(0,opt(33))),opt(33) <= 0,{optional:true});
    const pickle = number(get("ShopStock")?.[2]?.[4]);
    if (pickle != null) add("pickle","daily",tr("Магазин · Bobjoepickle","Shop · Bobjoepickle"),
      tr("В продаже в W2 · ","W2 stock · ") + Math.max(0,pickle), pickle <= 0, {world:2,optional:true});

    const tasksClaimed = get("TaskZZ1"), active = get("TaskZZ5");
    for (let i = 0; i < tasks.length; i++) {
      const index = number(active?.[i]), claimed = number(tasksClaimed?.[i]?.[8]), task = tasks[i][index];
      if (!task || (claimed !== 0 && claimed !== 1)) continue;
      const [max,ru,en,tool] = task;
      const raw = number(get("TaskZZ0")?.[i]?.[8]);
      const current = claimed ? max : raw == null ? null : Math.max(0, Math.min(max, Math.floor(raw)));
      const detail = tr(ru,en) + (!max || current == null ? "" : " · " + current + "/" + max) +
        (!claimed && max && raw >= max ? tr(" · забрать награду"," · claim reward") : "");
      const fields = {world:i+1};
      if (tool) fields.tool = tool;
      if (max && current != null) Object.assign(fields,{current,max});
      add("task"+(i+1),"daily",tr("Задание W"+(i+1),"W"+(i+1)+" task"), detail, Boolean(claimed || !max),fields);
    }
    const guild = get("Guild"), guildName = get("OptLacc")?.[37];
    if (guild && typeof guildName === "string" && guildName.trim()) {
      const goals = [300,1,1,20,35,250,20,300,1,1,1,4,1,11,5,1,0,0,0,0,0,25,5,1,4];
      for (const [period, first, max] of [["daily",1,5],["weekly",6,4]]) {
        const tasks = Array.from({length:max},(_,i) => guild[i+first]);
        if (!tasks.every(t => number(t?.[1]) != null && goals[number(t?.[0])])) continue;
        const current = tasks.filter(t => number(t[1]) === 1).length;
        const ready = tasks.filter(t => number(t[1]) === 0 && number(t[2]) >= goals[number(t[0])]).length;
        add("guild-"+period,period,tr("Гильдия","Guild tasks"),tr("Получено наград · ","Claimed · ") + current + "/" + max +
          (ready ? tr(" · забрать ещё "," · ready to claim · ") + ready : ""), current === max, {current,max});
      }
    }
    // Only show keys if at least one character has completed that NPC's quest line.
    const keyData = [[16,"Dog_Bone",6,"Amarok"],[31,"Djonnut",6,"Efaunt"],[80,"Bellows",9,"Chizoar"]];
    const keys = [], tickets = [];
    keyData.forEach(([index, npc, min, name], i) => {
      const count = players.filter(p => number(p.npc?.[npc]) >= min).length;
      if (count && opt(index) != null) keys.push([name, count * Math.max(0, Math.min(3,opt(index)))]);
      const days = opt([15,35,56][i]);
      if (world >= i+1 && days != null) tickets.push(["W"+(i+1),Math.max(0, Math.min(3,days))]);
    });
    for (const [id,title,items] of [["keys",tr("Ключи боссов","Boss keys"),keys],
        ["tickets",tr("Билеты Колизея","Colosseum tickets"),tickets]]) {
      if (items.length) add(id,"daily",title,items.map(([name,count]) => name+" ×"+count).join(" · "),items.every(([,count]) => count === 0));
    }

    if (opt(113) != null && (world >= 2 || get("KRbest") != null)) {
      const max = world >= 4 ? (opt(227) === 1 ? 3 : 2) : 1;
      const rooms = Array.from({length:max},(_,i)=>i+1).filter(i=>String(opt(113)).includes(String(i)));
      const skulls = opt(105);
      add("killroy","weekly","Killroy",tr("Пройдено комнат · ","Rooms cleared · ") + rooms.length+"/"+max+
        (skulls > 0 ? tr(" · потратить черепа ×"," · spend skulls ×")+skulls : ""),
        rooms.length === max && !(skulls > 0), {current:rooms.length,max,world:2});
    }
    // The highest rewarded skull is independent of the current attempt (a retry resets 187).
    if (snapshot != null && opt(191) != null && opt(189) != null) {
      const thisWeek = opt(191) === Math.floor(snapshot/WEEK);
      const current = thisWeek ? Math.max(0,Math.min(5,opt(189))) : 0;
      add("boss","weekly",tr("Еженедельный босс","Weekly boss"),tr("Черепа · ","Skulls · ") + current + "/5",
        current === 5,{current,max:5,world:2},serverWeekly);
      if (current < 5 && opt(185) != null && opt(190) != null && players.length) {
        const turn = thisWeek ? Math.min(players.length, Math.max(0,opt(185))) : 0;
        const finished = turn === players.length;
        const retry = thisWeek && opt(190) === 0 && finished;
        add("raid","daily",tr("Попытка на боссе W2","W2 boss attempt"),retry ?
          tr("Можно начать заново","Retry available") : tr("Ходы · ","Turns · ") + turn + "/" + players.length,
          finished && !retry, {world:2}, daily == null ? serverWeekly : Math.min(daily,serverWeekly));
      }
    }
    // The two ballot weeks have their own time offsets, set by the vote UI.
    for (const [w,index,shift] of [[2,308,197860000],[7,450,543460000]]) {
      if (snapshot == null || opt(index) == null || opt(index+1) == null || !unlocked(w) || (w === 7 && world !== 7)) continue;
      const voted = opt(index) > 0 && opt(index+1) === Math.floor((snapshot+shift)/WEEK);
      add("ballot"+w,"weekly",tr("Голосование W","Bonus ballot W")+w,
        voted ? tr("Голос учтён","Vote cast") : tr("Выбрать бонус в городе","Vote for a bonus in town"),voted,{world:w},boundary(snapshot,WEEK,shift));
    }
    if (opt(93) != null && opt(76) != null) {
      let detail = tr("Пропуска · ","Passes · ") + opt(76);
      const ends = list(get("servervars")?.HappyHours).map(number).filter(v=>v>0 && v<=604800);
      const week = Math.floor(nowMs/WEEK)*WEEK;
      const next = ends.map(v=>advance(week+v*1000,nowMs,WEEK)).sort((a,b)=>a-b)[0];
      if (next && opt(93)) detail += next-nowMs <= 3600000 ? tr(" · счастливый час идёт"," · Happy Hour now") :
        tr(" · начало в "," · starts at ") + new Date(next-3600000).toLocaleString(lang === "ru" ? "ru-RU" : "en-GB",
          {weekday:"short",hour:"2-digit",minute:"2-digit"});
      add("dungeon","weekly",tr("Подземелья · счастливый час","Dungeon Happy Hour"),detail,!opt(93));
    }
    const unlinks = number(get("Divinity")?.[38]);
    if (unlinks != null && skill(14)>1) add("divinity","weekly",tr("Смена божеств","Divinity unlinks"),
      tr("Осталось отвязок · ","Unlinks left · ")+unlinks,unlinks<=0,{world:5,optional:true});
    if (opt(370) != null && (opt(369)>0 || players.some(p=>number(p.kla?.[263]?.[0]) != null && number(p.kla[263][0])<=0))) {
      const attempts = Math.max(0,1-opt(370));
      add("emperor","daily",tr("Император","Emperor showdown"),remaining(attempts),attempts === 0,{world:6});
    }
    const discount = number(get("Spelunk")?.[18]?.[23]);
    if (discount > 0 && opt(480) != null) {
      const max = 8*discount, current = Math.min(max,Math.max(0,opt(480)));
      add("spree","daily",tr("Скидки мастер-классов","Daily Shopping Spree"),
        tr("Покупок со скидкой осталось · ","Discounted purchases left · ")+(max-current),current===max,{current,max,tool:"masterclass"});
    }
    if (world >= 7) {
      const rolls = number(get("Research")?.[7]?.[2]);
      if (rolls != null) add("research","daily",tr("Наблюдения","Research observations"),remaining(rolls),rolls<=0,{world:7});
      if (opt(410) != null) {
        const total = players.reduce((sum,p)=>sum+(number(p.levels?.[19])||0),0);
        const max = number(get("Rift")?.[0]) >= 15 && total >= 500 ? 8 : 5;
        const current = Math.max(0,Math.min(max,opt(410)));
        add("pages","daily",tr("Страницы спелеологии","Spelunking pages"),tr("Прочитано · ","Read · ")+current+"/"+max,
          current===max,{current,max,world:7});
      }
    }
    // These accumulate. A nonzero count means there is something to collect or encounter.
    const mini = [[3,96,10,.55,"Dilapidated Slush"],[4,98,8,.5,"Mutated Mush"],[5,225,6,.5,"Domeo Magmus"],[6,226,6,.5,"Demented Spiritlord"]];
    const available = mini.filter(([w,i])=>w<=world && opt(i)!=null).map(([,i,cap,pow,name]) =>
      [name,Math.min(cap,Math.floor(Math.pow(Math.max(0,opt(i)-3),pow)))]);
    if (available.length) add("miniboss","other",tr("Мини-боссы W3–W6","W3–W6 minibosses"),
      available.map(([name,count])=>name+" ×"+count).join(" · "),available.every(([,count])=>count===0),{},daily);
    let total = 0, ready = 0, soonest = Infinity;
    for (const p of players) {
      for (const trap of list(get("PldTraps_"+p.i))) {
        const map = number(trap?.[0]), elapsed = number(trap?.[2]), duration = number(trap?.[6]);
        if (map == null || map < 0 || elapsed == null || elapsed < 0 || !(duration > 0)) continue;
        total++;
        if (elapsed >= duration) ready++;
        else soonest = Math.min(soonest,duration-elapsed);
      }
    }
    if (total) {
      const next = snapshot != null && Number.isFinite(soonest) ? snapshot+Math.round(soonest*1000) : null;
      let detail = tr("Можно забрать · ","Ready to collect · ")+ready+"/"+total;
      if (next && next > nowMs) detail += tr(" · следующая через "," · next in ")+duration(next-nowMs);
      add("traps","other",tr("Ловушки","Traps"),detail,ready===0,{world:3},next);
    }
    // Keep the 20-book target consistent with Library Advisor, without estimating book speed here.
    const books = opt(55);
    if (books != null && number(get("Tower")?.[1]) > 0) {
      const guaranteed = number(get("Lab")?.[16]?.[3]) === 1;
      const target = guaranteed ? 20 : 1;
      add("books","other",tr("Библиотека талантов","Talent library"),
        tr("Доступно книг · ","Checkouts · ")+books+(guaranteed ? tr(" · цель 20"," · target 20") : ""),
        books < target,{world:3,tool:"library"},null);
    }
    const pile = get("SailChests"), sailing = get("Sailing");
    if (pile && typeof pile === "object" && sailing && skill(13)>1) {
      const count = list(pile).filter(row=>list(row).length >= 4).length;
      const waiting = list(get("Boats")).filter((boat,i)=> i<20 && i<=(number(sailing[2]?.[1]) ?? 19) &&
        number(boat?.[3])>0 && number(boat?.[2])>=2).length;
      add("chests","other",tr("Сундуки мореплавания","Sailing chests"),
        tr("На берегу · ","On shore · ")+count+tr(" · на лодках · "," · on boats · ")+waiting,
        !count && !waiting,{world:5,tool:"sail"},null);
    }
    const arcade = number(get("TimeAway")?.Arcade);
    if (arcade > 0 && snapshot != null && arcade*1000 <= snapshot) {
      // 48 h base plus up to ten stamp hours. Show both bounds rather than guessing stamp bonuses.
      const elapsed = snapshot - arcade*1000;
      const detail = tr("Со сбора прошло ","Last claim ")+duration(elapsed)+tr(" · лимит 48–58 ч"," ago · cap 48–58h");
      add("arcade","other",tr("Шарики аркады","Arcade balls"),detail,elapsed < 2*DAY,
        {world:2,optional:true},elapsed < 2*DAY ? arcade*1000 + 2*DAY : null);
    }
    return rows;
  }
  const api = {resets,evaluate};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Reminders = api;
})(globalThis);
