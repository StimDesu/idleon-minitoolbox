const test=require("node:test");
const assert=require("node:assert/strict");
const XP=require("./skillxp"),Gear=require("./gear"),Fishing=require("./fishing");
const Cards=require("./cards"),Impact=require("./impact"),Profile=require("../shared/profile");
function setup(skill,extra={},xp=true,target){
  const save={CharacterClass_0:7,Lv0_0:[100,54,50,45,20,0,19,23,0,51,10,0,16,0,27],
    PVStatList_0:[301,240,201,125,100],EquipOrder_0:[Array(16).fill("Blank"),{2:"FishingRod3"},{}],
    CardEquip_0:[],Cards0:{},CSetEq_0:{},...extra};
  const players=Profile.players(save,"en");
  const ctx={save,players,selected:[0],activities:{0:skill},training:{0:{skill,xp,target}},cardState:Cards.read(save,players)};
  ctx.engine=Impact.create(ctx);
  return {ctx,m:ctx.engine.forPlayer(players[0],skill)};
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8*Math.max(1,Math.abs(y)),x+" vs "+y);
const gear=(values)=>[{slot:1,current:{values:{}},item:{values}}];
test("individual skill EXP uses the game's own stat rather than another skill's EXP",()=>{
  for(const [skill,stat] of Object.entries({mining:25,chopping:28,fishing:31,catching:40,trapping:58,lab:79,cooking:85,spelunking:97})){
    const {m}=setup(skill,{Spelunk:{8:{0:200}}});
    assert.ok(m?.training,skill);
    assert.ok(m.compare([],{[stat]:50}).percent>0,skill);
    near(m.compare([],{[stat===25?28:25]:50}).percent,0);
    assert.ok(m.compare([],{}, {10:20}).percent>0);
    if(skill==="lab")near(m.compare([],{50:20}).percent,0);
    else assert.ok(m.compare([],{50:20}).percent>0);
  }
});
test("manual skills use EXP per action without the AFK claim",()=>{
  for(const skill of ["worship","trapping"]){
    const {m}=setup(skill);
    assert.equal(m.kind,"xpAction");
    near(m.compare([],{46:100,47:20}).percent,0);
    assert.ok(m.compare(gear({"%_SKILL_EXP":20})).percent>0);
  }
});
test("AFK claim rolls inclusive integers from 0 to 100 and caps card 47 at 20",()=>{
  const {m}=setup("fishing");
  near(m.compare([],{47:60}).percent,100*20/101);
  assert.ok(m.compare([],{45:50}).percent>0);
  assert.ok(m.compare([],{39:50}).percent>0);
  assert.ok(m.compare(gear({"%_FISHING_XP_GAIN":10})).percent>0);
});
test("mining resource selection and chance thresholds",()=>{
  assert.equal(XP.mastery(24,100),0);
  near(XP.mastery(25,100),1.512*(.25-.0763)/5.25);
  assert.equal(XP.mastery(1000,100),1);
  assert.equal(XP.selected({AFKtarget_0:"Iron"},0,"mining"),"Iron");
  assert.equal(XP.selected({AFKtarget_0:"Iron"},0,"mining","Gold"),"Gold");
  assert.equal(setup("mining",{},true,"Ore14").m,null);
  const {m}=setup("mining");
  near(m.compare(gear({"%_MINING_XP_MULTI":300})).percent,300);
});
test("deck and available cape change with the objective",()=>{
  const items={Cards0:{Iron:1,Gold:1},ChestOrder:["EquipmentCape24"],ChestQuantity:[1]};
  const xp=setup("mining",items),eff=setup("mining",items,false);
  const deck=ctx=>Cards.calculate(ctx).plans[0].slots.map(s=>s.target);
  assert.ok(deck(xp.ctx).includes("Gold"));
  assert.ok(deck(eff.ctx).includes("Iron"));
  assert.equal(Gear.optimize(xp.ctx).rows.find(r=>r.slot===12).item.id,"EquipmentCape24");
  assert.equal(Gear.optimize(eff.ctx).rows.find(r=>r.slot===12).item.id,"Blank");
});
test("fishing EXP ranks the entire pool and respects saved tackle",()=>{
  const {ctx}=setup("fishing",{FamValFishingToolkitOwned:[[0,1,5],[0,2,4]]},false);
  const run=fish=>Fishing.optimize(ctx,{index:0,mode:"xp",fish,change:false});
  const first=run(0),last=run(3);
  assert.equal(first.best.score,last.best.score);
  assert.ok(first.best.rate>=first.before.rate);
  assert.equal(first.best.rate,Math.max(...first.best.bySpot));
  const {m}=setup("fishing",{},true,"0-0");
  near(first.before.bySpot[0],m.before);
});
test("Divinity points and personal EXP favor different available styles",()=>{
  const s={Lv0_0:{14:25},Divinity:[3]};
  assert.equal(XP.meditation(s,0,true).name,"Vitalic");
  assert.deepEqual(XP.meditation(s,0,false),{name:"Focus",rate:4,before:0});
});
