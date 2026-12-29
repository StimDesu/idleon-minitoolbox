const test=require("node:test");
const assert=require("node:assert/strict");
const {resets,evaluate}=require("./reminders");
const board=require("./board");
const day=86400000,t=Date.UTC(2026,1,6,6),oneHour=3600000;
const save={
  TimeAway:JSON.stringify({GlobalTime:t/1000,ShopRestock:3600}),
  OptLacc:{39:3,33:4,113:0,105:1},KRbest:[],
  PostOfficeInfo0:[["",0,1],["",0,0],["",0,-1]],
  TaskZZ5:[0],TaskZZ1:[{8:0}],TaskZZ0:[{8:69}]
};
test("local resets roll forward from the snapshot without inventing task progress",()=>{
  const s=resets(save,t);
  assert.equal(s.daily,t+oneHour);
  assert.equal(s.weekly,t+oneHour+3*day);
  assert.equal(resets(save,t+oneHour+day).daily,t+oneHour+day*2);
  assert.equal(resets(save,s.weekly).weekly,s.weekly+7*day);
  const stale=evaluate(save,t+oneHour).find(x=>x.id==="post");
  assert.equal(stale.done,null);
  assert.equal(stale.stale,true);
  assert.equal(stale.resetAt,s.daily+day);
  assert.equal(evaluate(save,t+oneHour).find(x=>x.id==="killroy").stale,false);
});
test("partial and wrapped saves, goal reached but reward still unclaimed",()=>{
  assert.deepEqual(evaluate({},t),[]);
  assert.equal(resets({}).daily,null);
  const rows=evaluate(JSON.stringify({data:save}),t,"ru");
  const post=rows.find(x=>x.id==="post"), task=rows.find(x=>x.id==="task1");
  assert.equal(post.current,1);
  assert.equal(post.max,2);
  assert.equal(task.current,69);
  assert.match(task.detail,/забрать награду/);
  assert.equal(task.done,false);
  assert.equal(evaluate({...save,TaskZZ1:[{8:1}]},t).find(x=>x.id==="task1").done,true);
});
test("calendar and weekly boss use separate server periods",()=>{
  const snapshot=t+60*1000;
  const dayIndex=Math.floor((snapshot-8*oneHour)/day);
  const firstDay=Math.floor((dayIndex+4)/7)*7-4;
  const rows=evaluate({...save,DailyGift:[[],{4:firstDay},{[dayIndex-firstDay]:1}],
    OptLacc:{...save.OptLacc,191:Math.floor(snapshot/(7*day)),189:5}},snapshot);
  const gift=rows.find(r=>r.id==="gift"),boss=rows.find(r=>r.id==="boss");
  assert.equal(gift.done,true);
  assert.equal(gift.resetAt,t+2*oneHour);
  assert.equal(boss.done,true);
  assert.equal(boss.resetAt,resets(save,t).serverWeekly);
  assert.notEqual(boss.resetAt,resets(save,t).weekly);
});
test("trap snapshot expires at harvest without projecting another harvest",()=>{
  const s={...save,Lv0_0:[1],PldTraps_0:[{0:2,2:90,6:100}]};
  const check=ms=>evaluate(s,t+ms).find(x=>x.id==="traps");
  assert.equal(check(0).resetAt,t+10000);
  assert.equal(check(10000).stale,true);
  assert.equal(check(10000).resetAt,null);
});
test("custom weekly reminders, manual expiry, hidden tasks, pins, edit mode",()=>{
  const p=board.read({hidden:["post"],pinned:["task1"],tasks:[{id:"local-42",title:"Test",period:"weekly"},{id:"bad",period:"monthly"}],
    marks:{"local-42":t+3000},hideDone:true});
  const view=(ms,editing=false)=>board.model(evaluate(save,t+ms),resets(save,t+ms),p,t+ms,editing);
  assert.equal(view(0).groups.daily.rows[0].id,"task1");
  assert.equal(view(0).groups.daily.rows.some(x=>x.id==="post"),false);
  assert.ok(view(0,true).groups.daily.rows.some(x=>x.id==="post"));
  assert.equal(view(0).groups.weekly.done,1);
  assert.equal(view(3000).groups.weekly.done,0);
  assert.equal(view(3000).all.find(x=>x.id==="local-42").until,resets(save,t).weekly);
  assert.equal(p.tasks.length,1);
  assert.equal(board.countdown(t+day+oneHour+2000,t,"en"),"1d 01:00:02");
});
