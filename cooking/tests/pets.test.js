const test=require("node:test");
const assert=require("node:assert/strict");
const book=require("../src/pets.js");
const plan=require("../src/optimizer.js");
const data=require("../src/pets.json");

test("game gene names and foraging classification match optimizer",()=>{
  assert.deepEqual(data.genes.map(x=>x[0]),plan.names);
  data.genes.forEach((g,i)=>assert.equal(plan.gather.has(i),g[1]===1));
});
test("physical slots, string rows and sparse save arrays",()=>{
  const pet=["mushG","0",111];
  const save={Pets:{0:pet,27:JSON.stringify(pet),length:31},PetsStored:[pet],Breeding:[[],[],[0,0,0,0,2]],OptLacc:{89:15}};
  const b=book.read(k=>save[k],[0,-1],data,v=>typeof v==="string"?JSON.parse(v):v);
  assert.equal(b.yard.length,7);
  assert.equal(b.bank[0].key,-1);
  assert.equal(b.maps[0][0].key,27);
  assert.equal(b.wave,15);
  assert.deepEqual(book.read(()=>null,[],data,x=>x).maps,[]);
});
test("Monolithic reduces growth, claim resets base",()=>{
  assert.equal(book.requirement(5,0,[]),5);
  assert.equal(book.requirement(5,1,[]),6*1.02);
  assert.ok(book.requirement(5,5,[{g:16}])<book.requirement(5,5,[]));
});
test("fill a real vacancy only once and honor locks",()=>{
  const pets=[...Array(27),["none",0,0],["none",0,0]];
  const run=pins=>plan.optimize(pets,[["beanG",2,123]],1,[],5,0,new Set(pins));
  assert.equal(run([]).steps.length,1);
  assert.equal(run([27]).steps[0].a.j,1);
  assert.equal(run([-1]).steps.length,0);
  assert.equal(run([27,28]).steps.length,0);
});
test("battle roles use distinct pets, skip breeders and shinies",()=>{
  const pool=[11,11,1,4,5,18,22].map((g,i)=>({g,v:i+1}));
  assert.deepEqual(book.team(pool,3,true),[pool[1],pool[2],pool[5]]);
  assert.deepEqual(book.team(pool,3,false),[pool[1],pool[2],pool[6]]);
  assert.equal(new Set(book.team(pool,6,true)).size,5);
});
test("map labels and breed sources match the game",()=>{
  assert.equal(data.territories[0],"Grasslands");
  assert.equal(data.territories[8],"Twilight Desert");
  assert.equal(data.territories.length,data.enemies.length);
  assert.deepEqual(data.sources.find(r=>r[0]==="Pet3"),["Pet3",15,2,5]);
  assert.deepEqual(data.sources.find(r=>r[0]==="Pet2"),["Pet2",28,1,13]);
});
test("target teams include missing genes and count assigned duplicates",()=>{
  for(const arena of [true,false]) for(let n=2;n<=6;n++){
    const target=book.targets(n,arena);
    assert.equal(target.length,n);
    assert.ok(target.every(g=>data.sources.some(r=>r[1]===g)));
  }
  const refill=owned=>book.needs(6,false,owned,[]).find(x=>x.g===22);
  assert.equal(refill([]).missing,2);
  assert.equal(refill([{g:22}]).missing,1);
  assert.deepEqual(refill([{g:22},{g:22}]),{g:22,need:2,missing:0,free:0});
});
