# IdleOn miniToolBox

**Live page: https://stimdesu.github.io/idleon-minitoolbox/**

Small Legends of Idleon tools in one repository, under one header. Set the account (IdleOn Efficiency username or
raw save JSON) and the language once; every tool gets them.

[Вспомогательный оверлей](overlay/) объединяет лабораторию и шестерёнки. [Скачать для Windows](https://stimdesu.github.io/idleon-minitoolbox/overlay/overlay.zip)

| Folder | Tool | Page |
|---|---|---|
| [account/](account/) | Account Advisor, cross-world priorities, talent transfers and save comparison | [/account/](https://stimdesu.github.io/idleon-minitoolbox/account/) |
| [craft/](craft/) | Craft Planner: anvil crafts, materials, forge smelting | [/craft/](https://stimdesu.github.io/idleon-minitoolbox/craft/) |
| [masterclass/](masterclass/) | MasterClass Advisor, class upgrades, resources and talent comparisons | [/masterclass/](https://stimdesu.github.io/idleon-minitoolbox/masterclass/) |
| [library/](library/) | Library Advisor, character and preset priorities, talent breakpoints and checkout timing | [/library/](https://stimdesu.github.io/idleon-minitoolbox/library/) |
| [sailing/](sailing/) | Sailing Optimizer: fleet, captain assignments, island routes and artifact chances | [/sailing/](https://stimdesu.github.io/idleon-minitoolbox/sailing/) |
| [cooking/](cooking/) | Cooking Planner: kitchen upgrades, pet inventory, fenceyard, spice swaps and arena/territory teams, speed breakdown, meal leveling and recipes | [/cooking/](https://stimdesu.github.io/idleon-minitoolbox/cooking/) |
| [stats/](stats/) | Stat Finder: every bonus source of a stat, with values from your save | [/stats/](https://stimdesu.github.io/idleon-minitoolbox/stats/) |
| [items/](items/) | Item Guide: what every stored item is for; turn in / use / keep / sell, drop filter advice | [/items/](https://stimdesu.github.io/idleon-minitoolbox/items/) |
| [cogs/](cogs/) | Cogtimizer: construction cog board optimizer (fork of Monoblos → tkprocat, MIT) | [/cogs/](https://stimdesu.github.io/idleon-minitoolbox/cogs/) |
| [lab/](lab/) | Lab Route: World 4 Laboratory placement | [/lab/](https://stimdesu.github.io/idleon-minitoolbox/lab/) |
| [stars/](stars/) | Star Chart: constellations per character | [/stars/](https://stimdesu.github.io/idleon-minitoolbox/stars/) |
| — | Russian translation (Steam mod, separate repo, link only) | [IdleOn-Rusificator](https://github.com/StimDesu/IdleOn-Rusificator) |

The tools used to live in their own repositories; they were moved here with `git subtree` (history kept).

## How it works

- `index.html` (the hub) opens each tool in a frame from its folder. Same origin, so the hub hides the tool's own
  header, fills in the username or save and switches the language (`TOOLS` list in `index.html`).
- Every tool also works on its own page: `/<folder>/`; `/<folder>/#Username` loads a profile.
- One GitHub Pages workflow (`.github/workflows/pages.yml`) publishes the whole repository as is. Built pages
  (`<folder>/index.html`) are committed, so there is no build step on the server.
- Every page has EN / RU and a light / dark theme switch (`shared/theme.js`, one choice for all pages; Cogtimizer keeps its own look).
- Local preview: `python -m http.server 8771` in the repository root, then open `http://localhost:8771/`.

## Shared code

`shared/` holds the Python helpers every data extractor uses: `asar.py` (read `resources/app.asar`), `pak.py`
(assets in `lib/default.pak`), `gamecode.py` (`read_game`, `literal`, `Assets`), `items.py` (all item definitions),
`quests.py` (quest dialogue lines). Each `<tool>/tools/extract.py` adds `../../shared` to `sys.path`.
Game data always comes from the installed Steam game; Russian texts from `../IdleOn-Rusificator/translation`
(next to this repository).

## Rebuild after a game patch

    python craft/tools/extract.py    && python craft/build.py
    python cooking/tools/extract.py  && python cooking/build.py
    python stats/tools/extract.py    && python stats/build.py
    python items/tools/extract.py    && python items/build.py

`build.py` reads paths relative to its own folder, so it runs from anywhere. Cogtimizer, Lab Route and Star Chart
are plain static pages.

Adding a new tool: [NEW_TOOL.md](NEW_TOOL.md). Game formula notes: [cooking/docs/GAME_FORMULAS.md](cooking/docs/GAME_FORMULAS.md).

Legends of Idleon and its art belong to Lavaflame2; these are unofficial fan tools.

[План развития инструментов](ROADMAP.md)
