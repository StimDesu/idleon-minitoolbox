const test=require("node:test");
const assert=require("node:assert/strict");
const Fishing=require("./fishing"),Cards=require("./cards"),Impact=require("./impact");
const Profile=require("../shared/profile");
function run(extra={},opts={}){
  const save={CharacterClass_0:7,Lv0_0:[100,54,50,45,21,0,19,23,0,51,10,0,16],
    PVStatList_0:[301,240,201,125,100],EquipOrder_0:[{1:"TestObj7"},{2:"FishingRod3"},{}],
    CardEquip_0:[],Cards0:{},CSetEq_0:{},PVFishingToolkit_0:[0,0],
    FamValFishingToolkitOwned:JSON.stringify([{0:0,1:1,length:2},[0,1]]),...extra};
  const players=Profile.players(save,"en"),ctx={save,players,cardState:Cards.read(save,players)};
  ctx.engine=Impact.create(ctx);
  const original=JSON.stringify(save);
  const r=Fishing.optimize(ctx,{index:0,observed:2590000,mode:"quest",...opts});
  assert.equal(JSON.stringify(save),original);
  return r;
}
test("Hermit Can streak uses yellow chance, independent of stack size",()=>{
  const {best:b}=run();
  assert.equal(b.kit.a,1);assert.equal(b.kit.b,0);
  assert.equal(b.pct,43.26);
  assert.deepEqual(b.chances[0],[41.21,43.26,12.54,2.99]);
  assert.ok(b.stack>3);
  assert.equal(run({FamValFishingToolkitOwned:[]}).best.kit.a,0);
});
test("only physical copies can fill both ring slots",()=>{
  const ring="EquipmentRingsFishing1";
  for(const qty of [1,2]){
    const {items,best}=run({ChestOrder:Array(qty).fill(ring),ChestQuantity:Array(qty).fill(1)});
    assert.equal(items.filter(x=>x.id===ring).length,qty);
    assert.equal(best.pct,qty===1?48.41:52.43);
  }
});
test("rod level gate, equipped food, AFK multiplier and cards use the saved player",()=>{
  const extra={ChestOrder:["FishingRod4","FishingRod14"],ChestQuantity:[1,1]};
  const opts={mode:"afk",afkRate:150};
  const r=run(extra,opts);
  assert.equal(r.best.rod.id,"FishingRod4");
  assert.ok(Math.abs(r.best.afk-1.5)<1e-8);
  const food=run({...extra,EquipOrder_0:[{},{2:"FishingRod3"},{0:"FoodFish1"}],EquipQTY_0:[{},{},{0:20}]},opts);
  assert.ok(food.best.seconds<r.best.seconds);
  assert.equal(run(extra,{...opts,change:false}).best.rod.id,"FishingRod3");
});
test("thresholds, special pools and all 14 targets",()=>{
  for(let fish=0;fish<14;fish++){
    const {best:b}=run({},{fish,mode:"active",change:false});
    assert.ok(Number.isFinite(b.rate));
    if(fish>=12)assert.equal(b.pct,100);
    if(fish===10||fish===11)assert.equal(b.pct,0);
  }
  assert.equal(run({},{observed:49,change:false}).best.pct,0);
  assert.ok(run({},{observed:50,change:false}).best.pct>0);
});
test("a rod on another character is opt-in",()=>{
  const save={Lv0_1:[100,0,0,0,30],CharacterClass_1:7,EquipOrder_1:[{},{2:"FishingRod4"},{}],EquipOrder_0:[{},{2:"Blank"},{}]};
  assert.equal(run(save).error,"rod");
  assert.equal(run(save,{borrow:true}).best.rod.source.owner,1);
});
test("second-page keychains keep their rolled stats and cannot be duplicated",()=>{
  const {items,best}=run({ChestOrder:["EquipmentKeychain16"],ChestQuantity:[1],
    CMm:{0:{UQ1txt:"_YELLOW_DEPTH",UQ1val:20}}});
  assert.equal(items.filter(x=>x.id==="EquipmentKeychain16").length,1);
  assert.equal(best.pct,48.41);
});
test("wrong-depth jewelry can be taken off even without a spare",()=>{
  const {items,best}=run({EquipOrder_0:[{5:"EquipmentRingsFishing2"},{2:"FishingRod3"},{}]});
  assert.equal(items[5].id,"Blank");
  assert.equal(best.pct,43.26);
});
