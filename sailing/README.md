# Sailing Optimizer

The hub and standalone page accept the same raw JSON or public IdleOn Efficiency profile. No save is bundled. Run `python sailing/build.py` and `node --test sailing/tests/*.js` from the project root. To refresh sprites and tables run `python sailing/tools/extract.py "<installed Legends of Idleon directory>"` before building.

## Sources

The installed game supplies IslandInfo, IslandInfobox, ArtifactInfo, sprite 359 (Captain and CaptBoat), the map, loot, chest and artifact sprites. Names of the original 15 islands follow [DigitalTQ's Sailing table](https://www.digitaltq.com/wiki/idleon/sailing). The later islands use an index or game label. The extraction script expands The Edge to four slots for the lanterns and the save reader checks their Emporium unlock separately.

## Model

- Sailing[0..3] provides fog, treasures, additional slots and artifact tiers. Boats tracks captain, route, state, loot level, distance travelled and speed level. A state of 2 + island / 100 represents a held chest. Captains 30–33 are offers. Bonuses use both rolled values times level.
- The planner chooses boat/captain/route triples by marginal return, then tries route changes and captain swaps against the shared pile. It retains existing assignments on ties where possible. It does not prove a global optimum. Changing assignments restarts distance. A route longer than the interval can still be recommended, with no reward credited before arrival.
- Estimates assume uninterrupted sailing, a single claim at the end and at most one waiting chest per boat. The first blocked arrival suggests when to collect. The model omits chest filters, upgrade talents, time skips and captain level changes.
- The goal for all artifacts is expected distinct next tiers. A single target uses the probability of at least one successful roll. Rolls stop at the first successful artifact per chest. The approximation holds existing levels fixed across the interval. Higher tiers use adjustable server parameters, defaulting to a scenario of 960 and 0%. These are not verified live values.
- Account bonuses are partial. Adjust minimum time, capacity, tier cap and extra speed, loot and find multipliers to match the game. Comparisons use the same settings for the current fleet and the proposed plan. Gold and resource displays are expectations from random draws, not guaranteed drops.

## Search and reproducibility

Quick search runs on load. Deep search runs in a local Web Worker and adds joint changes of two routes and two captains, plus deterministic restarts. Both modes replay the assignments with progress reset only on changed voyages and search again before showing results. Search is bounded (16 replay passes, 40 local iterations per climb). It is not a proof of global optimality. A deeper search can find a better result than a quick one.

The minimum gain defaults to 5% of the current objective, stored locally under sea-threshold. Zero accepts any positive gain. If the original score is zero, a positive result passes. When no target can arrive in time, rankings use return per hour to first arrival and the interval still shows zero target rewards. Changing the threshold reuses the computed result.

A reassignment loses the current voyage's elapsed fraction. This affects the first arrival and all subsequent arrivals in the shared queue. Lost time is summed across affected ships, not elapsed wall time. Ties prefer less lost progress, then fewer changes.

Additional save bonuses include Vault, Divinity blessings, Slab and 10 AD Tablet, Genie Lamp, cards, Popped Corn, sailing stamp and statue, Boaty Bubble, vials, arcade, bribe, shiny pets and Davey Jones Returns. Base effects are used where character, lab or event multipliers are unavailable. These are estimates, not complete in-game stats.

## Boat upgrades

The Upgrades tab uses BoatUpgCostType and BoatUpgCostQty, including EventShopOwned(55) and fractional prices from one million. The budget percentage applies separately to each treasure. A greedy planner ranks gains per fraction of starting stock spent, testing bundles up to the next stat jump and the 400-level research bonus within 16 levels. It does not guarantee a global optimum. Each purchase reduces the shared balance. Shortfalls are independent alternatives after the plan.

Hourly loot assumes regular collection on current crewed routes to open islands, ignoring pile limits and partial progress. Loot and speed goals sum individual stats across all boats. The planner changes no save data.
