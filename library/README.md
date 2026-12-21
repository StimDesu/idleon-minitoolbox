# Library Advisor

Run `python library/build.py` from the repository root. Test with `node --test library/tests/library.test.js`.
To refresh the local game tables and atlas, run `python library/extract.py "<game folder>"` with Pillow installed, the sibling IdleOn-Rusificator translation checkout and updated cooking data, then rebuild.

* Standard class books through elite and Voidwalker. TalentOrder maps slots to UISkillIcon IDs. RANDOlist[16] excludes blocked talents. Star and master talents are outside this planner.
* SL and SLpre store invested points, SM stores caps. The default uses the more invested preset separately per talent. Books only raise the cap. A recommendation assumes the player can allocate the indicated points.
* The ranking in src/core.js favors reachable breakpoints, account effects and invested talents, with diminishing priority for duplicate purchases. It evaluates each candidate against the current snapshot independently. Reload after changing Symbols or other bonus sources.
* WorkbenchStuff provides minBookLv, maxBookLv and BookReqTime. TimeAway.BookLib is elapsed seconds. The estimate sums increasing costs without spending checkouts. It uses character 1 for Gaming.
* Sets, late Summoning multipliers, pocket gods, upgraded super talents, indirect Lab and skill speed effects can shift estimates. Correct the maximum and per-character bonus in settings. Missing companion data defaults to zero with a warning.
