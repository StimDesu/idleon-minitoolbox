# MasterClass Advisor

Build from the repository root with `python masterclass/build.py`. This embeds the Library Advisor core for shared character bonuses. Run `node --test masterclass/tests/master.test.js`.
Refresh the data with `python masterclass/extract.py "<game folder>"` using Pillow, the sibling IdleOn-Rusificator translation checkout and the cooking tables.

## Model

Arcane, Compass[0] and Grimoire hold account levels. OptLacc balances start at 388, 357 and 330. Game tables provide prices, level caps, tooltips and effects. CompassIconz maps reused sprites. RANDOlist 105–109 and Compass[1] control compass pricing and visibility. Discounts include the shared Daily Shopping Spree counter, bon_p, Orblet Market and Royal Guard.

Each class plan starts from the same save. Apply one plan then refresh if a shared discount was consumed. Ranking uses editorial focus weights, relative gain, cost against remaining currency, unlocks and repeat penalties. It recalculates costs and hoarding effects after each purchase. Consecutive similar purchases are grouped. A reserve of 10% per currency is the default. The plan is a heuristic, not a proof of optimality.

## Scope

Class stats use the selected preset and Library Advisor's estimated level bonuses. The talent view simulates separate investments, without assuming free talent points. Gear covers equipped Arcanist and Tempest weapons and rings. External multipliers, special drop rolls and active uptime are incomplete. Stacks are user scenarios. Hourly rates require live measurements. No profile data is bundled.
