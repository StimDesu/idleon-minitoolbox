const test=require("node:test");
const assert=require("node:assert/strict");
const S=require("../src/core"), D=require("../src/data.json");
const options={mode:"auto",target:-1,tier:2,odd:960,pct:0,capacity:5,min:120,speed:1,loot:1,find:1,hours:8};
function sample(){
  return {Sailing:[[-1,-1,0,0,0,0],[],[1,1],Array(41).fill(0)],
    Boats:[[0,0,0,8,12.5,7],[1,1,0,1,0,1]],
    Captains:[[0,0,0,2,0,4,6],[1,1,2,3,0,5,7]],SailChests:[]};
}
const read=save=>S.read(save,D);
test("nested JSON and indexed objects preserve assignment slots",()=>{
  const save=sample();
  save.Sailing=JSON.stringify(save.Sailing);
  save.Boats={0:JSON.stringify(save.Boats[0]),1:save.Boats[1],length:2};
  const s=read({data:save});
  assert.equal(s.caps[0].bonus[0],20);
  assert.equal(s.boats[1].cap,1);
  assert.deepEqual(s.islands.filter(r=>r.scout).map(r=>r.i),[2,3,5]);
  assert.equal(s.islands[15].arts[0].id,33);
  assert.equal(s.islands[16].arts[3].id,40);
});
test("speed and loot thresholds, elapsed distance, minimum time and reassignment",()=>{
  const s=read(sample()),b=s.boats[0],r=s.islands[0];
  const t=S.route(s,b,s.caps[0],r,options);
  assert.equal(t.st.speed,52*1.2);
  assert.equal(t.st.loot,29);
  assert.equal(t.first,1);
  assert.equal(t.hours,2);
  assert.equal(t.trips,4);
  assert.equal(S.route(s,b,s.caps[1],r,options).first,2);
  assert.ok(S.route(s,b,s.caps[0],s.islands[2],options).cloud);
});
test("storage and one held chest per ship, including a full pile",()=>{
  const save=sample();save.SailChests=Array(5).fill([10,1,1,0]);
  const s=read(save),p=S.plan(s,options);
  assert.equal(p.space,0);
  assert.equal(S.summary(p.proposed,options).waiting,2);
  assert.equal(S.summary(p.proposed,options).stored,0);
  const q=S.plan(s,{...options,clear:true});
  assert.equal(S.summary(q.proposed,options).stored,5);
  save.Boats[1]=[1,-1,2.01,1,0,1];
  const held=S.plan(read(save),options);
  assert.equal(held.held,1);
  assert.equal(held.proposed.length,1);
  assert.equal(held.proposed[0].c.id,0);
});
test("never recommend an inaccessible island or completed artifact",()=>{
  const save=sample();save.Sailing[3][0]=2;
  for(const id of [0,7]){
    const p=S.plan(read(save),{...options,mode:"art",target:id});
    assert.equal(p.available.length,0);
  }
  assert.equal(S.plan(read(save),{...options,mode:"cloud",target:4}).available.length,0);
  assert.deepEqual(S.plan(read({Sailing:[]}),options).proposed,[]);
});
test("tiers depend on progression; first success blocks later rolls",()=>{
  const s=read({...sample(),Rift:[30]});
  assert.equal(s.maxTier,3);
  const o={...options,find:100,mode:"art",target:1};
  const t=S.route(s,s.boats[0],s.caps[0],s.islands[0],o);
  assert.equal(t.odds[0].chance,0);
  assert.equal(S.denominator({level:1},0,o),850);
  assert.equal(S.denominator({level:2},1,o),1150);
});
test("respect pins, avoid duplicate assignments and preserve the save",()=>{
  const save=sample(),s=read(save),initial=JSON.stringify(s);
  for(const mode of ["art","auto","loot","cloud"]){
    const o={...options,mode,target:mode==="art"?4:-1};
    const p=S.plan(s,o,new Set([0]));
    assert.equal(p.proposed[0].c.id,0);
    assert.equal(p.proposed[0].r.i,0);
    assert.equal(new Set(p.proposed.map(t=>t.c.id)).size,p.proposed.length);
    assert.ok(S.summary(p.proposed,o).score>=S.summary(p.current,o).score);
  }
  assert.equal(JSON.stringify(s),initial);
});
test("long voyages show a destination without crediting premature rewards",()=>{
  const o={...options,mode:"cloud",target:3,hours:1};
  const p=S.plan(read(sample()),o);
  assert.ok(p.noArrival&&p.proposed.every(t=>t.r.i===3));
  assert.equal(S.summary(p.proposed,o).score,0);
});
test("candidates remain separate from hired captains",()=>{
  const save=sample();save.Captains[30]=[2,1,-1,5,0,150,0];
  const s=read(save),o={...options,mode:"loot"};
  assert.equal(s.caps.length,2);
  assert.ok(S.hire(s,o,new Set())[0].gain>0);
  assert.equal(S.hire(s,o,new Set([0,1]))[0].gain,0);
});
