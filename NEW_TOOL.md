# Adding a new tool

The short path, so a new tool costs little: copy the newest tool, change its data and its view, register it in the hub.

## 1. Start from `items/` (the newest and smallest full template)

    items/
      tools/extract.py   reads the game -> src/data.json (+ img/*.webp icon atlas)
      src/template.html  the page; `__DATA__` is replaced by data.json
      build.py           template + data -> index.html
      docs/NOTES.md      breadcrumbs: where the data lives in N.js, save keys, rules
      README.md

Copy it to `<new>/`, keep `build.py` as is, rewrite `extract.py` and the view part of the template.

What the template already has (keep it, the hub relies on the ids):
- header `.wrap > header` with `.lang` EN/RU buttons; texts in `T.en` / `T.ru`, `data-i` attributes;
- the load card `div.card` with `#nickForm`, `#nick`, `#nickBtn`, `#save`, `#go`, `#file`, `#forget`, `#msg`;
- `loadNick()` (IdleOn Efficiency CDN with a cache-busting query), `load()` for raw JSON, `#Nick` in the URL;
- `asArr()` / `list()` that read both save styles (JSON strings, and arrays stored as `{"0":…,"length":n}`);
- localStorage keys with a short per-tool prefix (`ig-lang`, `ig-src`, `ig-save`, `ig-nick`): pick a new prefix;
- the colour tokens / fonts shared by all tools, with light + dark palettes: `:root` (light),
  `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){…}}` and `:root[data-theme="dark"]{…}`;
- the theme switch: `<script src="../shared/theme.js"></script>` in `<head>` and
  `<button type="button" class="theme-btn" data-theme-btn></button>` next to `.lang`. One choice for all pages
  (localStorage `idleon-theme`: auto / light / dark), synced live with the hub and its frames.

For live updates, expose `window.refreshToolbox(rawText)` in each tool. The hub uses the normal import controls once and calls this function for later saves from the same account. Parse the fresh data, invalidate cached results, preserve the current view and user overrides, and render again. Return a promise for asynchronous work and reject it on failure. Inactive tools receive the latest save when opened.

## 2. Game data

- `sys.path` already points at `../../shared`: `read_game(game)` -> N.js text + default.pak; `literal(njs, "ListName")`
  for `X.ListName=function(){return [...]}`; `Assets(njs, pak).image("assets/data/<Id>.png")`; `items.parse(njs)`
  for every item; `quests.parse(njs)` for quest lines; `map_entries()` in `items/tools/extract.py` for CustomMaps.
- Before searching N.js, read `cooking/docs/GAME_FORMULAS.md`, `items/docs/NOTES.md` and `cooking/docs/bonus_index.json`
  (every bonus text, `python cooking/tools/bonus_index.py --find "<text>"`). N.js is one 25 MB line: use Python `re`,
  avoid leading `\w*` patterns.
- Russian: `../IdleOn-Rusificator/translation/*.json` (items.json by display name, item_desc.json by desc lines joined
  with `|`, dialogue.json, lists.json, npcs.json, monsters.json).
- Icons: an atlas in lossless WebP (`method=6`) is ~3x smaller than PNG.

## Pixel art must never be distorted

Game sprites are pixel art. Almost every item PNG is 72×72 and drawn at 2× (a 36×36 picture with 2×2 pixels);
a few are 1×, 3× or 4×. Rules:
- **Extract as is.** Copy the game PNG into the atlas at its own size: no crop + resize, no `thumbnail()`, no LANCZOS.
  If something must shrink, only by an integer factor with `Image.NEAREST`.
- **Show at 1× or an exact integer fraction / multiple** of the stored size: a 72 px cell at 72 px (1:1) or 36 px
  (exactly ½), or 144 px (2×). Never 32, 48, 20… — a non-integer factor makes some pixels wider than others.
  Do the math in `background-size` (`cols * shown size`) so the cell lands on whole pixels.
- `image-rendering: pixelated` for 1:1 and upscales; for the exact ½ downscale `auto` is also exact for 2× art
  (it averages identical 2×2 blocks) and smoother for the few 1× icons.
- Check: open the page, zoom the screenshot on an icon — every game pixel must be a square of the same size.

## 3. Register in the hub

`index.html`, `TOOLS` list: `{ id, icon:"<id>.png", url:"<folder>/", hashNick:true, langKey:"<p>-lang", srcKey:"<p>-src",
hide:".wrap > header, .wrap > div.card:has(#nickForm)", nick:{ input:"#nick", form:"#nickForm" }, raw:{ input:"#save", btn:"#go" },
en:{name, desc}, ru:{name, desc}, tags:["nick","raw","enru"] }`. Icon: 72×72 PNG from the game assets in `img/`.
Add a row to the README table.

## 4. Check and ship

`python -m http.server 8771` in the root (preview config "minitoolbox"), open `/#<id>` with an account set, check that
the tool's header is hidden and the data loads; then commit and push: Pages deploys the whole repository.
