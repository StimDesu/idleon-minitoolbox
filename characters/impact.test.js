const test=require("node:test");
const assert=require("node:assert/strict");
const Gear=require("./gear");
const Cards=require("./cards");
const Impact=require("./impact");
const Profile=require("../shared/profile");

function setup(extra={},goal="fight",observed=new Map()){
  const save={CharacterClass_0:7,Lv0_0:[100,54,50,45,20,0,19,23,0,51,10,0,16],
    PVStatList_0:[301,240,201,125,100],EquipOrder_0:[{1:"TestObj7"},{},{}],
    CardEquip_0:[],Cards0:{},CSetEq_0:{},...extra};
  const players=Profile.players(save,"en");
  const ctx={save,players,selected:[0],activities:{0:goal},observed,cardState:Cards.read(save,players)};
  ctx.engine=Impact.create(ctx);
  return {ctx,m:ctx.engine.forPlayer(players[0],goal)};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+" vs "+b);
function replace(slot,values){
  return {slot,current:{values:{}},item:{values}};
}
test("a plain hit has three capped factors and separate final multipliers",()=>{
  const {m}=setup();
  const r=m.explain(m.base);
  near(r.damage,r.baseDamage*r.percent*r.total*r.finalMultiplier);
  near(m.before,r.damage);
  near(m.compare([], {96:15}).percent,15);
  near(m.compare([replace(0,{"%_DAMAGE_BONUS":20})],{96:15}).percent,38);
  near(m.compare([replace(0,{"%_DAMAGE_MULTI":100})]).percent,100);
  near(m.compare([replace(0,{"%_CRIT_CHANCE":100})]).percent,0);
  assert.ok(m.compare([],{42:30}).percent>0);
  assert.ok(m.compare([],{}, {12:12}).percent>0);
  const x=m.explain(m.project(m.loadout([]),{42:1e6},{}));
  assert.ok(x.total<x.uncappedTotal);
});
test("weapon power includes upgrades and excludes tool power, pendant doubles unique stats only",()=>{
  const {m}=setup({EMm0_0:{1:{Weapon_Power:3}},Lab:{1:[18]},
    EquipOrder_0:[{1:"TestObj7"},{0:"EquipmentTools5"}],EMm1_0:{0:{Weapon_Power:444}}});
  assert.equal(m.base.weaponPower,18);
  assert.equal(m.base.gear.Weapon_Power,18);
  const swap={slot:1,current:Gear.piece("TestObj7",{Weapon_Power:3}),item:Gear.piece("TestObj3")};
  const gear=m.loadout([swap,replace(3,{STR:11,"%_TOTAL_DAMAGE":10})]);
  assert.equal(gear.weaponPower,20);
  assert.equal(gear.gear.Weapon_Power,20);
  assert.equal(gear.gear.STR,m.base.gear.STR+14);
  assert.equal(gear.gear["%_TOTAL_DAMAGE"],20);
  assert.ok(m.compare([swap]).percent>0);
  assert.equal(m.compare([{...swap,item:swap.current}]).percent,0);
});
test("PVStatList anchors stats and recomputes when a new save or loadout arrives",()=>{
  const {m,ctx}=setup();
  assert.equal(m.base.stats.STR,301);
  const projected=m.project(m.loadout([replace(0,{STR:10,"%_ALL_STATS":10})]),{9:10});
  assert.equal(projected.stats.STR,Math.floor((301+20)*1.1));
  assert.equal(m.base.stats.STR,301);
  const changed=setup({...ctx.save,PVStatList_0:"[900,240,201,125,100]"}).m;
  assert.ok(changed.before>m.before);
  assert.notEqual(changed.compare([replace(0,{STR:30})]).percent,m.compare([replace(0,{STR:30})]).percent);
});
test("manual anchor keeps the mining offset and only applies to its own activity",()=>{
  const {ctx,m}=setup({},"mining",new Map([["0-mining",50012]]));
  near(m.before,50012);
  near(m.compare([],{24:10}).after,55012);
  near(m.compare([],{24:10,84:10}).after,60512);
  near(m.compare([replace(0,{"%_MINING_EFF_MULTI":10})],{24:10,84:10}).after,66562);
  assert.equal(ctx.engine.forPlayer(ctx.players[0],"fishing").observed,0);
  assert.equal(setup(ctx.save,"mining").m.observed,0);
  for(const s of ["1,25B","1.25e9","1 250 000 000"])assert.equal(Impact.parseAmount(s),1.25e9);
  for(const s of ["Infinity","-1","1.2.3","1e9999"])assert.equal(Impact.parseAmount(s),0);
});
test("a card collection update changes the deck, doubled slot and gain, passive cards stay active once",()=>{
  const save={Lab:{1:[20]},Cards0:{w7a2:1,Iron:1},Rift:{0:15},Lv0_0:[100,320,20]};
  const {ctx,m}=setup(save);
  const p=Cards.calculate(ctx).plans[0];
  assert.equal(p.slots[0].target,"w7a2");
  near(p.impact.percent,6);
  near(p.slots[0].single.percent,6);
  assert.equal(m.fromDeck(["Iron"])[24],5);
  assert.equal(m.fromDeck([])[24],5);
  const newer=setup({...save,Cards0:{w7a2:1,Boss6B:1,Iron:1}});
  const q=Cards.calculate(newer.ctx).plans[0];
  assert.equal(q.slots[0].target,"Boss6B");
  assert.ok(q.impact.percent>p.impact.percent);
  const update=setup({...newer.ctx.save,CardEquip_0:q.slots.map(s=>s.target)});
  near(update.m.before,q.impact.after);
  assert.equal(Cards.calculate(update.ctx).plans[0].changes,0);
});
test("all modeled efficiencies are finite, only relevant stat and card effects enter",()=>{
  for(const goal of ["mining","chopping","catching","fishing","trapping","worship","lab","cooking","spelunking"]){
    const {m}=setup({},goal);
    assert.ok(m && Number.isFinite(m.before) && m.before>0,goal);
    near(m.compare([replace(1,{Weapon_Power:333})],{42:100}).percent,0);
    assert.ok(m.compare([],{84:50}).percent>0,goal);
    assert.ok(m.compare([],{}, {2:50}).percent>0,goal);
  }
  const div=setup({Divinity:[6]},"divinity").m;
  near(div.compare([],{46:100,84:100}).percent,0);
  near(div.compare([],{47:50}).percent,100*20/101);
  near(div.compare([replace(0,{"%_DIVINITY_EXP":10})],{47:50},{10:20}).percent,100*(1.1*1.2*(1+20/101)-1));
  assert.equal(setup({},"dungeon").m,null);
});
test("stone and card forecasts simulate the whole loadout without mutating the save",()=>{
  const {ctx,m}=setup({ChestOrder:["StoneW4"],ChestQuantity:[4]});
  const old=JSON.stringify(ctx.save);
  const {rows}=Gear.optimize(ctx,{scope:"weapon"});
  assert.ok(rows[0].stone);
  assert.ok(m.compare(rows).percent>0);
  near(m.compare(rows,undefined,undefined,false).percent,0);
  near(m.compare(rows,{96:8}).after,m.compare(rows).after*1.08);
  assert.equal(JSON.stringify(ctx.save),old);
});

test("saved lab links gate stamps, vials and damage independently",()=>{
  const save={Lv0_0:[100,0,0,0,0,0,0,0,0,0,0,0,700],AFKtarget_0:"Laboratory",
    StampLv:[{0:7}],CauldronInfo:{4:{15:8}},Breeding:{1:[3,2,1,1]},GreenStacks:["x","y"],
    Lab:{0:[91,353,824,377,1177,163,1330,380],14:{1:1,17:1}}};
  for(let i=1;i<4;i++){
    save["CharacterClass_"+i]=7;
    save["Lv0_"+i]=save.Lv0_0;
    save["AFKtarget_"+i]="Laboratory";
  }
  const linked=setup(save).m.base.model;
  assert.equal(linked.world.lab.linked.length,4);
  assert.equal(linked.stamp("BaseDmg"),14);
  assert.equal(linked.vial("WeaponPOW"),8);
  assert.equal(linked.world.lab.damage,7+2*3);
  const inactive=setup({...save,Lab:{...save.Lab,0:[]}}).m.base.model;
  assert.equal(inactive.world.lab.linked.length,0);
  assert.equal(inactive.stamp("BaseDmg"),7);
  assert.equal(inactive.vial("WeaponPOW"),4);
  assert.equal(inactive.world.lab.damage,0);
});
test("meal mastery, ribbons and sailing artifacts apply only to their own groups",()=>{
  const save={Meals:[[10]],CauldronP2W:{4:{9:0}},StuG:[2],StatueLevels_0:[[10]]};
  const base=setup(save).m.base.model;
  const boosted=setup({...save,Sailing:{3:{16:2,30:2,31:2}},CookMaster:[[5]],Ribbon:{28:2}}).m.base.model;
  near(base.meal("TotDmg"),20);
  near(boosted.meal("TotDmg"),20*1.5*1.14);
  near(base.sigil(4),75);
  near(boosted.sigil(4),225);
  near(boosted.statue(0),base.statue(0)*1.3);
  assert.equal(boosted.world.shimmer,3);
});
test("permanent plush tiers are counted once and daily rewards come from the save",()=>{
  const base=setup({},"mining").m;
  const flag=require("./base").GM.n2l[68];
  const save={DailyGift:"[[100]]",DailyGiftPlush:[[0,2,0,0,0,0],[0,2,0]],Research:{20:{5:3}},OptLacc:{311:flag}};
  const m=setup(save,"mining").m;
  assert.deepEqual(m.explain(m.base).mining,{gifts:9,munch:1.3,event:2,ores:1});
  near(m.before-12,(base.before-12)*9*1.3*2);
  near(setup(save,"fishing").m.before,setup({},"fishing").m.before);
  near(setup({...save,DailyGift:[[1000]]},"mining").m.before-12,(m.before-12)*2);
});
test("Tome uses mastery thresholds, sparse stamps, saved progress and no fictitious times",()=>{
  const {points}=require("./tome");
  assert.equal(points([10,2,100,2],20,429),0);
  assert.equal(points([10,2,100,2],20,430),100);
  assert.equal(points([10,3,200,0],undefined,500),0);
  assert.equal(points([10,3,200,0],51,500),0);
  const save={Lv0_0:[2000,45,51],OptLacc:{196:1}};
  const original=setup(save).m;
  const updated=setup({...save,StampLv:[{0:5000,2:5000,length:10000}]}).m;
  assert.equal(updated.base.model.world.tome.points-original.base.model.world.tome.points,Math.ceil(1000*.85**.7));
  assert.ok(updated.before>original.before);
});
test("Killroy, eclipse and friend bonuses change the expected damage groups",()=>{
  const base=setup({}).m;
  const m=setup({KRbest:{mushG:100000}}).m;
  near(m.before,base.before*2);
  const data=require("./skills-data"), map=data.death[0][0][1];
  const save={KLA_0:{[map]:[-2e9]},Rift:[20],OptLacc:{476:"0,12000"}};
  const enhanced=setup(save).m;
  assert.equal(enhanced.base.model.world.eclipse,1);
  assert.equal(enhanced.base.model.world.friends[0],100);
  const plain=setup({...save,Rift:[19],OptLacc:{}}).m;
  near(enhanced.explain(enhanced.base).uncappedTotal,plain.explain(plain.base).uncappedTotal*1.05*2);
});
