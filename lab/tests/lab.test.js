const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../app.js'),'utf8').split('function drawRoute')[0];
function run(code){
  return vm.runInNewContext(source+'\n'+code,{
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
