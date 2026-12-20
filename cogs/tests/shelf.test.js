const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const test=require("node:test"),assert=require("node:assert/strict");
const {reviewShelf,CogInventory,Cog}=vm.runInNewContext(["CogInventory.js","Shelf.js"]
  .map(name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8")).join("\n")+
  "\n({reviewShelf,CogInventory,Cog})");

function fixture(){
  const inv=new CogInventory(), codes=[], stats={};
  inv.availableSlotKeys=[0];
  function add(key,value,code="Cog3A00"){
    codes[key]=code; stats[key]={a:value};
    inv.cogs[key]=new Cog({key,buildRate:value});
  }
  add(0,1000); add(108,20); add(109,30); add(110,10);
  return {inv,add,save:()=>({CogO:JSON.stringify(codes),CogM:JSON.stringify(stats)})};
}
test("retained alternatives and stricter reserve",()=>{
  const {inv,save}=fixture();
  const rows=reviewShelf(inv,save(),[]);
  assert.equal(rows[2].kind,"weak");
  assert.equal(rows[2].alternatives.filter(a=>a.kind==="keep").length,2);
  assert.equal(reviewShelf(inv,save(),[],3)[2].kind,"keep");
});
test("uses final shelf only without changing input",()=>{
  const {inv,save}=fixture();
  const rows=reviewShelf(inv,save(),[{keyFrom:0,keyTo:110}]);
  assert.equal(rows[2].c.initialKey,0);
  assert.equal(rows[2].kind,"keep");
  assert.equal(inv.cogs[110].buildRate,10);
  assert.equal(inv.score.buildRate,1000);
});
test("protect special, directional, unknown, pinned and tiny cogs",()=>{
  const {inv,save,add}=fixture();
  ["CogCry1","CogY","CogZA00","Cog3co","CogNovel"].forEach((code,i)=>add(111+i,1,code));
  add(116,2);inv.cogs[116].fixed=true;
  inv.smallCogs[117]={key:117,fixed:true};
  const protectedRows=reviewShelf(inv,save(),[]).filter(r=>r.key>=111);
  assert.equal(protectedRows.length,7);
  assert.ok(protectedRows.every(r=>r.kind==="keep"));
});
