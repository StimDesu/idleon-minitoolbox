const test=require("node:test");
const assert=require("node:assert/strict");
const T=require("./core");
const D=require("./data");
function sample(extra={}){
  return T.load({CharacterClass_0:29,Lv0_0:[100,0,0,0,0,0,0,50],
    EquipOrder_0:[[],{4:"TrapBoxSet7"}],OptLacc:{47:4},Tower:{6:1},Rift:[5],
    Refinery:{6:[0,1,0,1]},...extra});
}
const collect={rate:100,expRate:100,pack:1,open:1};
const hero={qty:100,xp:1,eff:0,bonus:1,shiny:1};
function best(goal,key="Critter1",collector=collect){
  return T.modes.map(m=>T.score(key,m,hero,collector)).sort(T.compare(goal))[0];
}
test("every timer pays once per complete sequence of daily checks",()=>{
  assert.equal(T.modes.length,32);
  assert.deepEqual(T.modes.filter(x=>x.type===6).map(x=>x.days),[1,1,1,2,7,28]);
  assert.equal(best("Q").mode.q,200);
  assert.equal(best("Q").Q,4000);
  assert.equal(best("X").mode.x,75);
  assert.equal(best("X").Q,0);
  assert.equal(best("S","Critter11").mode.r,125);
  assert.equal(best("S","Critter5",{...collect,open:1.55}).mode.r,60);
  assert.equal(T.award(9e9,10,200,{...collect,pack:4},2).Q,1e9);
  assert.equal(T.award(9e9,10,200,{...collect,pack:4},2).S,2);
});
test("threshold changes only ordinary yield",()=>{
  const results=[34,35].map(eff=>T.score("Critter1",T.modes[0],{...hero,eff},collect));
  assert.deepEqual(results.map(x=>x.Q),[100,156]);
  assert.equal(results[0].S,results[1].S);
  assert.equal(results[0].X,results[1].X);
});
test("drone uses setter modes, owner slots and collector rewards",()=>{
  const a=sample({CharacterClass_1:7,Lv0_1:[55,0,0,0,0,0,0,6],EquipOrder_1:JSON.stringify([[],["Blank","Blank","Blank","Blank","TrapBoxSet2"]]),
    CauldronInfo:{1:{11:1}},PldTraps_1:JSON.stringify([[54,0,99,"Critter2",120,0,1200,300,75]])});
  a.heroes[1].pack=5;
  const r=T.plan(a,{goal:"X",owner:"1",setter:"0",collector:"1"});
  assert.equal(r.rows.length,3);
  assert.ok(r.rows.every(x=>x.owner.index===1&&x.h.index===0&&x.mode.type===3&&x.key==="Critter4"));
  assert.equal(r.current[0].left,1101);
  assert.equal(r.current[0].Q,60);
  assert.equal(r.current[0].X,120);
  assert.equal(r.c.pack,5);
  a.drone=0;
  assert.ok(T.plan(a,{goal:"Q",owner:"1",setter:"0"}).rows.every(x=>x.h.index===1&&x.mode.type<=1));
});
test("active salts, rank exponent, daily cycles, early stock and missing species",()=>{
  const a=sample({Refinery:{6:[0,4,0,1],7:[0,2,0,0],9:[0,4,0,1]},ChestOrder:["Critter3","Critter3"],ChestQuantity:[20,40]});
  const p=T.plan(a,{goal:"ref",sec1:3600,sec2:86400,extra1:1,buffer:15});
  const [s,m,t]=p.refs;
  assert.equal(s.stock,60);assert.equal(s.target,230);assert.equal(s.cost,8);
  assert.equal(s.assigned,2);assert.equal(s.bridge,140);
  assert.equal(m.target,0);assert.equal(m.cost,10);
  assert.equal(t.target,10);assert.equal(t.output,0);
  assert.equal(p.free,5);
  assert.ok(p.rows.every(x=>x.key==="Critter3"));
});
test("balanced plan protects fuel before assigning other goals and does not reuse slots",()=>{
  const a=sample({OptLacc:{47:4,363:12},Compass:{0:{42:60}},Atoms:{11:2}});
  const r=T.plan(a,{goal:"mix"});
  assert.equal(r.c.currentRate-r.c.rate,24);
  assert.deepEqual(new Set(r.rows.map(x=>x.purpose)),new Set(["ref","S","Q","X"]));
  assert.equal(new Set(r.rows.map(x=>x.slot)).size,7);
  assert.ok(r.refs[0].output>=r.refs[0].target);
  assert.ok(T.plan(a,{goal:"S",key:"Critter3"}).rows.every(x=>x.key==="Critter3"));
  assert.equal(D.critters.Critter1.uses.Critter1A.vial[0],28);
  assert.equal(T.plan(sample({OptLacc:{47:0}})).rows.length,0);
});
test("reset hero selection weighs bundle size against opening chance, with manual override",()=>{
  const a=sample({CharacterClass_1:7,Lv0_1:[55,0,0,0,0,0,0,6],EquipOrder_1:[[],{4:"TrapBoxSet1"}],
    Prayers_1:[3],PrayOwned:{3:1}});
  assert.equal(a.heroes[1].pack,21);
  assert.equal(T.plan(a,{goal:"S",key:"Critter1"}).c.index,1);
  assert.equal(T.plan(a,{goal:"S",key:"Critter1",collector:"0"}).c.index,0);
  assert.ok(T.plan(a,{goal:"S",key:"Critter1"}).total.S>T.plan(a,{goal:"S",key:"Critter1",collector:"0"}).total.S);
});
test("no drone requires a confirmed accessible map",()=>{
  const a=sample({Tower:[0],OptLacc:{47:1}});
  assert.equal(T.plan(a,{goal:"Q"}).rows.length,0);
  assert.equal(T.plan(sample({Tower:[0],OptLacc:{47:1},CurrentMap_0:16}),{goal:"Q"}).rows.length,7);
});
test("XP priority defaults to Voidwalker, protects their slots and can move to another owner",()=>{
  const a=sample({CharacterClass_1:4,Lv0_1:[100,0,0,0,0,0,0,51],SL_1:{42:20,43:21},
    CharacterClass_2:34,Lv0_2:[100,0,0,0,0,0,0,51],EquipOrder_1:[[],{4:"TrapBoxSet3"}]});
  const r=T.plan(a,{goal:"mix"});
  assert.equal(r.focus.index,1);
  assert.equal(r.rows.filter(x=>x.owner.index===1&&x.purpose==="X").length,3);
  assert.equal(r.rows.find(x=>x.purpose==="ref").owner.index,0);
  assert.ok(a.heroes[0].M.maestro(42,6)>0&&a.heroes[0].M.maestro(43,6)>0);
  assert.equal(a.heroes[2].M.maestro(42,6),0);
  assert.equal(a.heroes[2].M.maestro(43,6),0);
  assert.equal(T.plan(a,{goal:"mix",xpOwner:"0"}).focus.index,0);
  assert.equal(T.plan(a,{goal:"mix",xpOwner:""}).focus,null);
});
test("sequential kits plan distinct setter and collector gear, cards, capped food and prayers",()=>{
  const empty=()=>Array(16).fill("Blank"),donor=empty();
  donor[0]="EquipmentHats2";donor[10]="Trophy1";
  const a=sample({CharacterClass_1:34,Lv0_1:[110,0,0,0,0,0,0,40],EquipOrder_0:[empty(),{4:"TrapBoxSet7"},empty()],
    EquipOrder_1:[donor,{4:"TrapBoxSet4"},empty()],PrayOwned:{1:1,2:1,3:1,17:1},
    ChestOrder:["FoodG5","FoodTrapping1","FoodG9"],ChestQuantity:[1000000,30,230],
    MaxCarryCap_0:{Foods:100},FoodSlO_0:3,CardEquip_0:[],Cards0:{Boss2B:100,Gold:1},CSetEq_0:{}});
  const r=T.plan(a,{goal:"X",setter:0,collector:0,kits:true});
  const x=r.rows[0].h;
  assert.ok(x.xp>a.heroes[0].xp);
  assert.ok(x.kit.rows.some(y=>y.item.id==="EquipmentHats2"&&y.item.source.owner===1));
  assert.ok(x.kit.food[0].qty<1000000);
  assert.deepEqual(x.kit.prayers,[2,17]);
  assert.ok(x.kit.deck);
  assert.equal(r.c.kit.food[0].id,"FoodTrapping1");
  assert.ok(r.c.kit.rows.some(y=>y.item.id==="Trophy1"&&y.item.source.owner===1));
  assert.equal(r.c.kit.prayers[0],3);
  assert.equal(r.c.pack,21);
  assert.equal(a.heroes[0].pack,1);
});
test("drone owner keeps their trap even when the setter could borrow it",()=>{
  const empty=Array(16).fill("Blank");
  const a=sample({CharacterClass_1:4,Lv0_1:[100,0,0,0,0,0,0,60],EquipOrder_0:[empty,{4:"TrapBoxSet1"}],
    EquipOrder_1:[empty,{4:"TrapBoxSet7"}]});
  const r=T.plan(a,{goal:"X",setter:"0",kits:true});
  assert.equal(r.rows.find(x=>x.owner.index===0).h.tool,"TrapBoxSet7");
  assert.ok(r.rows.filter(x=>x.owner.index===1).every(x=>x.h.tool==="TrapBoxSet1"));
});
function hunter(extra={}){
  return sample({CharacterClass_0:21,SL_0:{310:1,311:4},SLpre_0:{310:4,311:8},
    SM_0:{310:10,311:15,312:20,313:25,631:5,636:20,646:10},...extra});
}
test("trapping talent priorities use independent active-presets, real caps and the other preset as a floor",()=>{
  const a=hunter(),before=T.plan(a,{goal:"X",talents:"off"});
  for(const [goal,id] of [["Q",311],["S",313],["X",312]]){
    const r=T.plan(a,{goal,talents:"free"});
    const p=r.rows[0].h.talentPlan;
    assert.equal(p.points[id],(a.save.SL_0[id]||0)+7);
    assert.equal(r.c.talentPlan.points[310],8);
    assert.equal(r.c.talentPlan.points[311],4);
    assert.ok(r.c.rate>before.c.rate);
    if(goal==="X")assert.ok(r.total.X>before.total.X);
    for(const section of p.sections){
      assert.ok(section.rows.every(x=>x.target>=x.before&&x.target<=x.cap));
      assert.equal(section.rows.reduce((s,x)=>s+x.target-x.before,0)+section.left,section.free);
    }
  }
  assert.deepEqual(a.save.SL_0,{310:1,311:4});
});
test("manual point counts and star pool are separate, respec preserves unrelated investments",()=>{
  const a=hunter({SL_0:{310:2,311:10,302:10},SM_0:{310:9,311:17,312:12,302:10,631:3,636:20,646:10}});
  const free={"0-2":0,"0-5":6};
  const normal=T.plan(a,{goal:"X",talents:"free",free});
  assert.equal(normal.c.talentPlan.points[310],2);
  assert.equal(normal.c.talentPlan.points[631],3);
  assert.equal(normal.c.talentPlan.sections.find(s=>s.t===5).left,3);
  const plan=T.plan(a,{goal:"X",talents:"move",free});
  const p=plan.rows[0].h.talentPlan.points;
  assert.equal(p[312],12);
  assert.equal(p[302],10);
  assert.equal(p[310],0);
  assert.equal(plan.c.talentPlan.points[310],9);
  assert.equal(plan.c.talentPlan.points[302],10);
  const missing=T.plan(sample(),{talents:"free"});
  assert.equal(missing.c.talentPlan,null);
});
test("point projections feed the kit evaluator without touching saved totals",()=>{
  const a=hunter({PVStatList_0:[100,100,100,100],SM_0:{11:10,310:30,311:4,312:30,313:30,631:7}});
  const config={goal:"Q",kits:true,talents:"free",free:{"0-0":10,"0-2":0}};
  const r=T.plan(a,config);
  assert.ok(r.rows[0].h.metric.base.stats.AGI>100);
  assert.equal(a.heroes[0].metric.base.stats.AGI,100);
  const other=T.plan(a,{...config,free:{"0-0":0,"0-2":0}});
  assert.equal(other.rows[0].h.metric.base.stats.AGI,100);
});
