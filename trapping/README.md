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
  tools. The search is greedy and leaves talents at their saved levels.
- Character bonuses are estimates. Voting, unusual temporary effects, some
  late bonuses, storage limits and exact daily timing can change actual gains.
  In the absence of a drone, only confirmed accessible maps are considered.
