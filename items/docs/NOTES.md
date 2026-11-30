# Item Guide — working notes (breadcrumbs)

Lives in idleon-minitoolbox/items (published with the hub, no separate Pages). Written so the next session doesn't have to re-read N.js. Built 2026-12-01 against game build 26365625.
Shared formula notes for all tools: `D:\git\IdleOn-CookingPlaner\docs\GAME_FORMULAS.md`.

## Pipeline

- `shared/gamecode.py` (repo root `shared/`, used by every tool): reads `N.js` + `default.pak` from `resources/app.asar`
  (`app.asar.ru-backup` wins when the Rusificator is installed); `literal(njs, name)` parses
  `X.<name>=function(){return [...]}`; `Assets` pulls PNGs `assets/data/<ItemId>.png` from the pak.
- `shared/items.py`: every `addNewEquip/Item/Consumable/Quest("Id", e)` definition (fields `displayName, Type, typeGen,
  ID, sellPrice, lvReqToCraft, desc_line1..8, Effect/Amount/Trigger/Cooldown`, equipment stats).
- `shared/quests.py`: every dialogue line `addLine_ItemsAndSpaceRequired({...QuestName})` / `addLine_Custom({...})`
  (JS object literal -> JSON; keys quoted, `!0/!1` -> true/false). `ItemTypeReq`/`ItemNumReq` are the items,
  `ConsumeItems` whether they are taken. NPC = QuestName without trailing digits.
- `tools/extract.py` builds `src/data.json` (items with `u` = uses by kind, quests, bubble/vial/salt names, sets,
  statues, anvil grid, `recipes` = product -> [tab, index, Smithing level, materials], `dr_from` = drop sources,
  `cx` = other code references) and `img/items.webp` (72 px cells: the game PNGs as is, no resampling; lossless
  WebP ~630 KB). The page shows icons at 36 px (exact half) and 72 px in the item card — see NEW_TOOL.md "Pixel art".
- `build.py` inlines data into `src/template.html` -> `index.html`.
- Dump N.js for grepping: `python -c "import sys;sys.path.insert(0,'items/tools');import gamecode;n,p=gamecode.read_game(r'D:\Games\SteamLibrary\steamapps\common\Legends of Idleon');open('N.js','w',encoding='utf-8').write(n)"`.
  N.js is one 25 MB line: search with Python `re`, never `\w*foo\w*` (catastrophic backtracking, >2 min).

## Where things are in N.js

| What | Where | Notes |
|---|---|---|
| Anvil recipes | `ItemToCraftNAME[tab][i]`, `ItemToCraftCostTYPE[tab][i] = [[item, qty]...]` | same as craft planner |
| Bubbles | `AlchemyDescription[0..3][i]`, cost items in columns 5..8 (`LiquidN` = cauldron water, skip) | infinite sink |
| Vials | `AlchemyDescription[4][i]` (name col 0), item `AlchemyVialItems[i]` | max Lv 13 (`13>CauldronInfo[4][i]` in code) |
| Stamp material | stamp item `desc_line1` = CSV row; field 5 = material, field 11 = bonus text | |
| Refinery | `RefineryInfo[i]`: items 0..5, qtys 6..11, product 12 | |
| Construction | `TowerInfo[i]` cols 4,5 = salt costs | |
| Salt lick | `SaltLicks[i] = [item, text, base, ?, maxLv, ?]`; save `SaltLick[i]` | |
| Lab chips / jewels | `ChipDesc` cost pairs 3/4, 5/6, 7/8; `JewelDesc` 5/6, 7/8, 9/10, name col 11 | |
| Post office | `PostOfficePossibleOrders` | shown as a dim note only |
| Town shops | `ShopNames[town]` | "can buy more" note |
| Equipment sets | CustomMap `EquipmentSets` (`Ma.EquipmentSets=function(){var e=new l;return e.h.COPPER_SET=[...]`) | permanent ones: save `OptLacc[379]` CSV (`_customBlock_GetSetBonus` "Bonus") |
| Monster drops | CustomMaps `MonsterDrops[mobId] = [[item, chance, qty, quest]...]`, `DropTables[DropTableN]` (nested) | mob names: `addNewMonster("id",{Name:"..."})` |
| Quests | dialogue lines, see quests.py | RU text = `IdleOn-Rusificator/translation/dialogue.json[DialogueText]` |
| Bag ID -> item | `PlayerCapacities` (`[key, ?, "InvBagN"]`) | the game checks the item's `ID` field |
| Statue EXP | `ArbitraryCode("StatueExpReq"+i)` = `round(lv^1.17 * 1.35^(lv/10) + 1)` | deposit adds `qty * (1 + .1*onyx + .15*zenith) * RoyalG("StatueEXPmulti")`; page ignores the multipliers -> "at least" |
| Drop filter | `PrinterXtra[120 + i]`, i < `Thingies("Filterslots")` = min(144, 64 + 16·EventShop8 + 16·EventShop17 + 32·Have_bon_f) | filtered items are spliced out of `MonsterDropDL` when a mob drops |
| Item tooltip "already used" checks | N.js ~6.98M..7.00M (`"Bring_this_stamp_to_Mr_Pigibank"`, `"ZqXdThis_Bag_has_already_been"`…) | the page copies these rules, list below |

## "Already used" rules (copied from the item tooltip code)

- Stamp (`aStamp`): `StampLevelMAX` (save `StampLvM`) `[floor(ID/1000)][ID%1000] > 0` -> already turned in (Mr Pigibank, W1).
- Inventory bag (`aInventoryBag`): `InvBagsUsed_N` has key `String(ID)` -> used on that character. Slots = `lvReqToCraft`.
- Storage chest (`aStorageChest`): `InvStorageUsed` has key `String(ID)`. Slots = `lvReqToCraft`.
- Carry bag (`aCarryBag`): capacity `lvReqToEquip`, category `Class`; used when `MaxCarryCap_N[Class] >= capacity`.
- Anvil recipe (`aRecipe`): tab = `Speed`, index = `Reach` -> `ItemToCraftNAME[tab][index]`; known when `AnvilCraftStatus[tab][index] >= 0`.
- Anvil tab item (`ANVIL_EXPANSION`, `EquipmentSmithingTabsN`): open when `CYAnvilTabsOwned >= N` (craft planner logic).
- Premium hat (`aHelmetMTX`): Hat Rack = `Spelunk[46]` (list of ids), system on when `KillsLeft2Advance[50][0] <= 0`
  (`Gallery("PremHatBonusesSystemON")`); `lvReqToCraft == 69420` -> can't be racked.
- Cape (`aCape`): Cape Vine = `Spelunk[54]`, on when `KLA[100][0] <= 0`.
- Trophy: Gallery podiums `Spelunk[16]` hold trophy numbers (`"Trophy"+n`); nametag: `Spelunk[17][n]` = copies 0..5
  (`"EquipmentNametag"+n`, n=6 -> `EquipmentNametag6b`), bonus ×1/1.6/2/2.3/2.5; Gallery on when `KLA[250][0] <= 0`.
  KLA is per character (`KLA_N`); the page treats a system as on if any character passed it.
- Quests: `QuestComplete_N[questName]`: 1 done, 0 taken (open), -1/absent not started. Quests are per character,
  but the account credit is not: `_customEvent_TomeQTY` sets `TomeQTY[4]` = number of quests in
  `SceneNPCquestOrder` that ANY character has completed (inner loop over characters with `break`), and
  `ArbitraryCode("TotalQuestsComplete")` returns `TomeQTY[4]` (used by the Tome and talents 617/618/658).
  So a quest done once counts for the account; repeating it on other characters only gives its rewards.

## Advice rules (advise() in the template)

Verdict priority: act (turn in) 7 > need 6 > use 5 > keep 4 > craft 3 > sell 2 > free 1; the highest signal wins.
Item references (`ref()`, `data-tip`) show an item card on hover/focus: icon 72 px, recipe (tab, Smithing level, known or
not from `AnvilCraftStatus`, materials with what you own), equipment stats, description, sell price.
- Collections above -> act or sell. Statues: always act, plus Monolith1 note if open (`CustomArray` "Unique_Statues_in_Inv" 17).
- Quest taken (0) on some character -> need. Quest done by no character -> need (account credit, see above).
  Done by some -> info listing who hasn't done it (rewards only). Done by everyone and nothing else -> sell.
- Anvil recipes use it and nothing stronger applies -> verdict "craft" (for crafts) with chips of the products.
- Bubbles, vials < 13, stamp material, refinery, construction, salt lick < max, ores -> keep.
- Golden food -> keep (never consumed, bonus grows with stack). Boost/health food, stones, obols, gear -> free.
- `desc` contains `Hold_down` -> use (time candy / sand of time -> use with "use when you like"); `lvReqToCraft == "NPC"` -> token, act.
- No uses at all: `cx == 0` (no other string reference in N.js outside defs / drop tables / indexed lists) and
  category resource/quest/other -> sell ("vendor trash", e.g. Gel Chunk, Galactic Leaf); `cx > 0` -> "special mechanic, keep".
- Drop filter: droppable (`dr_n`) + sell -> suggest; in filter + act/need/keep -> warning.

## Save keys used

`ChestOrder/ChestQuantity` (storage), `InventoryOrder_N/ItemQTY_N`, `EquipOrder_N/EquipQTY_N` (worn, hidden by default),
`playerNames`, `StampLvM`, `InvBagsUsed_N`, `InvStorageUsed`, `MaxCarryCap_N`, `AnvilCraftStatus`, `CYAnvilTabsOwned`,
`StatueLevels_0` ([lv, exp]), `CauldronInfo[4]` (vial levels), `SaltLick`, `OptLacc[379]`, `Spelunk[16/17/46/54]`,
`KLA_N`, `QuestComplete_N`, `PrinterXtra[120..263]`, `Cards1` (Slab: items ever looted).
Raw saves from some exporters store arrays as objects `{"0":…, "length":n}` — `list()` handles both.

## Not done / ideas

- Obols: compare with equipped / family obols; storage obols (`ObolInvOr`) are not listed.
- Equipment: compare with what each character wears (power score) to call old gear surplus.
- Exact drop filter slot count (needs EventShopOwned decoding).
- Statue EXP multipliers (onyx/zenith/RoyalG) and the `StatueStartEXP` bubble discount.
- Quest chains: "not started" quests behind a prerequisite aren't distinguished.
- Uses not indexed: W5+ systems that consume items through code, not lists (Sailing, Gaming, Sneaking…) — `cx` > 0 flags them.
