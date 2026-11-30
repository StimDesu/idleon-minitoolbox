// EN / RU texts for the Lab Route page. Static markup uses data-i (text), data-i-html (markup),
// data-i-ph (placeholder), data-i-aria (aria-label); app.js calls t(key, ...args).
// The language is kept in localStorage "lr-lang" (the hub sets it and clicks .lang buttons).
const LAB_T = {
  en: {
    sub: "World 4 Laboratory chain planner. Shows the real map of bonuses and jewels, imports your characters' current positions and finds the route that connects the most.",
    in_browser: "Everything runs in your browser",
    s1: "1. Load the account", tab_name: "Profile name", raw_ph: "Paste the Raw Game JSON from IdleOn Efficiency",
    open_file: "Open a JSON file", load_json: "Load raw JSON", user_ph: "Public profile name", load_profile: "Load profile",
    hint_profile: "Loads the profile published on IdleOn Efficiency. If the browser blocks the request, use the raw JSON.",
    note_pw: "Never enter a password. Loading by name needs a public profile; the raw JSON stays on your device.",
    s2: "2. Characters",
    note_width: "Line width follows the game's formulas: 50 + 2 px per Lab level, +30% from bought tube slots for the first characters and +2 px per Crystal3 level (max +50 px) from the save. To include the other personal bonuses and Bubo's Purple Tube, type the exact width from the list on the right of the Lab window. When linking to an already connected chain the game checks the width of the character being added, so the best order may differ from the slot order.",
    add_char: "＋ Add character", f_line_px: "Extra line width, px", f_line_pct: "Line width bonus, %", f_range_px: "Extra node range, px", f_range_pct: "Node range bonus, %",
    f_order: "Character order", o_optimal: "Optimal route", o_keep: "As in the account", o_wide: "Widest line first", f_time: "Search limit, seconds", solve: "Calculate route",
    note_calc: "Every link is checked by the game's rules. Character points are kept off the square node icons; identical coordinates are not repeated, and with equal coverage the search tries to spread characters apart.",
    jewels: "Unlocked jewels ", jewels_hint: "(check them if they were not recognised)",
    s3: "3. Mainframe map",
    note_map: "B — bonuses, J — jewels. The square node icons look like in the game; the highlighted area shows the capture radius. Placement points avoid the square B icons 82×82 and unlocked J jewels 68×68. The chain starts at the Prism (43, 229).",
    data_link: "Data and save parsing ↗",
    note_scroll: "Scroll the map sideways. The grid and labels are save coordinates; hover for X/Y. A character card shows the offset from the nearest node so you can move the point on the game map. The number on a character is its save slot; the route step is shown separately.",
    map_aria: "Laboratory coordinate map", coord_idle: "Map coordinates: hover for X/Y", coord: (x, y) => `Map coordinates: X ${x} · Y ${y}`,
    st_targets: "required and wanted targets", st_players: "characters in the chain", st_slack: "smallest margin, px",
    h_place: "Where to place characters",
    note_modes: "Pick a mode for every node: <b>required</b>, <b>wanted</b> or <b>exclude</b>. The optimizer meets the required targets first, avoids the excluded ones, then connects as many wanted ones as it can.",
    all_optional: "All available — wanted", no_targets: "Clear all targets", note_then: "Then mark single nodes as required or excluded.",
    foot: "The calculation reproduces the Mainframe geometry, the game's distance and the known Viral Connection / Pyrite Rhombol multipliers. The optimizer tries positions on nodes, jewels and points in between; beam search gives a strong candidate but does not prove the global optimum for every continuous coordinate and every hidden account bonus. Check line width and other modifiers against the game. Coordinates and descriptions come from IdleOn Toolbox data; the game and its assets belong to Lavaflame2.",
    // app.js
    char_n: (n) => `Character ${n}`,
    e_json: "Expected a save JSON object.", e_chars: "No character arrays Lv0_0, Lv0_1… in this JSON.",
    loaded: (src, n, c, j) => `Loaded from ${src}: ${n} characters, Lab levels, ${c} current coordinates and ${j} unlocked jewels.`,
    src_raw: "raw JSON", src_profile: (n) => `profile ${n}`,
    not_in_mf: "not in the Mainframe yet", from_raw: "from raw JSON", tube: (p) => ` · tube +${p}%`, example: "example values",
    lab_lv: "Lab level", width: "Line width", width_tip: "Width predicted by the game's formulas. Type the real number from the Lab window to set it exactly.",
    now: "Now", remove: (n) => `Remove ${n}`,
    prep: (n) => `Prepared ${n} candidate points · looking for the character order`,
    checked: (a, b, n) => `Checked ${a} of ${b} characters · ${n} candidate points`,
    v_noprism: "No valid position links to the Prism.", v_outside: (n) => `Character ${n}: point outside the Mainframe.`,
    v_blocked: (n) => `Character ${n}: point covered by a square node.`, v_same: (k) => `Characters stand on the same point (${k}).`,
    v_twice: (n) => `Character ${n} is added to the chain more than once.`, v_before: (n) => `Slot ${n} must fire before the chosen start from the Prism.`,
    v_reach: (n) => `Character ${n} does not reach the Prism.`, v_unlinked: (n) => `Character ${n} is not linked to the earlier part of the chain.`,
    v_parent: (n) => `The given parent of character ${n} does not make a link.`,
    e_map: "The node map did not load. Reload the page.", busy: "Calculating…", preparing: "Preparing the map and options…",
    secs: (a, b) => `${a} / ${b} s`,
    check_ok: (p, n, l) => `Link check passed: ${p}/${n} characters, ${l} links.`, check_bad: (e) => `Check failed: ${e}`,
    done: (s, r, rt, o, ot, x, c) => `Search finished in ${s} s. Required: ${r}/${rt}; wanted: ${o}/${ot}; excluded connected: ${x}. ${c}`,
    zone: (n, r) => `Node zone ${n} · radius ${r} px`, locked: " · locked", place_zone: (s) => ` · placement zone ${s}×${s}`,
    link: (a, b, s) => `Link ${a} → character ${b} · margin ${s} px`, prism: "Prism", char_l: (n) => `character ${n}`,
    player_tip: (nm, slot, step, w, x, y) => `${nm} · save slot ${slot} · route step ${step} · line ${w} px · coordinates ${x}, ${y}`,
    current_tip: (slot, nm, x, y) => `Now · save slot ${slot}: ${nm} · ${x}, ${y}`,
    lit: (r, rt, o, ot) => `${r}/${rt} req. · ${o}/${ot} wanted`,
    slot_no: "Number in the save", step_line: (s, i, from, w) => `step ${s} · ${i} links · from ${from} · line ${w} px`,
    d_locked: "locked", d_on: (s) => `connected · margin ${s} px`, d_excluded: "excluded", d_short: (g) => `short by ${g}`, s_closed: "closed", s_excl: "excl.",
    mode_aria: (n) => `Node mode ${n}`, m_req: "Req.", m_opt: "Wanted", m_exc: "Exclude",
    e_name: "Enter a public profile name.", loading_profile: "Loading the published IdleOn Efficiency profile…",
    e_profile: (m) => `The profile did not load: ${m}. Paste the raw JSON from IdleOn Efficiency.`,
    e_layout: "The built-in Laboratory map did not load. Reload the page."
  },
  ru: {
    sub: "Планировщик цепочки Laboratory для World 4. Показывает настоящую карту бонусов и самоцветов, импортирует текущие позиции персонажей и подбирает маршрут с максимальным охватом.",
    in_browser: "Всё считается в браузере",
    s1: "1. Загрузить аккаунт", tab_name: "Имя профиля", raw_ph: "Вставьте Raw Game JSON из IdleOn Efficiency",
    open_file: "Открыть JSON-файл", load_json: "Загрузить raw JSON", user_ph: "Имя публичного профиля", load_profile: "Загрузить профиль",
    hint_profile: "Загружается профиль, опубликованный на IdleOn Efficiency. Если браузер ограничит запрос, используйте raw JSON.",
    note_pw: "Не вводите пароль. Для запроса по имени нужен публичный профиль; raw JSON остаётся на устройстве.",
    s2: "2. Персонажи",
    note_width: "Ширина считается по формулам игры: 50 + 2 px за уровень Lab, +30% от купленных слотов труб для первых персонажей и +2 px за уровень Crystal3 (максимум +50 px) из сохранения. Чтобы учесть остальные персональные бонусы и Purple Tube Бубо, можно ввести точную ширину из списка справа в окне Lab. При связи с уже подключённой цепью игра проверяет ширину добавляемого персонажа, поэтому оптимальный порядок может отличаться от порядка слотов.",
    add_char: "＋ Добавить персонажа", f_line_px: "Доп. ширина линии, px", f_line_pct: "Бонус к ширине линии, %", f_range_px: "Доп. дальность нод, px", f_range_pct: "Бонус к дальности нод, %",
    f_order: "Порядок персонажей", o_optimal: "Оптимальный маршрут", o_keep: "Как в аккаунте", o_wide: "Сначала широкая линия", f_time: "Лимит поиска, секунд", solve: "Рассчитать маршрут",
    note_calc: "Расчёт проверяет каждую связь по правилам игры. Точки персонажей вынесены за квадратные иконки нод; одинаковые координаты не повторяются, а при равном охвате поиск старается разнести персонажей.",
    jewels: "Открытые самоцветы ", jewels_hint: "(проверьте, если они не распознаны)",
    s3: "3. Карта Mainframe",
    note_map: "B — бонусы, J — самоцветы. Квадратные иконки нод повторяют их вид в игре; подсвеченная область показывает радиус захвата. Точки установки обходят квадратные иконки B 82×82 и открытые самоцветы J 68×68. Старт цепи — Prism (43, 229).",
    data_link: "Данные и разбор сохранения ↗",
    note_scroll: "Прокручивайте карту по горизонтали. Сетка и подписи — координаты из сохранения; наведите курсор для X/Y. В карточке персонажа указано смещение от ближайшей ноды, чтобы перенести точку на игровую карту. Номер на персонаже остаётся номером его слота в сохранении; шаг маршрута показан отдельно.",
    map_aria: "Координатная карта лаборатории", coord_idle: "Координаты карты: наведите курсор для X/Y", coord: (x, y) => `Координаты карты: X ${x} · Y ${y}`,
    st_targets: "обязательные и желательные цели", st_players: "персонажей в цепи", st_slack: "минимальный запас, px",
    h_place: "Куда поставить персонажей",
    note_modes: "Для каждой ноды выберите режим: <b>обязательная</b>, <b>желательная</b> или <b>исключить</b>. Оптимизатор в первую очередь выполняет обязательные цели, избегает исключённых, затем подключает максимум желательных.",
    all_optional: "Все доступные — желательные", no_targets: "Снять все цели", note_then: "Затем назначьте отдельным узлам обязательный или исключённый режим.",
    foot: "Расчёт воспроизводит геометрию Mainframe, дистанцию игры и известные множители Viral Connection / Pyrite Rhombol. Для оптимизации перебираются позиции на узлах, самоцветах и промежуточных точках; beam search даёт сильный кандидат, но не доказывает глобальный оптимум для всех непрерывных координат и всех скрытых бонусов аккаунта. Ширину линии и дополнительные модификаторы сверяйте с игрой. Координаты и описания получены из данных IdleOn Toolbox; игра и её ресурсы принадлежат Lavaflame2.",
    char_n: (n) => `Персонаж ${n}`,
    e_json: "Ожидался JSON-объект сохранения.", e_chars: "Не найдены массивы персонажей Lv0_0, Lv0_1… в этом JSON.",
    loaded: (src, n, c, j) => `Загружено из ${src}: ${n} персонажей, Lab-уровни, ${c} текущих координат и ${j} открытых самоцветов.`,
    src_raw: "raw JSON", src_profile: (n) => `профиль ${n}`,
    not_in_mf: "ещё не в Mainframe", from_raw: "из raw JSON", tube: (p) => ` · труба +${p}%`, example: "параметры для примера",
    lab_lv: "Уровень Lab", width: "Ширина линии", width_tip: "Предсказанная ширина по формулам игры. Введите фактическую цифру из окна Lab, чтобы задать точное значение.",
    now: "Сейчас", remove: (n) => `Удалить ${n}`,
    prep: (n) => `Подготовлено ${n} точек-кандидатов · ищем порядок персонажей`,
    checked: (a, b, n) => `Проверено ${a} из ${b} персонажей · ${n} точек-кандидатов`,
    v_noprism: "Не найдено ни одной допустимой позиции для связи с Призмой.", v_outside: (n) => `Персонаж ${n}: точка вне Mainframe.`,
    v_blocked: (n) => `Персонаж ${n}: точка перекрыта квадратной нодой.`, v_same: (k) => `Персонажи стоят в одной точке (${k}).`,
    v_twice: (n) => `Персонаж ${n} добавлен в цепь больше одного раза.`, v_before: (n) => `Слот ${n} должен сработать раньше выбранного старта от Призмы.`,
    v_reach: (n) => `Персонаж ${n} не достигает Призму.`, v_unlinked: (n) => `Персонаж ${n} не связан с предыдущей частью цепи.`,
    v_parent: (n) => `Указанный родитель персонажа ${n} не образует связь.`,
    e_map: "Карта узлов не загружена. Обновите страницу.", busy: "Идёт расчёт…", preparing: "Подготовка карты и вариантов…",
    secs: (a, b) => `${a} / ${b} с`,
    check_ok: (p, n, l) => `Проверка связей пройдена: ${p}/${n} персонажей, ${l} связей.`, check_bad: (e) => `Проверка не пройдена: ${e}`,
    done: (s, r, rt, o, ot, x, c) => `Поиск завершён за ${s} с. Обязательные: ${r}/${rt}; желательные: ${o}/${ot}; исключённых подключено: ${x}. ${c}`,
    zone: (n, r) => `Зона ноды ${n} · радиус ${r} px`, locked: " · не открыт", place_zone: (s) => ` · зона установки ${s}×${s}`,
    link: (a, b, s) => `Связь ${a} → персонаж ${b} · запас ${s} px`, prism: "Призма", char_l: (n) => `персонаж ${n}`,
    player_tip: (nm, slot, step, w, x, y) => `${nm} · слот сохранения ${slot} · шаг маршрута ${step} · линия ${w} px · координаты ${x}, ${y}`,
    current_tip: (slot, nm, x, y) => `Сейчас · слот сохранения ${slot}: ${nm} · ${x}, ${y}`,
    lit: (r, rt, o, ot) => `${r}/${rt} обяз. · ${o}/${ot} желат.`,
    slot_no: "Номер в сохранении", step_line: (s, i, from, w) => `шаг ${s} · ${i} связей · от ${from} · линия ${w} px`,
    d_locked: "не открыт", d_on: (s) => `подключён · запас ${s} px`, d_excluded: "исключён", d_short: (g) => `не хватает ${g}`, s_closed: "закрыт", s_excl: "искл.",
    mode_aria: (n) => `Режим узла ${n}`, m_req: "Обяз.", m_opt: "Желат.", m_exc: "Исключить",
    e_name: "Введите имя публичного профиля.", loading_profile: "Загружаю опубликованный профиль IdleOn Efficiency…",
    e_profile: (m) => `Профиль не загрузился: ${m}. Вставьте raw JSON из IdleOn Efficiency.`,
    e_layout: "Встроенная карта Laboratory не загрузилась. Обновите страницу."
  }
};
let labLang = (() => {
  try { const v = localStorage.getItem("lr-lang"); if (v === "en" || v === "ru") return v; } catch (e) {}
  return (navigator.languages || [navigator.language || "en"]).some((l) => /^ru\b/i.test(l)) ? "ru" : "en";
})();
function t(key, ...args) {
  const v = (LAB_T[labLang] || LAB_T.en)[key];
  return typeof v === "function" ? v(...args) : v == null ? key : v;
}
function applyLabStatic() {
  document.documentElement.lang = labLang;
  document.querySelectorAll("[data-i]").forEach((e) => { e.textContent = t(e.dataset.i); });
  document.querySelectorAll("[data-i-html]").forEach((e) => { e.innerHTML = t(e.dataset.iHtml); });
  document.querySelectorAll("[data-i-ph]").forEach((e) => { e.placeholder = t(e.dataset.iPh); });
  document.querySelectorAll("[data-i-aria]").forEach((e) => { e.setAttribute("aria-label", t(e.dataset.iAria)); });
  document.querySelectorAll(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === labLang)));
}
