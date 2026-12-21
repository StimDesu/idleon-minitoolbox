const test=require("node:test");
const assert=require("node:assert/strict");
const L=require("../src/core"), D=require("../src/data.json");

const raw=()=>({CharacterClass_0:40,SM_0:'{"483":100}',SL_0:{483:100,539:100},SLpre_0:{483:55},
  PlayerStuff_0:[0,1],Tower:[0,1],Lv0_0:{14:35},Divinity:{12:1},companions:[{id:1,level:1}],
  CharacterClass_1:34,Lv0_1:[550],SM_1:{},SL_1:{},SaltLick:{4:10},TaskZZ2:{2:{2:5}}});
function row(r,id,opts={}){
  const s=L.read(r,D);
  return L.rank(s,D,{char:0,preset:0,max:s.max,slug:s.slug,extra:{},...opts}).find(x=>x.id===id);
}
test("effective cap and preset-specific cooldown threshold",()=>{
  const r=raw(),x=row(r,483);
  assert.deepEqual([x.n,x.cap,x.bonus,x.now,x.need,x.after,x.book,x.preset],[100,100,48,148,152,203,true,1]);
  assert.equal(row(r,483,{preset:1}).bonus,42);
  assert.equal(row(r,483,{max:151}).book,false);
  r.SM_0={483:152};
  assert.equal(row(r,483).points,true);
  assert.equal(row(r,483).book,false);
  r.SL_0[483]=152;
  assert.equal(row(r,483).book,false);
  assert.equal(row(r,483).points,false);
});
test("no first point, excluded skills, shared caps, missing companion data",()=>{
  const r=raw();
  delete r.companions;
  assert.equal(L.read(JSON.stringify(r),D).unknown,true);
  assert.equal(row(r,483).bonus,23);
  assert.equal(row(r,490).now,0);
  assert.equal(row(r,539).bonus,0);
  assert.equal(row(r,10),undefined);
  assert.equal(row(r,585),undefined);
  assert.deepEqual(L.path(29),[18,19,21,25,29]);
  assert.deepEqual(L.path(12),[6,7,9,12]);
  assert.throws(()=>L.read({},D));
});
test("book vs points at 149/150, 199/200, 349/350",()=>{
  for(const goal of [150,200,350]){
    const r=raw(),opts={goal,max:goal};
    r.SM_0={490:goal-49};r.SL_0[490]=goal-49;
    assert.equal(row(r,490,opts).book,true);
    r.SM_0[490]++;
    assert.equal(row(r,490,opts).book,false);
    assert.equal(row(r,490,opts).points,true);
    r.SL_0[490]++;
    assert.equal(row(r,490,opts).points,false);
  }
});
test("Voidwalker milestones and symbol steps",()=>{
  const r={...raw(),CharacterClass_0:4,SL_0:{49:129},SM_0:{49:155}};
  const x=row(r,49);
  assert.deepEqual([x.now,x.need,x.book,x.points],[129,150,false,true]);
  assert.deepEqual([0,1,19,20,100].map(L.symbol),[0,1,1,2,6]);
});
test("limits, completion, variable checkout cost and elapsed time",()=>{
  const r={...raw(),Sailing:{3:{21:2}},AchieveReg:{145:-1},Atoms:{7:1},GemItemsPurchased:{113:4},
    BribeStatus:{18:1},OptLacc:{55:18},TimeAway:'{"BookLib":123}',Lab:{16:{3:1}}};
  const s=L.read({data:r},D);
  assert.deepEqual([s.min,s.max,s.guaranteed,s.progress],[126,220,true,1000]);
  const cost=n=>Math.round(14400*(1+.1*n**1.4)/(1.02*1.35));
  assert.equal(L.wait(s,20),cost(18)+cost(19)-123);
  assert.equal(L.wait(s,18),0);
});
