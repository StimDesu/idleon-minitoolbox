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

test("auto checks each hero's levels, world, cave, dream and shared portal",()=>{
  const save={Lv0_0:[100,9,0,0,14],Lv0_1:[100,25,0,0,30],KLA_1:'{"0":[0],"303":[0]}',KLA_0:{303:[0]}};
  assert.deepEqual(XP.available(save,0,"mining"),["Copper"]);
  assert.ok(XP.available(save,1,"mining").includes("Plat"));
  assert.equal(XP.available(save,0,"fishing").length,0);
  assert.ok(XP.available(save,1,"fishing").includes("1-0"));
  save.CurrentMap_1=303;
  assert.ok(!XP.available(save,1,"catching").includes("Bug15"));
  for(let i=2;i<5;i++)save["KLA_"+i]={303:[0]};
  assert.ok(XP.available(save,1,"catching").includes("Bug15"));
  assert.ok(!XP.available(save,1,"mining").includes("Marble"));
  save.Dream=[0,0,1,1];save.Holes=[[],[2]];
  assert.ok(XP.available(save,1,"mining").includes("Marble"));
  assert.ok(XP.available(save,1,"mining").includes("Motherlode"));
  assert.ok(!XP.available(save,1,"chopping").includes("MotherlodeTREE"));
});
test("auto compares every eligible resource again with projected efficiency",()=>{
  const {m}=setup("mining",{},true,"auto");
  const rows=m.ranking(m.base);
  near(rows[0].value,m.before);
  for(const row of rows)near(row.value,setup("mining",{},true,row.key).m?.before||0);
  const changes=gear({STR:100000});
  const best=m.ranking(m.project(m.loadout(changes)))[0];
  assert.notEqual(best.key,rows[0].key);
  near(best.value,m.compare(changes).after);
});
test("existing gear uses worn tools and upgraded gear once, without crafting or stones",()=>{
  const worn=Array(16).fill("Blank");worn[12]="EquipmentCape24";
  const {ctx}=setup("mining",{CharacterClass_1:7,Lv0_1:[100,54],EquipOrder_1:[worn,["EquipmentTools3"]],
    EMm0_1:{12:{STR:25}},CharacterClass_2:7,Lv0_2:[100,54],EquipOrder_2:[Array(16).fill("Blank"),[]]},true,"auto");
  ctx.ownedOnly=true;
  ctx.selected.push(2);ctx.activities[2]="mining";ctx.training[2]=ctx.training[0];
  ctx.engine=Impact.create(ctx);
  const plan=Gear.optimize(ctx);
  const used=plan.rows.filter(r=>r.benefit>0);
  assert.deepEqual(used.map(r=>r.slot).sort(),[12,16]);
  assert.ok(used.every(r=>r.item.source.owner===1&&r.item.source.worn));
  assert.ok(used.find(r=>r.slot===12).item.values.STR>=25);
  assert.deepEqual(plan.make,{});assert.deepEqual(plan.stones,{});
});

test("hourly action ranking respects trap unlocks, totem waves and charge",()=>{
  const save={OptLacc:{47:2},KLA_0:{0:[0],14:[0],24:[0]},TotemInfo:"[[20,0,150]]"};
  const trap=setup("trapping",save,true,"auto").m;
  assert.equal(trap.ranking(trap.base)[0].key,"Critter2");
  assert.equal(trap.explain(trap.base).actions,3);
  near(trap.compare([],{46:100,47:20}).percent,0);
  save.CurrentMap_0=30;
  const worship=setup("worship",save,true,"auto").m;
  assert.equal(worship.kind,"xpRate");
  const rows=worship.ranking(worship.base);
  assert.deepEqual(rows.map(r=>r.key),["Soul1","Soul3"]);
  assert.equal(rows[1].value,0);
  assert.equal(worship.ranking(worship.project(worship.loadout([]),{52:60}))[0].key,"Soul3");
  assert.ok(worship.compare([],{54:50}).percent>0);
});
test("owned mode finds pieces in storage and other characters' bags",()=>{
  for(const [items,owner] of [[{ChestOrder:["EquipmentCape24"],ChestQuantity:[1]},-1],
    [{InventoryOrder_1:["EquipmentCape24"],ItemQTY_1:[1]},1]]){
    const {ctx}=setup("mining",{CharacterClass_1:7,Lv0_1:[100,54],...items},true,"auto");
    const row=Gear.optimize({...ctx,ownedOnly:true}).rows.find(r=>r.slot===12);
    assert.equal(row.item.source.owner,owner);
  }
});
