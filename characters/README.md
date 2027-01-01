# Character optimizer

Open the [gear planner](https://stimdesu.github.io/idleon-minitoolbox/#characters/gear) or [card planner](https://stimdesu.github.io/idleon-minitoolbox/#characters/cards) in the hub. Select the characters to include. Auto reads each AFKtarget from the save. You can override an activity per character or for the whole selection. Activity overrides stay in this browser under a key derived from the first character. Unnamed rosters use session-only choices. Importing JSON into the standalone planner does not save another copy.

## Reading the forecast

The browser builds a fresh snapshot on every hub save update or JSON import. It reads current equipment and upgrades, obols, talent levels, available account bonuses, card ranks, chips and sets. PVStatList anchors the four saved primary stats when present. New gear and card bonuses enter the flat, equipment, percent and post-percent groups of TotalStats. An unexplained difference in the starting stat stays in the flat component. The combined column evaluates the full loadout in one pass.

Combat uses maximum normal hit damage, with separate base, percent and total groups, their diminishing returns, weapon power, class stat, speed, HP, MP and final multipliers. The two AFK combat options target damage or AFK rate. Mining, chopping, catching, fishing, trapping, worship, lab, cooking and spelunking use skill efficiency. Divinity has fixed AFK rate, so its forecast uses meditation EXP/h including the expected double-EXP claim. Drop, defence, accuracy, coin and EXP estimates reuse Stat Finder. Crystal cards prioritize spawn and loot with the drop multiplier shown separately. Dungeons offer card recommendations only.

Open **Forecast breakdown** to see how the current loadout was evaluated. Damage shows the four factors after caps. Efficiency shows selected terms including the common skill multiplier. Permanent plush tiers, daily gift gains, Ore Munch, event purchases and passive ore cards are separate sources for mining. Each reads the current save.

The browser rebuilds Tome progress, lab links and node effects, ribbons and meal mastery, shiny pets, sigils, artifact and set boosts, Divinity links, farming, research, Killroy records and eclipse skulls. Tome thresholds use total class levels. Star talent points and statues are evaluated for each character. Relative gains use the same groups and caps as the baseline.

These are projections. Live voting, temporary buffs, special forms and some late-game bonuses are unavailable or incomplete. The saved lab layout can differ from live connections near a range boundary. Tome progress is reconstructed, and the construction artifact uses saved player cog rates. Damage excludes crit rolls, hit timing, skill coefficients and map-specific exceptions. Skill efficiency alone cannot predict items per hour. Relative gains can also differ from the game near caps and breakpoints.

Manual calibration is optional. For an absolute comparison enter the in-game current maximum hit or skill efficiency with the saved loadout. Calibration preserves the estimated ratio above the formula's fixed offset. This assumes any missing factors stay constant. The number applies only to the same character and metric and is cleared by new save data.

## Gear and upgrade stones

- The plan covers eight worn slots. It reads EquipOrder, EMm0, chest and bag quantities and modifiers, class, level, the highest Smithing level, anvil tabs and known recipes. All selected characters share one stock pool. An unselected character's bag still counts. Their worn items are never allocated.
- The planner tests each slot against the current character and ranks the modeled relative gain. It allocates the largest available gain first and rechecks remaining stock. A greedy plan can miss a stronger combination. The default replacement threshold is 0.1%. Empty slots accept smaller gains.
- The next recipe may consume the replaced item. Disable that option to keep worn gear. Special gear is protected by default. Modified spare equipment can be worn and is excluded from ingredients. The optional deficit plan shows missing materials for currently unlocked recipes. Closest future goals use remaining inventory individually and are outside the budget.
- Stones are a separate step, limited by inventory and available slots. Default settings use main-stat stones and hold them when the next replacement consumes the item and each ingredient is at least 80% ready. The expected number of hits accounts for attempts ending when all slots fill. The displayed budget is an estimate, with one stone type per piece. It excludes risky and special stones. The guild bonus is included. Check the Gambit toggle if its base-point estimate differs from your account.
- Stones use expected successful applications and the mean of random stat rolls. Each slot shows the estimated effect of the replacement and stones separately. The planner makes no in-game changes.

## Sending a craft plan

Select all or a subset of characters and use the batch button below the totals. Each character also has a button for their own recipes. Only the final craft targets and relevant reservations cross into the Craft Planner. It expands recipes itself and checks the current save before crediting worn ingredients. Modified spares and equipment reserved to wear stay out of the ingredient pool.

Manual orders remain separate. By default a new transfer replaces the previous suggestions. Turn on the keep option to accumulate other slots. Sending the same slot twice updates it. The planner remembers the targets per named roster and recomputes quantities on refresh. Re-send to choose new targets after an upgrade. No save data is added to the URL.

## Cards

The shared Account Advisor rules calculate card levels, set ranks, passive unlocks and Lab chips. Cards display the in-game border for their star level. For modeled activities the search starts with the current deck on the proposed gear. It tests full decks after individual swaps, moves to doubled slots and set changes, keeping ties in place. Spare passive or empty slots can receive secondary bonuses. This is a local search. The individual card change compares just that swap on the current loadout. The separate card column includes the new set. Bonus priorities remain for dungeons, crystal mobs and incomplete saves.

## Update

Refresh the Item Guide and Account Advisor data and atlases first. The card extractor also uses the sibling Russian translation checkout.

```
python characters/gear_extract.py --game "<game folder>"
python characters/cards_extract.py "<game folder>"
python characters/skills_extract.py --game "<game folder>"
python characters/build.py
python craft/build.py
python account/build.py
node --test characters/*.test.js craft/tests/*.test.js account/tests/*.test.js
```

## Fishing

Open `#characters/fishing` in the hub. Regenerate the catalogue using
`python characters/fishing_extract.py --game "<game folder>"`.
The Steam client defines depth bonuses in FishingToolkit (maps 54, 55 and 61,
ordered by MapMonstersList), fish in FishPools and tackle in FishToolkitInfo.
FamValFishingToolkitOwned stores unlocked IDs, PVFishingToolkit_N the active pair.
Fishpaste972 increments for each active Fish2 event and resets on other species.

Each trial enumerates available tackle and locations. Equipment uses up to three
passes of single-slot improvements, alternating with deck optimization. This is
a local search. No crafting, stones or account changes are assumed. The hourly
estimate assumes survival and sustained food, using the character model and
optional current efficiency and AFK observations. It does not check map access.

## Profession goals

The Characters page stores each profile's EXP/efficiency selection per hero
and skill in ch-training. Rebuild both skills_extract.py and fishing_extract.py
after client data changes. skillxp.js models the skill-specific EXP multipliers,
ChanceToHarvest, HourlyKillRate and the expected double-EXP roll at claim.
harvest.js shares tackle, depth, timing and AFK rules with the fishing optimizer.

Auto compares eligible resources for each projected build using portal progress,
skill levels, multi-character gates, island, Equinox and cavern unlocks. Manual
targets can simulate unconfirmed maps. Fishing uses saved tackle here and also
offers a dedicated pool-wide tackle search. Existing equipment mode uses actual
items and skill tools from storage, bags and equipped slots. A greedy assignment
keeps one recipient per copy and checks direct swaps against the donor's slot
score. No recipes or stones are used in this mode. Rates assume full
survival and sustained food, before rounding small claims. Some account effects
(e.g. votes, event boosts, late-game progression, lab connections) are incomplete.
Trapping compares one basic 20-minute trap with prompt collection. Worship
uses completed waves, charge costs, capacity and natural recharge. Both fall
back to the multiplier per action when auto has no confirmed target. Divinity compares the
base rates of unlocked styles for personal points or EXP. EXP gear forecasts use
the saved style. Style changes are recommendations only.
