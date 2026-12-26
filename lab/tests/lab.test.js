const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const portraits=fs.readFileSync(require.resolve('../../shared/hat-data.js'),'utf8')+'\n'+
  fs.readFileSync(require.resolve('../../shared/portraits.js'),'utf8');
const source=portraits+'\n'+fs.readFileSync(require.resolve('../app.js'),'utf8').split('function drawRoute')[0];
function run(code){
  return vm.runInNewContext(source+'\n'+code,{
    Image:class {},
    window:{IDLEON_LAB_LAYOUT:require('../data/lab-layout.json')},
    document:{querySelector:id=>({value:id==='#order'?'optimal':0})},
    t:key=>key,assert,performance,setTimeout
  });
}
test('Lab calculates card levels and food instead of using raw copies',()=>run(`
  const s=parseSave({Lab:[[30,110],[6]],Lv0_0:[1],Cards0:'{"Crystal3":28}',Meals:[{11:16,25:18}]});
  characters=s.characters; importedLineCardBonus=s.lineCardBonus;
  assert.equal(importedLineCardBonus,72);
  assert.equal(lineWidths()[0],136);
`));
test('Booster coverage is fixed and released immediately when leaving its radius',()=>run(`
  acquiredJewels.add(9);acquiredJewels.add(19);
  const ts=targetRanges({pct:0,px:0});
  const all=targetRanges(rangeMods(ts));
  assert.equal(all[0].reach,158);
  for(const key of ['b8','b13','j9','j19'])assert.equal(all.find(t=>t.key===key).reach,80);
  const mod=keys=>rangeMods(ts.filter(t=>keys.includes(t.key))).pct;
  assert.equal(mod(['b8','j9','b13']),95);
  assert.equal(mod(['j9','b13']),80);
  assert.equal(mod(['b8','b13']),50);
  assert.equal(mod(['j9']),30);
`));
test('Search keeps an existing valid layout and exports only placement data',()=>run(`
 (async()=>{
  characters=[{name:'a',lineWidthManual:true,lineWidth:180,current:{x:112,y:242}}];
  const points=placementFromCurrent(), initial=evaluatePositions(points);
  assert.ok(initial.validation.valid);
  const {route:r}=await optimizeNetwork([['map',points]],performance.now()+90,()=>{});
  assert.ok(r.validation.valid);
  assert.ok(!betterScore(routeScore(initial),routeScore(r)));
  assert.equal(Object.keys(overlayPlan(r).steps[0]).sort().join(','),'end,name,slot,start');
 })()
`));

test('shared portraits resolve indexed, nested JSON and premium gear by roster slot',()=>run(`
  const save={Lab:[],Lv0_0:[1],Lv0_2:[1],playerNames:JSON.stringify({0:'First',2:'Third',length:3}),
    EquipOrder_0:JSON.stringify([JSON.stringify({0:'EquipmentHats53',8:'EquipmentHats130'})]),
    EquipOrder_2:{0:{0:'EquipmentHats39',8:'EquipmentHats38'}}};
  const [a,b]=parseSave(save).characters;
  assert.equal(a.name,'First');
  assert.equal(b.name,'Third');
  assert.equal(Portraits.equippedHat(a),137);
  assert.equal(Portraits.equippedHat(b),42);
  assert.equal(Portraits.equippedHat({equipment:[{0:'EquipmentHats53',8:'Blank'}]}),56);
  assert.equal(Portraits.equippedHat({equipment:[]}),undefined);
`));
