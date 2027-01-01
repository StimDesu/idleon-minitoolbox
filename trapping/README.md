# Trapping

Open #trapping in the main hub. The tool reads the shared save in memory.
Only settings are kept per profile. No game actions are performed.

Run python trapping/extract.py after generating items/src/data.json and its
atlas. Rebuild characters/skills_extract.py for map, research and skill data.
Run node --test trapping/core.test.js for timer, ownership and fuel tests.

## Model

- Placement follows TrappingStuffs. The setter supplies the mode, yield,
  experience and base shiny roll. The owner supplies the slots. Daily Rift
  collection reads PldTraps and uses the active character for the open roll
  and Eagle Eye fallback. Auto chooses a recommended reset character.
- Timers use seconds from TrapBoxInfo. A complete period takes ceil(seconds /
  86400) resets. Estimates assume regular resets, sufficient storage and no
  manual collection. Current rates hold Magnesium constant. Any new placement
  starts estimates at zero stacks. Future stack growth is excluded.
- RefineryInfo and active Refinery rows determine costs. The rank discount
  for salt ingredients does not apply to critters. Reserve uses steady demand
  plus 15 percent by default. First-delivery shortfalls check daily stock.
  Cycle time and extra cycles can be supplied manually. This does not model
  salt output caps, inactive periods, other fuel, printing or future rank ups.
- Balanced allocation is a heuristic. It schedules refinery needs first, then
  uses two slots for EXP, two for quantity and one for shiny catches per five.
  Weights favor missing vials, quests, bubble uses and empty stock. The EXP priority reserves remaining personal slots after fuel. Voidwalker
  is the default when present. The strict lower-level check for other setters
  uses talents 42 and 43 at skill index 6.
- Loadouts are sequential. kits.js runs the owned-item allocator and deck
  optimizer for placement efficiency, placement EXP and opening chance. It
  tests unlocked prayer combinations, including empty slots and Superbits.
  Golden food uses one available stack capped by estimated food capacity.
  Opening consumes the effect of FoodTrapping1 once per roll. The owner
  keeps their equipped trap during drone placement. Slot counts use saved
  tools. The loadout search is greedy.
- Talent suggestions use shared/talent-budget.js and Library for the active
  preset, including points linked from other pages. The other preset provides
  a lower bound for each pool. Saved SM values cap investments. The free-point
  estimate can be overridden per character and tab. A separate reset option
  moves points only among Hunter talents 310–313. Priorities differ by setter
  goal and reset role. Each proposal starts from the original save and is
  projected into the character model independently. Rebuild account/build.py
  when shared formulas change. The trap grid uses the shared portraits and
  the existing item atlas, with one column for each possible slot.
- Character bonuses are estimates. Voting, unusual temporary effects, some
  late bonuses, storage limits and exact daily timing can change actual gains.
  In the absence of a drone, only confirmed accessible maps are considered.
