const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const html=require("node:fs").readFileSync(require.resolve("../index.html"),"utf8");
// Exercise the published bundle including all inlined calculation modules.
const data=html.split("<script>const D=")[1].split("</script>")[0];
const code=html.split('<script id="core">')[1].split("</script>")[0];
const A=vm.runInNewContext("const D="+data+";"+code+";Object.assign(Advisor,{Builds,CardPlan,SignPlan})");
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

test("full plans balance separate pools, both presets, caps and role priorities",()=>{
 const r=fixture();
 r.SM_0[621]=60;
 r.SM_0[632]=70;
 const s=A.read(JSON.stringify(r)),c=s.chars[0];
 for(const p of [0,1]){
  const choices=new Set();
  for(const mode of [0,1,2]){
   const plan=A.Builds.calculate(s,c,mode,p,{0:130,3:450,4:420,5:50});
   assert.equal(plan.pid,c.active^p);
   for(const x of plan.sections){
    assert.equal(x.spent+x.remaining,x.base+x.linked);
    assert.ok(x.remaining>=0);
    assert.equal(new Set(x.rows.map(r=>r.id)).size,x.rows.length);
    for(const row of x.rows){
      assert.ok(row.target>=0&&row.target<=row.cap);
      assert.equal(row.after,row.target?row.target+row.bonus:0);
    }
   }
   const rows=plan.sections.flatMap(x=>x.rows);
   choices.add(rows.map(x=>x.target).join());
   const arc=rows.find(x=>x.id===588);
   assert.equal(arc.cap,155);
   assert.equal(arc.n,p?90:110);
   if(mode===0)assert.equal(arc.after%50,0);
   assert.equal(rows.filter(x=>x.id>=615).length,2);
  }
  assert.equal(choices.size,3);
 }
});
test("minimum excludes inferred points, recalculates Symbols, star grants and manual zero",()=>{
 const r={...fixture(),CYTalentPoints:[0],CauldronInfo:[],SM_0:{588:155,632:100},SLpre_0:{588:120,593:110}};
 const s=A.read(JSON.stringify(r)),c=s.chars[0];
 const plan=(budget,min=true)=>A.Builds.calculate(s,c,0,0,budget,min).sections;
 const sec=(a,t)=>a.find(x=>x.t===t);
 assert.equal(sec(plan({}),4).base,230);
 assert.ok(sec(plan({},false),4).base>230);
 const a=plan({0:0,3:0}),b=plan({0:500,3:100});
 assert.equal(sec(a,5).linked,0);
 assert.ok(sec(b,5).linked>0);
 const bonus=x=>sec(x,4).rows.find(r=>r.id===588).bonus;
 assert.equal(bonus(b)-bonus(a),6);
 assert.equal(sec(plan({4:0}),4).spent,0);
});
test("Voidwalker portals unlock only with trial and points from Maestro",()=>{
 const s=A.read(JSON.stringify({CharacterClass_0:4,Lv0_0:[500],OptLacc:{158:37},SL_0:{45:1,34:100},SM_0:{49:155}}));
 const v=A.Builds.calculate(s,s.chars[0],0,0,{2:100,3:1}).sections.find(x=>x.t===3);
 assert.equal(v.linked,1210);
 assert.equal(v.rows.find(r=>r.id===49).target,150);
});

test("bar tracks preset slots, keeps manual controls and skips unlearned moves",()=>{
 const r={...fixture(),AttackLoadout_0:JSON.stringify([[529,"Null",481],[585]]),AttackLoadoutpre_0:[[481,529]]};
 const s=A.read(JSON.stringify(r)),c=s.chars[0];
 const bar=(preset,mode,budget={2:1500,3:1500,4:1300})=>A.Builds.calculate(s,c,mode,preset,budget).bar;
 const a=bar(0,0),b=bar(1,0);
 assert.equal(a.slots[0].id,529);
 assert.equal(a.slots[0].from,0);
 assert.equal(b.slots[0].from,1);
 assert.equal(a.slots.find(x=>x.id===585).from,6);
 assert.ok(a.slots.find(x=>x.id===585).manual);
 assert.ok(a.slots.find(x=>x.id===525).index<a.slots.find(x=>x.id===526).index);
 assert.equal(bar(0,0,{2:0,3:0,4:0}).slots.length,0);
 assert.ok(bar(0,1).slots.some(x=>x.id===480));
 assert.ok(!bar(0,1).slots.some(x=>[585,490].includes(x.id)));
});
test("profession bar keeps sampling separate from attack moves and storage",()=>{
 const r={...fixture(),SM_0:{635:1,634:1},SL_0:{460:1,635:1,634:1}};
 const s=A.read(JSON.stringify(r));
 const {bar}=A.Builds.calculate(s,s.chars[0],2,0,{1:1500,4:0,5:100});
 assert.equal(bar.known,false);
 assert.deepEqual(Array.from(bar.slots,x=>x.id),[460,635]);
});

test("cards respect strict thresholds, star overrides, sets and missing saves",()=>{
 const C=A.CardPlan;
 const r={...fixture(),Cards0:JSON.stringify({mushG:5,mushR:1,mimicA:1,demonP:1,Boss3B:2}),OptLacc:{155:"0,mimicA",603:"0,demonP"}};
 const s=A.read(JSON.stringify(r)),find=id=>[...s.cards.pool,...s.cards.auto].find(x=>x.id===id);
 assert.equal(find("mushG").lv,1);
 assert.equal(find("Boss3B").lv,2);
 assert.equal(find("mimicA").lv,6);
 assert.equal(find("demonP").lv,7);
 assert.equal(s.cards.sets[0].lv,0);
 assert.equal(C.pick(s,s.chars[0],0).sets.length,0);
 assert.equal(A.read(JSON.stringify(fixture())).cards,null);
});
test("Rift mastery and passive cards do not occupy equipment slots",()=>{
 const r={...fixture(),Lv0_0:[550,300],Rift:[15],Cards0:{Iron:15,wolfA:12,Boss4B:10,Boss3B:3}};
 const s=A.read(JSON.stringify(r)),p=A.CardPlan.pick(s,s.chars[0],2,0,1);
 assert.ok(p.passive.some(x=>x.id==="Iron"));
 assert.ok(!p.cards.some(x=>["Iron","Boss3B"].includes(x.id)));
 assert.equal(p.cards.length,2);
});
test("doubled eighth slot, saved deck positions and active set",()=>{
 const r={...fixture(),Cards0:{mimicA:1,demonP:50000,poopSmall:5},Lab:{1:[21]},CardEquip_0:["mimicA"],GemItemsPurchased:{63:4},CSetEq_0:{"{%_урона,_дропа_и_опыта":12}};
 const s=A.read(JSON.stringify(r)),a=A.CardPlan.pick(s,s.chars[0],0,5),b=A.CardPlan.pick(s,s.chars[0],1);
 assert.equal(a.current,12);
 assert.equal(a.cards.find(x=>x.id==="mimicA").slot,0);
 const d=a.cards.find(x=>x.id==="demonP");
 assert.equal(d.slot,7);
 assert.equal(d.bonus,d.value*2);
 assert.ok(!b.cards.some(x=>x.stat===14));
});

test("sign maps use sign IDs, Rift and shiny thresholds, not map or unlock order",()=>{
 const r={...fixture(),StarSg:JSON.stringify({Grim_Reaper:1,Pie_Seas:1,Shoe_Fly:1,Chronus_Cosmos:1,Hydron_Cosmos:1,The_Buff_Guy:"1"}),
  PVtStarSign_0:"0,26,_,",Rift:[10],Breeding:{22:{}}};
 const s=A.read(JSON.stringify(r));
 assert.equal(s.signs.slots,3);
 assert.equal(s.signs.limit,5);
 assert.equal(s.signs.passive.length,1);
 assert.equal(A.SignPlan.pick(s,s.chars[0],2,0,4).selected[0].id,6);
 const shinyIndex=require("../src/data.json").shiny[0].indexOf(3);
 r.Breeding[22][shinyIndex]=1;
 const b=A.read(JSON.stringify(r));
 assert.equal(b.signs.limit,7);
 assert.deepEqual(Array.from(b.signs.passive,x=>x.id),[0,6]);
 const p=A.SignPlan.pick(b,b.chars[0],2,0,6);
 assert.deepEqual(Array.from(p.selected,x=>x.id),[7]);
 assert.deepEqual(Array.from(p.remove,x=>x.id),[0,26]);
});
test("sign plans enforce slots, conditional levels, risk opt-in and missing data",()=>{
 const r={...fixture(),StarSg:{The_Forsaken:1,Silly_Snoozer:1,"S._Snoozer_Major":1,Seraph_Cosmos:1},Lv0_0:[99]};
 const a=A.read(JSON.stringify(r));
 assert.equal(a.signs.slots,1);
 assert.equal(A.SignPlan.pick(a,a.chars[0],1).selected[0].id,19);
 assert.equal(A.SignPlan.pick(a,a.chars[0],1,0,0,true).selected[0].id,28);
 r.Lv0_0=[100];r.StarSg.Chronus_Cosmos=1;
 const b=A.read(JSON.stringify(r));
 assert.deepEqual(Array.from(A.SignPlan.pick(b,b.chars[0],1).selected,x=>x.id),[56,19]);
 assert.equal(A.read(JSON.stringify(fixture())).signs,null);
});
