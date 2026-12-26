// "Fast layout": a port of the greedy layout heuristic from Bolero-fk/my_cogtimizer
// (branch feature/fast-cogtimizer, MySolver.js; Cogtimizer is MIT licensed).
//
// Instead of a random search it fills the board in fixed steps, for a layout with two
// characters in the middle of the board (keys 41 and 42) and Yang cogs around them:
//   1. keep the characters, the cells around them and "everything" cogs in place;
//   2. column cogs into keys 5/77/89/6/78/90, trying every split between the two halves;
//   3. corner cogs into 15/63/20/68 the same way;
//   4. for every pair of cells out of 17/18/39/44/65/66: two more Yang cogs there, then row,
//      down, right, left and up cogs into their cells (best pair wins);
//   5. remaining cells: swap in a spare cog when that raises the score;
//   6. undo moves that change nothing.
// Changes from the original: every candidate is scored with this page's own board score and
// goal weights (the original only scored the two middle characters), cells and cogs that are
// locked, empty or missing are skipped instead of crashing, the cogs pinned during the steps are
// tracked here and never written into the board, and a result worse than the start is dropped.
class FastSolver {
  constructor(solver) {
    this.solver = solver;   // the main Solver: goal weights and getScoreSum()
  }

  _sum(inv) {
    return this.solver.getScoreSum(inv.score);
  }

  // Which cog stat decides the order of cogs of one shape: the one with the biggest goal weight.
  _compare() {
    const w = this.solver.weights;
    const goal = Object.keys(w).reduce((a, b) => (w[b] || 0) > (w[a] || 0) ? b : a, "buildRate");
    const field = goal === "playerXp" ? "expRadiusBoost" : goal === "buildRate" ? "buildRadiusBoost" : "flaggyRadiusBoost";
    return (a, b) => ((Number(b[field]) || 0) - (Number(a[field]) || 0)) || ((Number(b.expBonus) || 0) - (Number(a.expBonus) || 0));
  }

  _clone(st) {
    return { inv: st.inv.clone(), pin: new Set(st.pin) };
  }

  _open(st, key) {           // a board cell the steps may still fill
    if (!st.inv.availableSlotKeys.includes(key) || st.pin.has(key)) return false;
    const c = st.inv.get(key);
    return !!c && !c.fixed;
  }

  _cogs(st, shape) {          // cogs of one shape that are not pinned yet, best first
    return Object.values(st.inv.cogs)
      .filter((c) => c.boostRadius === shape && !c.fixed && !st.pin.has(c.key) && c.position().location !== "build")
      .sort(this._compare());
  }

  _place(st, cog, key) {
    st.inv.move(cog.key, key);
    st.pin.add(key);
  }

  static _combinations(n, k) {
    const res = [];
    const rec = (start, chosen) => {
      if (chosen.length === k) { res.push([...chosen]); return; }
      for (let i = start; i < n; i++) { chosen.push(i); rec(i + 1, chosen); chosen.pop(); }
    };
    rec(0, []);
    return res;
  }

  // Tries every way to put half of the cells first, keeps the best scoring board.
  _greedyBest(st, keys, shape) {
    keys = keys.filter((k) => this._open(st, k));
    if (!keys.length || !this._cogs(st, shape).length) return st;
    let best = st, bestSum = this._sum(st.inv);
    for (const comb of FastSolver._combinations(keys.length, Math.floor(keys.length / 2))) {
      for (let i = 0; i < keys.length; i++) if (!comb.includes(i)) comb.push(i);
      const tmp = this._clone(st);
      const cogs = this._cogs(tmp, shape);
      for (let i = 0; i < Math.min(comb.length, cogs.length); i++) this._place(tmp, cogs[i], keys[comb[i]]);
      const s = this._sum(tmp.inv);
      if (s >= bestSum) { best = tmp; bestSum = s; }
    }
    return best;
  }

  // Puts the best cogs of one shape into the cells in order.
  _greedyFill(st, keys, shape) {
    keys = keys.filter((k) => this._open(st, k));
    const cogs = this._cogs(st, shape);
    for (let i = 0; i < Math.min(keys.length, cogs.length); i++) this._place(st, cogs[i], keys[i]);
  }

  _restBoost(st) {
    const keys = [17, 18, 39, 44, 65, 66].filter((k) => this._open(st, k));
    let best = st, bestSum = this._sum(st.inv);
    for (let a = 0; a < keys.length; a++) {
      for (let b = a + 1; b < keys.length; b++) {
        const tmp = this._clone(st);
        const yang = this._cogs(tmp, "around");
        if (yang.length < 2) return best;
        this._place(tmp, yang[0], keys[a]);
        this._place(tmp, yang[1], keys[b]);
        this._greedyFill(tmp, [36, 47, 37, 46, 38, 45, 39, 44], "row");
        this._greedyFill(tmp, [17, 18, 16, 19], "down");
        this._greedyFill(tmp, [28, 52, 27, 51], "right");
        this._greedyFill(tmp, [31, 55, 32, 56], "left");
        this._greedyFill(tmp, [65, 66, 64, 67], "up");
        const s = this._sum(tmp.inv);
        if (s >= bestSum) { best = tmp; bestSum = s; }
      }
    }
    return best;
  }

  // Remaining cells: try the spare cog with the best own stats; keep the swap only if it helps.
  _restPositions(st) {
    const w = this.solver.weights;
    const own = (c) => (Number(c.buildRate) || 0) * (w.buildRate || 0) + (Number(c.flaggy) || 0) * ((w.flaggy || 0) + (w.flagSpeed || 0))
      + (Number(c.expBonus) || 0) * (w.playerXp || 0) * 100;
    for (const key of st.inv.availableSlotKeys) {
      if (!this._open(st, key)) continue;
      const spare = Object.values(st.inv.cogs).filter((c) => !c.fixed && c.position().location === "spare");
      if (!spare.length) return;
      const from = spare.reduce((m, c) => own(c) > own(m) ? c : m, spare[0]).key;   // the cog's key changes when it moves
      const before = this._sum(st.inv);
      st.inv.move(key, from);
      if (this._sum(st.inv) <= before) st.inv.move(key, from);
    }
  }

  async solve(inventory) {
    const start = inventory.clone();
    let st = { inv: inventory.clone(), pin: new Set([29, 30, 40, 41, 42, 43, 53, 54]) };
    for (const c of Object.values(st.inv.cogs)) if (c.isPlayer || c.boostRadius === "everything") st.pin.add(c.key);
    await Solver._yield();
    st = this._greedyBest(st, [5, 77, 89, 6, 78, 90], "column");
    st = this._greedyBest(st, [15, 63, 20, 68], "corners");
    await Solver._yield();
    st = this._restBoost(st);
    this._restPositions(st);
    const best = this._sum(st.inv) > this._sum(start) ? st.inv : start;
    this.solver.removeUselesMoves(best);
    return best;
  }
}
