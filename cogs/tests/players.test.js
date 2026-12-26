const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const test=require("node:test"),assert=require("node:assert/strict");
const {Solver,FastSolver,CogInventory,Cog}=vm.runInNewContext(
  ["CogInventory.js","Solver.js","FastSolver.js"].map(name=>
    fs.readFileSync(path.join(__dirname,"..",name),"utf8")).join("\n")+
    "\n({Solver,FastSolver,CogInventory,Cog})",{setTimeout,g:{best:null}});

function setup(){
  const start=new CogInventory(), solver=new Solver({buildRate:1});
  start.availableSlotKeys=[0,1,2];
  for (const [key,buildRate] of [[0,1],[1,10],[2,15],[108,1000],[109,500]]) {
    start.cogs[key]=new Cog({key,isPlayer:key===0,buildRate});
  }
  solver.base=start.score;
  return {start,solver};
}
function replay(start,board){
  const inv=start.clone();
  for(const [a,b] of Solver.swapSteps(board)){
    inv.move(a,b);
    assert.ok(Object.values(inv.cogs).some(c=>c.initialKey===0 && c.key<96));
  }
  for(const c of Object.values(board.cogs)) assert.equal(inv.get(c.key).initialKey,c.initialKey);
}
test("fast and random search retain a low-build character",async()=>{
  const {start,solver}=setup();
  const fast=await new FastSolver(solver).solve(start);
  assert.ok(fast.score.buildRate>1000);
  replay(start,fast);
  const search=await solver.solve(start,60);
  replay(start,solver.planMoves(start,search));
});
test("a swap limit cannot discard the move that protects a player",()=>{
  const {start,solver}=setup(), best=start.clone();
  best.move(0,1);
  best.move(0,108);
  best.move(2,109);
  for(const limit of [1,2]){
    const result=solver.limitSwaps(start,best,limit);
    assert.ok(Solver.swapCount(result)<=limit);
    replay(start,result);
  }
});
