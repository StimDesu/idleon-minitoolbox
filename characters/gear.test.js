const test=require("node:test");
const assert=require("node:assert/strict");
const g=require("./gear");
const profile=require("../shared/profile");
function team(stock={},worn=["Blank","Blank"]){
  const save={ChestOrder:Object.keys(stock),ChestQuantity:Object.values(stock),
    CYAnvilTabsOwned:2,AnvilCraftStatus:[{24:0},{5:0}]};
  const players=worn.map((item,index)=>{
    save["Lv0_"+index]=[50,0,45];
    save["EquipOrder_"+index]=[{1:item}];
    return {index,level:50,classId:7};
  });
  return {save,players,selected:players.map(p=>p.index)};
}
const weapons={scope:"weapon"};
test("one weapon budget, held first slot reallocates all of it",()=>{
  const context=team({Jungle1:125,CraftMat5:125,StoneW4:2});
  const result=g.optimize(context,weapons);
  assert.deepEqual(result.make,{TestObj7:1});
  assert.equal(result.rows[0].item.id,"TestObj7");
  assert.equal(result.rows[1].item.id,"Blank");
  assert.deepEqual(result.stones,{StoneW4:2});
  const held=g.optimize(context,{...weapons,hold:new Set(["0-1"])});
  assert.equal(held.rows[1].item.id,"TestObj7");
  assert.equal(held.rows[0].benefit,0);
});
test("a spare with modifiers is worn once and respects free slots",()=>{
  const c=team({TestObj7:1,StoneW4:20});
  c.save.CMm=JSON.stringify({0:{STR:9,Upgrade_Slots_Left:-2}});
  const r=g.optimize(c,weapons);
  assert.equal(r.rows[0].item.values.STR,16);
  assert.equal(r.rows[0].item.slots,0);
  assert.equal(r.rows.filter(row=>row.item.source).length,1);
  assert.deepEqual(r.stones,{});
});
test("recipe chain uses replaced item once, and only if enabled",()=>{
  const context=team({ForestTree:1250,PureWater:8},["TestObj7"]);
  const r=g.optimize(context,weapons);
  assert.deepEqual(r.make,{TestObj3:1});
  assert.equal(r.rows[0].plan.usesWorn,true);
  const c=g.optimize(context,{...weapons,useWorn:false,target:true});
  assert.deepEqual(c.make,{TestObj7:1,TestObj3:1});
  assert.deepEqual(c.missing,{Jungle1:125,CraftMat5:125});
  assert.deepEqual(g.optimize(context,{...weapons,useWorn:false}).make,{});
});
test("shortfall calculation does not duplicate available stock",()=>{
  const context=team({Jungle1:150,CraftMat5:175});
  context.save.CYAnvilTabsOwned=1;
  const r=g.optimize(context,{...weapons,target:true});
  assert.deepEqual(r.make,{TestObj7:2});
  assert.deepEqual(r.take,{Jungle1:150,CraftMat5:175});
  assert.deepEqual(r.missing,{Jungle1:100,CraftMat5:75});
});
test("no locked recipe, wrong class or unequippable item in a target plan",()=>{
  for(const field of ["class","level","smith","recipe"]){
    const c=team({Jungle1:125,CraftMat5:125},["Blank"]);
    c.save.CYAnvilTabsOwned=1;
    if(field==="class") c.players[0].classId=31;
    if(field==="level") c.players[0].level=10;
    if(field==="smith") c.save.Lv0_0[2]=11;
    if(field==="recipe") c.save.AnvilCraftStatus[0][24]=-1;
    assert.deepEqual(g.optimize(c,{...weapons,target:true}).make,{});
  }
});
test("stone expectation stops at the last slot and respects opt out",()=>{
  assert.equal(g.expectedHits(1,2,.5),.75);
  assert.equal(g.expectedHits(3,10,1),3);
  assert.equal(g.expectedHits(2,2,0),0);
  const c=team({StoneW4:4},["TestObj7"]);
  assert.deepEqual(g.optimize(c,{...weapons,stones:"off"}).stones,{});
  assert.deepEqual(g.optimize(c,{...weapons,noStone:new Set(["0-1"])}).stones,{});
  assert.equal(g.optimize(c,weapons).rows[0].stone.effect.STR,3);
  assert.deepEqual(g.optimize(team({StoneW4:4},["EquipmentWandsArc0"]),weapons).stones,{});
});
test("conserve stones when every ingredient of an upgrade is at least 80% ready",()=>{
  const c=team({StoneW4:4,ForestTree:1000,PureWater:8},["TestObj7"]);
  const row=g.optimize(c,weapons).rows[0];
  assert.equal(row.next.ready,.8);
  assert.equal(row.interim,true);
  assert.equal(row.stone,undefined);
  assert.ok(g.optimize(c,{...weapons,reserve:"off"}).rows[0].stone);
});
test("wrapped saves, indexed objects, missing roster slots and account separation",()=>{
  const save=profile.parse({data:{Lv0_2:'{"0":56,"length":5}',CharacterClass_2:"7"},charNames:["Test",null,"Bar"]});
  assert.deepEqual(profile.players(save,"en").map(p=>[p.index,p.name,p.classId,p.level]),[[2,"Bar",7,56]]);
  assert.notEqual(profile.key(save),profile.key({playerNames:["Else"]}));
  assert.equal(profile.key(save),profile.key({playerNames:'["test"]'}));
  assert.equal(profile.key({}),null);
  assert.deepEqual(g.optimize({save,players:profile.players(save,"en"),selected:[2]}).rows,[]);
});
