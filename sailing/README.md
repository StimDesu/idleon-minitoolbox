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
