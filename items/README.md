# IdleOn Item Guide

What every item in your Legends of Idleon storage and character inventories is for, and what to do with it.
EN / RU. Load by IdleOn Efficiency username or paste the raw save JSON.

For each item the page shows where it is (storage / which character), what the game uses it for and a verdict:

| Verdict | Meaning | Examples |
|---|---|---|
| **turn in** | a collection still wants it | stamp not in the collection yet, inventory bag not used on some characters, storage chest, carry bag that raises someone's capacity, anvil recipe, anvil tab, statue (with "→ at least Lv N from this stack"), premium hat for the Hat Rack, cape for the Cape Vine, trophy / nametag for the Gallery, NPC tokens |
| **needed** | a quest wants it and is taken on some character, or no character has done it yet (a quest counts for the account once any character completes it) | Speccius: 100 kebabs + 50 Crabby Cakey; Monolith1: 17 different statues |
| **use** | hold it down in the inventory | time candy, gems, EXP balloons, card packs, coupons, boxes |
| **keep** | it feeds something that never ends or isn't maxed | alchemy bubbles, vials below Lv 13, stamp material upgrades, refinery, construction, salt lick, ores, golden food |
| **for crafts** | nothing else needs it, but anvil recipes do: the products are shown with icons, hover for the item card (recipe, Smithing level, materials you have) | TV Remote after the World 4 entry quest |
| **surplus** | nothing needs it any more | duplicate stamp, bag used on every character, hat already on the rack, quest item whose quests are all done, monster drops the code never uses |
| **your call** | no strong signal | equipment, health/boost food, upgrade stones, obols |

The **drop filter** block lists what is in your filter now, filtered items you still need (warning) and surplus
items that monsters drop (worth adding). With no save loaded the page is a searchable catalog of all items.

Everything comes from the game code (`N.js` and `default.pak` inside the Steam build): item definitions, recipes,
quests, alchemy, stamps, refinery, lab, sets, monster drop tables, and the "already used" checks that the game's own
item tooltip makes. Verdicts are advice, not rules.

## Update after a game patch

    python items/tools/extract.py      # reads the installed game -> src/data.json, img/items.webp, img/favicon.png
    python items/build.py              # src/template.html + src/data.json -> index.html

Russian names and texts come from the [IdleOn-Rusificator](https://github.com/StimDesu/IdleOn-Rusificator) dictionaries.
How each piece was found in the game code, save keys and the advice rules: [docs/NOTES.md](docs/NOTES.md).

Lives inside [IdleOn miniToolBox](https://github.com/StimDesu/idleon-minitoolbox) (folder `items/`), page: https://stimdesu.github.io/idleon-minitoolbox/items/. Legends of Idleon and its art belong to Lavaflame2.
