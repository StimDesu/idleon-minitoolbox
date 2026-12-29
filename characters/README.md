# Character optimizer

Open the [gear planner](https://stimdesu.github.io/idleon-minitoolbox/#characters/gear) or [card planner](https://stimdesu.github.io/idleon-minitoolbox/#characters/cards) in the hub. Select the characters to include. Auto reads each AFKtarget from the save. You can override an activity per character or for the whole selection. Activity overrides stay in this browser under a key derived from the first character. Unnamed rosters use session-only choices. Importing JSON into the standalone planner does not save another copy.

## Gear and upgrade stones

- The plan covers eight worn slots. It reads EquipOrder, EMm0, chest and bag quantities and modifiers, class, level, the highest Smithing level, anvil tabs and known recipes. All selected characters share one stock pool. An unselected character's bag still counts. Their worn items are never allocated.
- Each candidate gets a weighted score for the activity. The slot breakdown shows the weights, changes, trade-offs and recipe. The algorithm allocates the largest available gain first and recalculates against remaining stock. It may miss a better combination. The default replacement threshold is five points. Empty slots accept smaller gains.
- The next recipe may consume the replaced item. Disable that option to keep worn gear. Special gear is protected by default. Modified spare equipment can be worn and is excluded from ingredients. The optional deficit plan shows missing materials for currently unlocked recipes. Closest future goals use remaining inventory individually and are outside the budget.
- Stones are a separate step, limited by inventory and available slots. Default settings use main-stat stones and hold them when the next replacement consumes the item and each ingredient is at least 80% ready. The expected number of hits accounts for attempts ending when all slots fill. The displayed budget is an estimate, with one stone type per piece. It excludes risky and special stones. The guild bonus is included. Check the Gambit toggle if its base-point estimate differs from your account.
- Scoring does not simulate final DPS, set synergies, attack timing or all account effects. The normal gear model does not evaluate dungeon equipment. The planner makes no in-game changes.

## Cards

The shared Account Advisor rules calculate card levels, set ranks, passive unlocks and Lab chips. The optimizer assigns owned cards to doubled and ordinary slots by dynamic programming for one of 19 goals. It keeps existing assignments on ties. The target set is scored separately. The comparison shows the selected cards' own effects and losses, before most account multipliers. Actual hourly gains depend on the map, caps and other bonuses.

## Update

Refresh the Item Guide and Account Advisor data and atlases first. The card extractor also uses the sibling Russian translation checkout.

```
python characters/gear_extract.py --game "<game folder>"
python characters/cards_extract.py "<game folder>"
python account/build.py
node --test characters/*.test.js account/tests/*.test.js
```
