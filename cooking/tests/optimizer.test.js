const test=require("node:test");
const assert=require("node:assert/strict");
const {power,budget,optimize}=require("../src/optimizer.js");
const pet=(g,v)=>["test",String(g),v,0];
const team=(g,v)=>[pet(g,v),pet(20,4),pet(2,7),pet(26,3)];
test("stacking, upper row and strongest pet",()=>{
  const rows=[team(15,9),team(33,8)].map(row=>row.map(([,g,v])=>({g:+g,v})));
  assert.equal(power(rows,0),4*(27+4+14+3));
  assert.equal(power(rows,1),4*(80+20+14+3));
  rows[0][0].v=6;
  assert.equal(power(rows,0),4*(6+4+14+3));
  rows[1][0].g=2;
  assert.equal(power(rows,1),16+20+14+3);
});
test("loss limit, stored pets, repeatability and no mutation",()=>{
  const pets=[...Array(27),...team(3,1),...team(33,2),...team(33,3)];
  const stored=[pet(15,11),pet(33,5)];
  const initial=JSON.stringify([pets,stored]);
  for(const loss of [0,.2,.6]){
    const r=optimize(pets,stored,3,[1,7,1],4,loss);
    assert.ok(r.steps.length>0 && r.steps.length<=4);
    assert.ok(r.after.every((x,i)=>x>=r.before[i]*(1-loss)));
    assert.equal(new Set([...r.rows.flat(),...r.bank]).size,14);
    assert.deepEqual(r,optimize(pets,stored,3,[1,7,1],4,loss));
  }
  assert.equal(JSON.stringify([pets,stored]),initial);
  assert.deepEqual(optimize([],[],2,[],2,0).steps,[]);
});
test("prices use fractional stock and rise after each purchase",()=>{
  const a={stock:3.75,rate:n=>1+n,cost:n=>1.25+n};
  const b={stock:2,rate:n=>1+n*2,cost:n=>2+n};
  const p=budget([a,b],20);
  assert.deepEqual(p.map(x=>[x.n,x.spent,x.short]),[[2,3.5,3],[1,2,3]]);
  assert.equal(budget([a,b],1)[1].n,1);
  assert.equal(budget([{...a,stock:1.24}],2)[0].n,0);
});
