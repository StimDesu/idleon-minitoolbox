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

test("ship base is independent of captain and account multipliers",()=>{
  const save=sample();
  save.UpgVault={62:25,63:10,67:10};
  save.Divinity={32:5};
  save.Sailing[3][5]=2;
  save.Lv0_0={13:10};
  const s=read(save),b=s.boats[0];
  const [a,c]=s.caps.map(cap=>S.stats(s,b,cap,options));
  assert.equal(a.baseSpeed,c.baseSpeed);
  assert.equal(a.baseLoot,c.baseLoot);
  assert.equal(a.speedFactor,1.2*1.2);
  assert.equal(a.lootFactor,1.6);
  assert.equal(a.findBase,10);
  assert.ok(Math.abs(a.speed/c.speed-1.2)<1e-10);
  assert.ok(Math.abs(c.loot/a.loot-1.15)<1e-10);
});
test("threshold applies to the whole plan and can be changed without a rerun",()=>{
  const save=sample();
  save.Boats[0][1]=1;
  const s=read(save),p=S.plan(s,options);
  assert.ok(p.gain>0&&Number.isFinite(p.gain));
  const blocked=S.withThreshold(p,p.gain+1);
  assert.equal(S.summary(blocked.proposed,options).edits,0);
  assert.equal(blocked.loss,0);
  assert.equal(S.withThreshold(blocked,p.gain).blocked,false);
  assert.deepEqual(S.withThreshold(blocked,0).proposed,p.proposed);
});
test("a reassigned boat forfeits its head start while unchanged routes keep progress",()=>{
  const s=read(sample()),o={...options,hours:1.5};
  const [a,b]=s.boats;
  const current=S.route(s,a,s.caps[0],s.islands[0],o);
  const moved=S.route(s,a,s.caps[1],s.islands[0],o);
  assert.equal(current.trips,1);
  assert.equal(moved.trips,0);
  assert.equal(S.applyPlan(s,[current]).boats[0].done,12.5);
  assert.equal(S.applyPlan(s,[moved]).boats[0].done,0);
  assert.equal(S.applyPlan(s,[moved]).boats[1],b);
  assert.equal(a.done,12.5);
});
test("replaying a plan in a fresh save converges without a minimum gain",()=>{
  for(const deep of [false,true]){
    const save=sample();
    save.Boats[0][1]=1;
    const s=read(save);
    const p=S.plan(s,options,new Set(),deep);
    assert.ok(p.work.passes>=2);
    for(const t of p.proposed)if(t.edits){
      const r=save.Boats[t.b.id];
      r[0]=t.c.id;r[1]=t.r.i;r[2]=Number(t.cloud);r[4]=0;
    }
    const replay=S.plan(read(JSON.parse(JSON.stringify(save))),options,new Set(),deep);
    assert.equal(S.summary(replay.proposed,options).edits,0);
    assert.equal(replay.blocked,false);
  }
});

test("boat currencies, price rounding and event discount",()=>{
  assert.deepEqual(Array.from({length:6},(_,i)=>S.upgradeCost(i,"loot",1).type),[0,0,0,0,1,3]);
  assert.deepEqual(Array.from({length:7},(_,i)=>S.upgradeCost(i,"speed",1).type),[0,1,1,3,5,2,4]);
  assert.equal(S.upgradeCost(19,"loot",1).type,30);
  assert.equal(S.upgradeCost(0,"loot",10).cost,205);
  assert.equal(S.upgradeCost(1,"speed",10).cost,97);
  assert.equal(S.upgradeCost(5,"speed",10).cost,36);
  assert.ok(Math.abs(S.upgradeCost(0,"loot",200).cost-934096269624.8091)<.01);
  const s=read({...sample(),OptLacc:{311:"\u8096"}});
  assert.equal(s.discount,true);
  assert.equal(S.upgradeCost(0,"loot",10,s.discount).cost,144);
});
test("shared gold buys only one level with a 50% budget, without mutating the profile",()=>{
  const s=read(sample());
  s.boats.forEach(b=>b.loot=10);
  s.stock=[410];
  const snapshot=JSON.stringify(s);
  const p=S.upgrades(s,{...options,upgradeGoal:"loot",spend:50});
  assert.equal(p.steps.length,1);
  assert.equal(p.steps[0].id,1);
  assert.equal(p.left[0],0);
  assert.equal(p.missing[0].short,205);
  assert.equal(JSON.stringify(s),snapshot);
});
test("route floor suppresses speed, standalone speed includes idle boats",()=>{
  const s=read(sample());
  s.boats[1].dest=-1;
  s.stock=[5000,100];
  const p=S.upgrades(s,options);
  assert.equal(p.count,1);
  assert.ok(p.steps.length && p.steps.every(t=>t.key==="loot"));
  assert.ok(S.upgrades(s,{...options,upgradeGoal:"speed"}).steps.some(t=>t.id===1));
});
test("a speed level can triple loot at 400 with research",()=>{
  const s=read({...sample(),Research:[{105:1}]});
  s.boats=[{...s.boats[1],loot:200,speed:199}];
  s.stock=[0,S.upgradeCost(1,"speed",199).cost];
  const p=S.upgrades(s,{...options,upgradeGoal:"loot"});
  assert.ok(p.steps[0].boost);
  assert.ok(Math.abs(p.after/p.before-3)<1e-10);
  s.research400=false;
  assert.equal(S.upgrades(s,{...options,upgradeGoal:"loot"}).steps.length,0);
});

test("eight loot levels consume the sum of all intermediate prices",()=>{
  const s=read(sample());
  s.boats=[{...s.boats[0],loot:40}];
  const prices=[44197,51294,59462,68852,79638,92015,106205,122459];
  assert.deepEqual(prices.map((_,i)=>S.upgradeCost(0,"loot",40+i,false).cost),prices);
  for(const gold of [624122,624121]){
    s.stock=[gold];
    const p=S.upgrades(s,{...options,upgradeGoal:"loot"});
    assert.equal(p.steps.length,1);
    assert.equal(p.steps[0].to,gold===624122?48:47);
    assert.equal(p.steps[0].total,gold===624122?624122:501663);
    assert.equal(p.left[0],gold-p.steps[0].total);
  }
});

test("boat buttons round up and show the next price after buying",()=>{
  assert.deepEqual([2,999,1000,2630,79638,369887,423036,817682,1204223.53,1e18].map(S.gamePrice),
    ["2","999","1K","2.63K","79.7K","370K","424K","818K","1.21M","1QQ"]);
});
test("speed check distinguishes capped trips from missing treasure",()=>{
  const s=read(sample());
  const a=S.speedCheck(s,s.boats[0],options);
  assert.equal(a.now,120);
  assert.equal(a.after,120);
  const b=S.speedCheck(s,s.boats[1],options);
  assert.ok(b.now>b.after && b.short===b.cost);
  s.stock[b.type]=b.cost;
  assert.equal(S.speedCheck(s,s.boats[1],options).short,0);
  assert.equal(S.speedCheck(s,s.boats[1],{...options,spend:50}).short,b.cost/2);
});

test("live saves recalculate upgrades with the selected tab, budget, locks and automatic time",()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const elements={},document={
    documentElement:{},querySelector:id=>elements[id]??={},querySelectorAll:()=>[],addEventListener(){}
  };
  const ctx=vm.createContext({Sailing:S,D,document,window:{},navigator:{language:"en"},location:{hash:""}});
  const run=code=>vm.runInContext(code,ctx);
  run(fs.readFileSync(require.resolve("../src/app.js"),"utf8"));
  const save=sample();
  const refresh=()=>ctx.window.refreshToolbox(JSON.stringify(save));
  refresh();
  run('tab=1;o.spend=37;o.upgradeGoal="loot";pins.add(0);render();$("#main").onchange({target:{id:"min",type:"number",value:75,min:15,max:120}})');
  assert.match(elements["#main"].innerHTML,/No affordable upgrades/);
  save.Sailing[1]=[100000];
  save.GemItemsPurchased={129:5,8:2};
  refresh();
  assert.equal(run("tab"),1);
  assert.equal(run("o.spend"),37);
  assert.equal(run("o.min"),112);
  assert.equal(run("o.capacity"),10);
  assert.equal(run("o.upgradeGoal"),"loot");
  assert.ok(run("pins.has(0)"));
  assert.match(elements["#main"].innerHTML,/Purchase order/);
});

test("reopening keeps manual settings and uses the new save for automatic capacity",()=>{
  const vm=require("node:vm"),fs=require("node:fs");
  const storage=new Map(), save=sample();
  function open(){
    const listeners={},elements={};
    const ctx=vm.createContext({
      Sailing:S,D,navigator:{language:"en"},location:{hash:""},
      localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
      document:{documentElement:{},querySelector:id=>elements[id]??={},querySelectorAll:()=>[],addEventListener(){}},
      addEventListener:(type,fn)=>listeners[type]=fn
    });
    const run=code=>vm.runInContext(code,ctx);
    run("window=globalThis");
    for(const file of ["../../shared/preferences.js","../src/app.js"])run(fs.readFileSync(require.resolve(file),"utf8"));
    ctx.refreshToolbox(JSON.stringify(save));
    return {run,listeners};
  }
  const first=open();
  first.run('tab=1;pins.add(0);o.min=75');
  first.listeners.click({type:"click",isTrusted:false});
  assert.ok(!storage.has("tb-settings-v1:sailing"));
  first.listeners.input({type:"input",isTrusted:true,target:{type:"number",id:"spend",value:"37",validity:{valid:true}}});
  save.GemItemsPurchased={129:5};
  const second=open();
  assert.ok(second.run("tab===1&&o.spend===37&&o.min===s.min&&pins.has(0)&&o.capacity===10"));
  assert.equal(JSON.parse(storage.get("tb-settings-v1:sailing")).options.min,undefined);
  storage.set("tb-settings-v1:sailing","broken");
  assert.ok(open().run("tab===0&&o.spend===100"));
});
