# Account Advisor

Build with `python account/build.py` from the repository root, then run `node --test account/tests/account.test.js`. Rebuild after changing Library, MasterClass, Sailing, Cooking or Star Chart. To refresh sprites, run `python account/extract.py "<game folder>"` with Pillow and the sibling IdleOn-Rusificator translation checkout.

The static page combines local calculation modules. Build also imports the save parser and kitchen formulas from Cooking. Comparison data lives in the current page. The hub's usual storage and nickname import handle the primary profile.

## Decision rules

- The order is editorial. Shared talent sources come first, followed by transfers, books, class purchases, constellations, fleet and cooking. Purchases, waiting and longer-term targets are separate. No common exchange rate is assumed across currencies.
- Merit availability uses TaskZZ4 and TaskZZ2. Dungeon talent purchases use DungUpg[5][1], OptLacc[73] and PassiveStatCost2. The budget buys only affordable levels. Projected point grants apply independently per eligible character and tab. Standard T4 grants are excluded for Voidwalker.
- Transfers use SL / SLpre, PlayerStuff and SM, never cross tabs, protect point sources and leave one point. Automatic goals and donors are curated. Free points are entered manually for a selected target. A reset and acceptable stat losses are prerequisites. Current effects are estimates using Library's bonus model. Reimport after a change.
- The advisor proposes one book, one fleet plan with default parameters, one pet swap and speed purchases selected from one shared kitchen plan. During Daily Shopping Spree only one class is shown using that discount. Other costs use independent class currencies.
- Alchemy goals show base effects for ten levels. Check current prices, stamp caps and lab connections in game. Slab values are base effects before external multipliers. The estimates do not simulate entire fights or guarantee an optimal build.

## Full builds

The three role plans are independent alternatives for the selected preset. Priorities are heuristics for combat, AFK kills and class skilling. They do not simulate DPS or map-specific accuracy. The planner uses current SM book caps, both SL allocations, preset-specific bonuses and calculated cap increases. Unopened books and future purchases are not included. Hover over a talent to compare its formula values.

Base pools are estimates using levels and known account bonuses, floored at the larger recorded investment after removing talent grants. Some amplification sources, cards and legacy bonuses are missing. Royal Guardian T5 uses recorded spending only. Minimum mode skips the level estimate. A manual base overrides both modes for one character and tier. The calculation reapplies grants from proposed talents and shares a single budget across all star pages. It keeps Polytheism and the sailing toggle when affordable. Star converters and talents with drawbacks can be left unspent.

CSV export runs in the browser for all characters and modes using the same preset choice and overrides. No save or export is bundled in the repository.

## Skill bars

Attack definitions from the installed game gate all recommendations. Active priorities are curated for farming with short loops for Raise Dead and Orb of Remembrance. Auto scans four pages of six slots in order. Special controls with activity -2 require manual input. AFK includes all learned combat moves with D or K above 1 and sorts their individual factors for convenience. Order does not change the AFK product. Skilling prioritizes buffs, resource actions and sampling. The selected preset supplies the saved positions via AttackLoadout or AttackLoadoutpre. The CSV bar columns use one-based pages and slots.

## Cards

The illustrated deck and set suggestions use the shared collection, current equipment per character, card slots and first/eighth-slot Lab chips. The game level formula uses copy thresholds, Rift and Spelunk unlocks, Boss3B's special threshold, and the two starred-card lists. Each set uses the floored average level across all nonblank cards, counting missing cards as zero. Innate passives, Rift skill mastery and Vault card-drop passives do not consume slots.

Weights rank bonuses for the selected activity. They do not predict exact per-map yields, caps, global amplifiers or survivability. The profession defaults to a class specialty and can be changed per character. Goals for active and AFK combat apply across the roster. Card equipment in the JSON is per character, independent of the talent preset. The separate deck CSV reflects the chosen goals.

## Star signs

The planner reads StarSg and PVtStarSign per character. Chronus and Hydron unlock alignment slots. Seraph is also account-wide. The Rift threshold is five plus shiny bonuses starting at Rift 10. Only unlocked signs with IDs below this limit become infinite. Map positions come from SSignInfoUI, whose ordering differs from the IDs. The chart uses the original background and star sprites, with numbered markers added for the recommendation.

Combat goals and profession choices follow the cards section. Sign priorities are heuristic and display base descriptions before account multipliers. The Forsaken requires a per-character opt-in for AFK because of its HP and defence penalties.
