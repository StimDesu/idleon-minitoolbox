# Dashboard

The hub renders the dashboard at [#home](https://stimdesu.github.io/idleon-minitoolbox/#home). It receives the same cloud or manual save as the tools. A username loads the last published IdleOn Efficiency profile. No embedded example is used.

The settings panel can pin or hide individual reminders, change column order and density, and add daily or weekly tasks. Manual checks expire at the corresponding reset. Collection items generally use the daily reset or their individual timer. When a timer is missing, manual marks last 24 hours or seven days. The browser stores preferences and manual checks per first character. Without a roster identity these settings only last in memory. Automated status comes from the current save and is read-only.

## Save fields

- Daily reset uses TimeAway.GlobalTime plus ShopRestock in seconds. Weekly reset adds OptLacc[39] days. The gift calendar, weekly boss and ballots use separate server periods. Countdown times are projected from the save. When a boundary passes, affected rows ask for a fresh save. The displayed date and time use the browser's timezone.
- Daily activities include the gift calendar, candle, post office, atom upgrades, vials, arena attempts, minigames, shop stock, world tasks, guild, keys and tickets. The world task index comes from TaskZZ5. Slot 8 of TaskZZ0 and TaskZZ1 distinguishes objective progress from claiming the reward.
- Other checks include Killroy, weekly boss skulls, ballots, dungeon Happy Hour, divinity unlinks, master class discounts, W6 and W7 activities, minibosses, traps, books, sailing and arcade. Availability depends on world unlocks and the fields present. Timers and estimates are not live readings from a running game.
- The icon indices refer to the Item Guide atlas with 32 columns of 72-pixel cells shown at half size. Review dashboard/icons.js if the Item Guide atlas is regenerated.

Run `node --test dashboard/*.test.js`. Tests use synthetic inputs only.

## Related projects

The dashboard design draws on the feature sets of [IdleOn Efficiency](https://github.com/Sludging/idleon-efficiency) and [IdleOn Toolbox](https://github.com/Morta1/IdleonToolbox). The latter has a [GPL-3.0 license file](https://github.com/Morta1/IdleonToolbox/blob/main/LICENSE). No explicit repository license was found for the former. The miniToolBox code here is an independent implementation using game save fields and the existing local tools.
