const test=require("node:test");
const assert=require("node:assert/strict");
const plan=require("../src/foraging.js");
const engine=require("../src/optimizer.js");
const pet=(key,g,v=100)=>({key,g,v});
function book(maps,bank=[]){
  return {maps,bank,pets:[...Array(27),...maps.flat().map(p=>p?["pet",p.g,p.v]:["none",0,0])]};
}
test("a stored Borger benefits from the Forager above, locks prevent use",()=>{
  const b=book([[pet(27,2),null,null,null],[null,null,null,null]],[pet(-1,33)]);
  const snapshot=JSON.stringify(b);
  const r=plan(b,new Set([27]),engine);
  assert.equal(r.after[1],1000);
  assert.equal(r.layout[0][0].key,27);
  assert.deepEqual(plan(b,new Set([27,-1]),engine).steps,[]);
  assert.equal(JSON.stringify(b),snapshot);
});
test("line up Targeter without removing fighters or losing power",()=>{
  const b=book([[pet(27,20),pet(28,1),null,null],[null,pet(32,20),null,null]]);
  const r=plan(b,new Set([27]),engine);
  assert.equal(r.layout[1][0].key,32);
  assert.equal(r.layout[0][1].key,28);
  assert.equal(r.after[1],500);
  assert.ok(r.after.every((n,i)=>n>=r.before[i]));
});
test("hatch plans respect unlocks, pins and priority without reusing a slot",()=>{
  const b=book([Array(4).fill(null),Array(4).fill(null)]);
  const r=plan(b,new Set(),engine,{allowed:new Set([2]),focus:1,strength:125});
  assert.equal(r.breeds[0].a.i,1);
  assert.equal(r.breeds[0].changes[0].to,250);
  assert.ok(r.breeds.every(x=>x.q.g===2));
  assert.equal(new Set(r.breeds.map(x=>x.a)).size,5);
  assert.deepEqual(plan(book([]),new Set(),engine).breeds,[]);
});
test("keep bar and extra spice passives on their maps",()=>{
  const b=book([[pet(27,16),pet(28,17),pet(29,21),pet(30,0)]],[pet(-1,15,1000)]);
  const r=plan(b,new Set(),engine);
  assert.deepEqual(r.steps,[]);
  assert.deepEqual(r.breeds,[]);
});
