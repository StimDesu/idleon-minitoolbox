const test = require("node:test");
const assert = require("node:assert/strict");
const cards = require("./cards.js");
const {groups} = require("./cards-data.js");

function run(save, activity, selected = [0], count = 1) {
  const players = Array.from({length:count}, (_, index) => ({index, name:"Player "+index, classId:7, level:51}));
  return cards.calculate({save, players, selected, activities:activity && {0:activity}});
}

test("AFK targets use the game definitions, including extra gathering areas and JSON wrappers", () => {
  const examples = {Ore1:"mining", MotherlodeTREE:"chopping", MotherlodeFISH:"fishing", Bug15:"catching",
    Divinity:"divinity", Laboratory:"lab", Cooking:"cooking", Spelunking2:"spelunking", mushG:"afk", Nothing:"fight"};
  for (const [key, expected] of Object.entries(examples)) {
    assert.equal(cards.detectActivity({data:JSON.stringify({AFKtarget_1:key})},1), expected);
  }
  assert.equal(cards.detectActivity({},0),"fight");
  assert.equal(run({}, "afk"), null);
});

test("selected characters share collection and mastery with unselected characters", () => {
  const save = {Cards0:'{"Iron":10,"wolfA":1,"frogBIG":5,"Boss3B":2}', Rift:'[15]', UpgVault:{44:1},
    Lv0_0:'{"0":21,"1":182,"length":2}', Lv0_1:[11,118], AFKtarget_0:"Ore1", CardEquip_0:["Iron"]};
  const {state, plans} = run({data:save}, undefined, [0], 2);
  assert.equal(plans.length,1);
  assert.equal(plans[0].activity,"mining");
  assert.equal(state.passive.get("Iron").lv,1);
  assert.equal(state.passive.get("Boss3B").lv,2);
  assert.ok(state.passive.has("frogBIG"));
  assert.equal(plans[0].slots[0].target,"wolfA");
  assert.deepEqual(plans[0].deltas.map(d => d.card.stat), [46]);
  save.Lv0_1 = [11,117];
  assert.ok(run(save, undefined, [0], 2).state.pool.has("Iron"));
});

test("strict thresholds, star lists, Lab chips and Legend multiplier", () => {
  const save = {Cards0:{mimicA:10, demonP:1, wolfB:1}, CardEquip_0:{0:"mimicA",length:12},
    OptLacc:{155:"0,wolfB",603:"0,demonP"}, Lab:{1:'[21]'}, GemItemsPurchased:{63:4}, Spelunk:{18:{21:2}}};
  const {state, plans:[plan]} = run(save,"crystal");
  assert.equal(state.pool.get("mimicA").lv,1);
  assert.equal(state.pool.get("wolfB").lv,6);
  assert.equal(state.pool.get("demonP").lv,7);
  assert.equal(plan.slots.length,8);
  assert.equal(plan.slots[0].target,"mimicA");
  assert.equal(plan.slots[7].target,"demonP");
  assert.equal(plan.slots[7].card.bonus,15 * 7 * 2 * 1.3);
  assert.equal(plan.changes,1);
  // A locked eighth slot must not be used, even with its chip installed.
  delete save.GemItemsPurchased;
  const limited = run(save,"crystal").plans[0];
  assert.equal(limited.slots.length,4);
  assert.ok(limited.slots.every(s => !s.dbl));
});

test("assignment compares marginal gains on capped cards and preserves equivalent positions", () => {
  const save = {Cards0:{babaHour:100,poopD:1,wolfB:1}, Lab:{1:[20]}, CardEquip_0:["babaHour","poopD","wolfB"]};
  const p = run(save,"afk").plans[0];
  // Doubling Amarok adds 22.5 weighted points vs 9 for Boop or only 10 more for capped Biggie.
  assert.equal(p.slots[0].target,"wolfB");
  assert.equal(p.slots[1].target,"poopD");
  assert.equal(p.slots[2].target,"babaHour");
  const div = run(save,"divinity").plans[0];
  assert.equal(div.slots[0].card.bonus,20);
  assert.equal(div.changes,0);
  assert.deepEqual(div.deltas,[]);
});

test("set ranks use all cards including missing cards, Russian and English set keys match", () => {
  const counts = Object.fromEntries(groups[12].cards.map(c => [c.id,1]));
  const save = {Cards0:counts,CSetEq_0:{[groups[12].ru.replaceAll(" ","_")]:6}};
  const p = run(save,"drop").plans[0];
  assert.equal(p.currentSet.id,12);
  assert.equal(p.targetSet.value,6);
  assert.equal(p.setChange,false);
  save.CSetEq_0 = {[groups[12].en.replaceAll(" ","_")]:6};
  assert.equal(run(save,"drop").plans[0].currentSet.id,12);
  delete counts[groups[12].cards[0].id];
  assert.equal(run(save,"drop").state.sets[12].lv,0);
});

test("each activity produces a stable unique deck from the collection and isolates character choices", () => {
  const counts = Object.fromEntries(groups.flatMap(g => g.cards.map(c => [c.id,123])));
  const save = {Cards0:counts, Lab:{1:[20,21]}, GemItemsPurchased:{63:4}, AFKtarget_1:"Divinity"};
  for (const {id} of cards.activities) {
    const {state, plans:[p,p2]} = run(save,id,[0,1],2);
    assert.equal(p2.activity,"divinity");
    assert.equal(p2.targetSet.id,10);
    assert.equal(p.activity,id);
    assert.ok(p.matched > 0);
    const keys = p.slots.map(s => s.target);
    const ids = keys.filter(Boolean);
    assert.equal(new Set(ids).size,ids.length);
    assert.ok(ids.every(key => state.pool.has(key)));
    const same = run({...save,CardEquip_0:keys},id).plans[0];
    assert.equal(same.changes,0,id);
    assert.equal(same.deltas.length,0,id);
  }
});
