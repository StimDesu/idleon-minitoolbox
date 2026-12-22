const test=require("node:test");
const assert=require("node:assert/strict");
const M=require("../src/core"),D=require("../src/data.json");
const read=x=>M.read(x,D).trees;
const save=()=>({Arcane:[],Grimoire:[],Compass:[[],[],[],[]],OptLacc:{330:1e6,357:2e6,388:3e6}});
test("missing and partial save, JSON strings and keyed maps",()=>{
  assert.throws(()=>M.read("{}",D));
  const [a]=read({data:{Arcane:'{"0":1}',OptLacc:'{"388":10}'}});
  assert.equal(a.total,1);
  assert.equal(a.cash[0],10);
  assert.equal(a.owners.length,0);
  assert.equal(M.open(a,1),true);
  assert.equal(M.open(a,2),false);
  assert.equal(M.plan(a,D,{}).queue.length,0);
});
test("daily discount ends inside a plan and bundle reduction remains",()=>{
  const [a]=read({...save(),Spelunk:{18:{23:1}},BundlesReceived:{bon_p:1},OptLacc:{388:5000,480:7}});
  assert.equal(a.cheap,1);
  assert.ok(Math.abs(M.cost(a,0)-1.2)<1e-8);
  const p=M.plan(a,D,{},0,2);
  assert.equal(p.queue[0].cheap,true);
  assert.equal(p.queue[1].cheap,false);
  assert.equal(p.s.cheap,0);
  assert.equal(p.s.total,2);
  assert.equal(a.total,0);
});
test("compass starts at pathfinder and follows game ordering and titan gates",()=>{
  const t=read(save())[1];
  assert.deepEqual(t.rows.map((r,i)=>i).filter(i=>M.open(t,i)),[0]);
  assert.equal(M.cost(t,0),6.2);
  t.levels[0]=1;t.levels[1]=1;
  assert.ok(M.open(t,3));assert.ok(!M.open(t,2));assert.ok(!M.open(t,60));
  t.titans[0]=1;assert.ok(M.open(t,60));
  t.levels[1]=2;assert.ok(M.open(t,2));
  assert.ok(Math.abs(M.cost(t,2)-3.1*t.rows[2].base*(3.69-24/27))<1e-6);
  assert.ok(!M.open(t,171));t.levels[3]=1;assert.ok(M.open(t,171));
});
test("Arcane breakpoints use effective levels and respect Nostalgia and charge caps",()=>{
  const [t]=read({...save(),Arcane:{7:20,13:100,26:150}});
  const a=M.stats(t,D,{588:199,483:199,529:148,599:150});
  assert.deepEqual([a.wave,a.extra,a.chance,a.seconds,a.radius,a.charge],[6,1.5,40,2,594,97]);
  const b=M.stats(t,D,{588:200,483:200});
  assert.equal(b.wave,7);assert.equal(b.seconds,3);
  assert.equal(M.mapBonus(0),0);assert.equal(M.mapBonus(100),.1);
});
test("gear, preset and horde sensitivity",()=>{
  const [,w,g]=read({...save(),CharacterClass_0:29,EquipOrder_0:[{1:"EquipmentBowsTempest0"}],
    EMm0_0:{1:{Weapon_Power:5,UQ1val:2}},SL_0:{425:50},SLpre_0:{425:10},Grimoire:{0:200}});
  assert.equal(M.gearStats(w.owners[0].gear).wp,25);
  assert.equal(M.gearStats(w.owners[0].gear).loot,22);
  assert.equal(w.owners[0].builds[1].lv[425],10);
  assert.equal(M.stats(g,D,{198:100}).stack,1);
  assert.ok(M.stats(g,D,{200:50}).damage>M.stats(g,D,{}).damage);
});
test("replay queued purchases without overspending, violating caps or skipping unlocks",()=>{
  for(const t of read(save()).filter(t=>t.known)){
    const p=M.plan(t,D,{},0,100,25);
    assert.ok(p.queue.length);
    const start=t.cash.slice();
    for(const x of p.queue){
      assert.equal(t.levels[x.i],x.from);
      for(let j=x.from;j<x.to;j++){
        assert.ok(M.open(t,x.i)&&j<x.r.cap);
        t.cash[x.r.currency]-=M.cost(t,x.i);
        t.levels[x.i]++;t.total++;
      }
      assert.equal(t.cash[x.r.currency],x.left);
    }
    assert.deepEqual(t.cash,p.s.cash);
    assert.ok(t.cash.every((n,i)=>n>=start[i]*.25));
  }
});

test("Royal Armory gates and prices use positions while levels use upgrade IDs",()=>{
  const t=read({RoyalG:JSON.stringify({1:[2],2:{30:1}}),CharacterClass_0:16})[3];
  const p=M.royalPlan(t);
  assert.equal(p.row.r.id,46);
  assert.equal(p.row.r.currency,0);
  assert.equal(p.row.price,2);
  assert.equal(p.next.req,4);
  assert.equal(t.owners.length,1);
});
test("Royal outposts, currency shortfall and class-specific budget",()=>{
  const t=read({RoyalG:{1:[0,1],2:{30:1,31:1,46:24}},RoyalMaps:{1:[0,1,0,0,0,0,0,0,7,-1]},
    TaskZZ2:{5:[1]},companions:[{id:20,level:1}],Research:{7:{9:7}}})[3];
  const p=M.royalPlan(t);
  assert.equal(t.points,1+24+5+30+15);
  assert.deepEqual(t.maps[0].nodes,[7]);
  const x=p.options.find(x=>x.r.id===70);
  assert.equal(x.money,1);
  assert.ok(Math.abs(x.price-25*1.24**6*33)<1e-6);
  assert.equal(p.next.req,40);
  assert.equal(p.row,undefined);
  for(const mode of [0,1,2])assert.deepEqual(new Set(M.royalOrder(mode)),new Set(D.royal.talents));
});

test("Royal Guardian caps All Talent LVs by Talent Reattainment, except shared Built Different",()=>{
  for(const cap of [0,2,100]){
    const t=read({RoyalG:{2:{55:cap}},CharacterClass_0:16,SL_0:{149:100,231:1,226:37,203:1}})[3];
    const b=t.owners[0].builds[0];
    assert.ok(b.bonus>2);
    assert.equal(b.lv[231],1+Math.min(b.bonus,cap));
    assert.equal(b.lv[226],37+Math.min(b.bonus,cap));
    assert.equal(b.lv[203],1+b.bonus);
    assert.equal(b.lv[230],0);
  }
});
