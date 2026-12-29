const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const {pack}=require("../../characters/transfer");
const CraftGear=require("../src/gear");
const ToolboxProfile=require("../../shared/profile");
const D=require("../src/data.json");

// Exercise the real Craft Planner parser and recursive expansion with only
// the controls and storage they read. No game save fixture is required.
const source=fs.readFileSync(path.join(__dirname,"../src/template.html"),"utf8");
const slice=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
const code=[
  slice("const asArr =","const store ="),
  slice("const E = D.tabs","// ---------- state"),
  slice("function addInv(","function forgeMult("),
  slice("function rememberGear(","window.receiveGearPlan="),
  `let acct,gearSlots=[],gearKey=null,gearError=false,waitingGear=null;
   const store={get:k=>storage.get(k),set:(k,v)=>storage.set(k,v),del:k=>storage.delete(k)};
   const $=key=>({checked:switches[key]!==false});
   ({set(data,live=false){acct=parseSave(data);gearAccount(live)},
     send(slots,keep=false,profile){importGear({slots,keep,profile});return !gearError},
     compute})`
].join("\n");
function setup(plan=[],switches={}){
  return vm.runInNewContext(code,{CraftGear,ToolboxProfile,D,plan,switches,storage:new Map(),requestAnimationFrame(){}});
}
const axe="TestObj7", bayonet="TestObj3";
const row=(player,wear=true)=>({
  player:{index:player},slot:1,current:{id:axe},item:{id:bayonet},
  plan:{usesWorn:wear,make:{TestObj3:1,TestObj7:1}}
});
const data={
  playerNames:["Alpha","Beta"],Lv0_0:[60,0,45],Lv0_1:[60],EquipOrder_0:[{1:axe}],EquipOrder_1:[{1:axe}],
  ChestOrder:["ForestTree","PureWater"],ChestQuantity:[2500,16]
};
test("batch sends only requested final items, grouping duplicates and counting worn parts once",()=>{
  const slots=pack([row(0),row(1)]);
  assert.equal(slots.length,2);
  assert.equal(JSON.stringify(slots).includes("make"),false);
  const tool=setup();
  tool.set(data);
  tool.send(slots);
  const result=tool.compute();
  assert.equal(result.gear.total,2);
  assert.equal(result.gear.groups.size,1);
  assert.equal(result.planQ[bayonet],2);
  assert.equal(result.crafts[axe],undefined);
  assert.equal(result.rows.find(r=>r.id===axe).have,2);
  assert.equal(result.rows.filter(r=>r.miss>0).length,0);
});
test("send one or several characters, refresh or replace a selection while preserving manual entries",()=>{
  const manual=[{id:bayonet,q:3}];
  const tool=setup(manual);
  tool.set(data);
  const input=[row(0),row(1)];
  tool.send(pack(input,1));
  assert.equal(tool.compute().planQ[bayonet],4);
  tool.send(pack(input,0),true);
  tool.send(pack(input,1),true);
  assert.equal(tool.compute().planQ[bayonet],5);
  tool.send(pack(input,0));
  assert.equal(tool.compute().planQ[bayonet],4);
  assert.deepEqual(manual,[{id:bayonet,q:3}]);
});
test("changes to equipped items and inventory recalculate requirements, with account isolation",()=>{
  const tool=setup();
  tool.set(data);
  tool.send(pack([row(0),row(1)]));
  tool.set({...data,EquipOrder_0:[{1:bayonet}],EquipOrder_1:[{1:"Blank"}]},true);
  const result=tool.compute();
  assert.equal(result.gear.done,1);
  assert.equal(result.gear.changed,1);
  assert.equal(result.crafts[axe],1);
  assert.equal(result.rows.find(r=>r.id==="CraftMat5").miss,125);
  tool.set({...data,playerNames:["SomeoneElse"]},true);
  assert.equal(tool.compute().gear.total,0);
  assert.equal(tool.send(pack([row(0)]),false,ToolboxProfile.key(data)),false);
  assert.equal(tool.compute().gear.total,0);
  tool.set(data);
  assert.equal(tool.compute().gear.total,2);
});
test("modified gear and spares reserved for another character are excluded from consumption",()=>{
  const tool=setup();
  const reserve={player:{index:1},slot:1,item:{id:axe,source:{owner:-1,index:1}}};
  const stock={...data,ChestOrder:[axe,axe],ChestQuantity:[1,1],CMm:'{"0":{"STR":2}}',EquipOrder_1:[{1:"Blank"}]};
  tool.set(stock);
  tool.send(pack([row(0,false),reserve]));
  assert.equal(tool.compute().crafts[axe],1);
  tool.set({...stock,CMm:"{}"},true);
  assert.equal(tool.compute().crafts[axe],undefined);
  tool.set({...stock,EquipOrder_1:[{1:axe}]},true);
  assert.equal(tool.compute().crafts[axe],undefined);
});
test("wrapped and indexed save forms obey inventory toggle, and rejected ids cannot enter plan",()=>{
  const switches={};
  const tool=setup([],switches);
  tool.set({data:{...data,InventoryOrder_1:'{"0":"TestObj7","length":1}',ItemQTY_1:{0:1}}});
  tool.send([...pack([row(0,false)]),{player:1,slot:0,craft:bayonet},{player:0,slot:2,craft:"__proto__"}]);
  assert.equal(tool.compute().gear.total,1);
  assert.equal(tool.compute().crafts[axe],undefined);
  switches["#useInv"]=false;
  assert.equal(tool.compute().crafts[axe],1);
  switches["#expand"]=false;
  assert.equal(tool.compute().rows.find(r=>r.id===axe).miss,1);
});
