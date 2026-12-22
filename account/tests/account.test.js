const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const html=require("node:fs").readFileSync(require.resolve("../index.html"),"utf8");
// Exercise the published bundle including all inlined calculation modules.
const data=html.split("<script>const D=")[1].split("</script>")[0];
const code=html.split('<script id="core">')[1].split("</script>")[0];
const A=vm.runInNewContext("const D="+data+";"+code+";Advisor");
function fixture(){
 return {CharacterClass_0:40,Lv0_0:[550],SM_0:{588:155},SL_0:{588:110,593:100,539:100},SLpre_0:{588:90,593:50},
   companions:[{id:1,level:1}],Dream:{12:17},TaskZZ4:{6:2},TaskZZ2:{5:{0:0}},OptLacc:{73:38},DungUpg:{5:{1:0}}};
}
test("effective breakpoint uses points from the same tab, after Merit and Flurbo",()=>{
 const s=A.read(JSON.stringify({data:fixture()})),c=s.chars[0];
 assert.equal(s.flurbo.spend,33);
 assert.equal(s.flurbo.gain,6);
 const m=A.skills(s,c,0,0).moves[0];
 assert.equal(m.to.id,588);
 assert.equal(m.to.after,152);
 assert.equal(m.merit,10);
 assert.equal(m.dungeon,6);
 assert.equal(m.from[0].take,26);
 assert.equal(m.from[0].end,74);
 assert.equal(A.effect(m.to.talent[2],m.to.after+m.to.bonus),7);
 assert.equal(c.points[0][593],100);
 assert.equal(c.points[1][593],50);
});
test("manual points, pins, limits and no purchase mode",()=>{
 const s=A.read(fixture()),c=s.chars[0];
 const m=A.skills(s,c,0,0,0).moves[0];
 assert.equal(m.from[0].take,42);
 assert.equal(A.skills(s,c,0,0,1,new Set([593])).moves.length,0);
 assert.equal(A.skills(s,c,0,0,1,new Set(),588,26).moves[0].from.length,0);
 c.cap[588]=151;
 assert.ok(!A.skills(s,c,0,0).moves.some(x=>x.to.id===588));
});
test("no cross-tab transfers, source keeps first point and dependencies",()=>{
 const r=fixture();
 r.SL_0={588:110,593:42,539:100,494:100,484:100};
 const s=A.read(r),c=s.chars[0];
 assert.equal(A.skills(s,c,0,0,0,new Set(),588).moves.length,0);
 for(const goal of [0,1,2])for(const x of A.skills(s,c,0,goal).moves){
   assert.ok(x.to.after<=x.to.cap);
   for(const y of x.from){
     assert.equal(y.x.tab,x.to.tab);
     assert.ok(!y.x.locked&&y.end>=1);
   }
 }
});
test("Slab requires owned artifacts and counts complete tens",()=>{
 const r={Cards1:Array(938).fill("a"),Sailing:[[],[],[],{18:1,20:0}]};
 const x=A.read(r);
 assert.equal(x.slab[0].bonus,129);
 assert.equal(x.slab[1].bonus,0);
 r.Sailing[3][20]=1;
 assert.equal(A.read(r).slab[1].bonus,645);
});
test("partial save, capped shop, absent companion, unknown input",()=>{
 assert.throws(()=>A.read({}));
 const r=fixture();
 delete r.companions;
 r.DungUpg[5][1]=50;
 const s=A.read(r);
 assert.equal(s.flurbo.gain,0);
 assert.equal(s.lib.unknown,true);
 assert.equal(s.masters.length,0);
});
test("account honors only unlocked stars, no duplicate clicks",()=>{
 const r=fixture();
 r.SSprog=[["_",1]];
 const s=A.read(r);
 assert.equal(s.metrics.stars,3);
 assert.ok(!s.stars.some(x=>x.i===0));
});
