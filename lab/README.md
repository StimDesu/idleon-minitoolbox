# IdleOn Lab Route Planner

Browser tool for planning the World 4 Laboratory Mainframe circuit. It shows all 18 current Mainframe bonuses and 24 jewels at their data coordinates, imports character Lab levels and current positions, and searches for a connected placement covering the most available nodes.

**Live page:** https://stimdesu.github.io/idleon-minitoolbox/lab/

## Use

Visit the GitHub Pages link or open `index.html` directly from disk. The page has EN / RU (`i18n.js`) and a light / dark theme (the Mainframe map itself stays dark, like the game screen). The static map and character artwork are bundled locally, so raw JSON and icons work without a local server; profile-name lookup needs an internet connection. Paste Raw Game JSON from IdleOn Efficiency, select a JSON file, or load a published profile by username. The profile request goes straight from the browser to `cdn.idleonefficiency.com`. No save data is uploaded to this repository or a project server.

The importer reads character Lab level from `Lv0_i[12]`, Mainframe coordinates from `Lab[0]`, and jewel ownership from `Lab[14]`. It understands the raw-array fields used by current IdleOn Toolbox parsing. Raw exports differ; if those fields are missing, edit Lab level/line width and check jewel ownership in the controls.

## Model and limits

- Coordinates and node descriptions come from [IdleOn Toolbox shared data](https://github.com/Morta1/IdleonToolbox/blob/main/data/website-data/shared-data.json). Their laboratory parser documents the save shape, connection distance, base line-width equation, and Viral Connection/Pyrite Rhombol range effects: [lab.ts](https://github.com/Morta1/IdleonToolbox/blob/main/parsers/world-4/lab.ts).

- Line width estimates include Crystal3 level, meals, arena, chip 6, shiny pets, active lab tube slots and learned Purple Tube levels. Enter actual widths for modifiers absent from the estimate. Manual values are fixed except for the sapphire proximity correction.
- “Optimal route” searches positions and connection order for the whole imported roster. It follows the in-game directed rule: a new character joins when it is within that new character's own line width of an already-connected character. The game seeds from the first eligible roster slot in Prism range; earlier slots are kept outside Prism range when a later slot is selected as the planned seed.
- Nothing is calculated on page load. After a save loads, the map shows the characters where they stand in the game, checked by the game's rules; the search runs only on “Calculate route”. Changing a setting re-checks the layout on the map at once (cheap) and asks for a new calculation.
- Characters can be dragged on the map by hand. On drop the chain is rebuilt by the game rule (the lowest save slot whose own line reaches the Prism starts it, then every character within its own line width of a linked one joins), and links, lit nodes, margins and the link check update. A strip under the map holds characters that are not placed; drop one there to take it out of the chain. “Back to the calculated route” and “Positions from the save” restore a layout.
- Hovering a bonus or jewel (on the map, in the node list or in the jewel list) shows its description: the game text from the layout data, with `}` replaced by the bonus value; Russian names and texts come from IdleOn-Rusificator `lists.json` via `tools/ru.py` → `data/lab-ru.js` (rerun it after a translation update).

- Set each node to required, optional, or excluded; the search prioritizes required nodes, avoids excluded nodes, and then adds optional nodes.
- The map scrolls horizontally at full coordinate scale. Imported characters use the Cogtimizer head and hat atlas, and the result lists their queue order, coordinates, and line width.

- The route uses the full in-game connection radius; every emitted link is rechecked and rendered, and the results list shows the actual remaining margin or miss distance for each node. Roster numbers always match save slots even when the optimal route uses a different connection order. The map shows save coordinates, pointer coordinates, and each suggested point's offset from its nearest node.

- Mainframe background and bonus icons from the pinned IdleOn Toolbox game-asset mirror are bundled in `assets/idleon/` for offline use. The app does not upload save data or modify those assets.
- `../shared/head.png`, `../shared/hats_board.png`, and the hat mapping are included from [Cogtimizer](https://github.com/StimDesu/cogtimizer), licensed under MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Legends of Idleon and its art belong to Lavaflame2; this is an unofficial fan project.

## Develop

This is a static site. Serve the repository root with any local HTTP server so `data/lab-layout.json` can be fetched, or use GitHub Pages.

## Search and desktop guide

The search scores complete placements using the current fixed-radius boosters and their combinations. It tries swaps, paired shifts and restarts. Every record is rechecked using the directed Prism chain. The current map and save compete as initial records. This is a timed heuristic.

Export a validated plan from the map toolbar. The Windows guide uses the saved start positions and the final linked positions. It matches multiple visible node icons for horizontal scroll and never sends input. See OVERLAY.txt. Rebuild the public archive with python lab/tools/package_overlay.py. Only the listed files are packaged.
