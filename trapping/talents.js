// Active preset only. Normal tabs have independent pools, star pages share one.
(function(root,factory){
  if(typeof module!=="undefined")module.exports=factory(require("./data").talents,
    require("../shared/talent-budget"),require("../masterclass/src/core"),require("../library/src/core"),
    require("../characters/base"),require("../characters/impact"),require("../characters/skillxp"));
  else root.TrapTalents=factory(TRAPS.talents,talentBudget,Master,Library,CharacterBase,Impact,SkillXP);
})(globalThis,(D,budgets,Master,Library,Base,Impact,XP)=>{
  "use strict";
  const n=x=>Math.max(0,Math.floor(Number(x)||0));
  const sum=(ids,fn)=>ids.reduce((v,id)=>v+fn(id),0);
  const priorities={
    Q:[311,263,367,646,636,617,276,291,368,11,278,428,313,312,265,75,99],
    S:[313,311,263,367,646,636,617,276,291,368,11,278,428,312,265,75,99],
    X:[312,265,75,99,313,311,263,367,646,636,617,276,291,368,11,278,428],
    open:[310,631]
  };
  function prepare(a){
    a.talentCache=new Map();
    if(!a.heroes.some(h=>a.save["SM_"+h.index]&&a.save["SL_"+h.index]))return;
    const lib=Library.read(a.save,Base.books);
    const info=budgets({...D,food:{calc:Base.GM}},Master,a.save,lib.chars,a.v,a.get);
    a.talents={lib,info};
  }
  function allocate(a,h,role,mode,manual={}){
    const c=a.talents?.lib.chars.find(c=>c.i===h.index);
    if(!c)return null;
    const {info,lib}=a.talents,orig=c.points[0],points={...orig},sections=[];
    const pool=info.pools[h.index];
    const groups=c.tabs.map(tab=>D.order.slice(15*(tab-1),15*tab));
    groups[5]=D.order.slice(615,660);
    function links(t,j){
      const p=c.points[j];
      function lv(id){
        if(!n(p[id]))return 0;
        if(!j)return h.metric.base.talents[id]||n(p[id]);
        const common=c.base+lib.slug+sum([149,374,539],k=>Library.symbol(n(p[k])))+
          (c.arctis||n(p[505])%10===1?c.minor:0);
        const superLv=c.super[c.active^j].includes(id)?50+10*a.v("Spelunk",18,7)+a.v("Spelunk",45,5):0;
        return n(p[id])+Library.talentBonus(c,id,common,superLv);
      }
      if(t===0)return lv(275);
      if(t===1)return sum([119,299,494,44],lv);
      if(t===3&&c.c===4)return lv(34)+(lv(45)?30*info.portals:0);
      if(t===5)return lv(8)+lv(17)+(lv(622)?Math.floor(Base.f5("decay",130,50,lv(622))):0);
      return 0;
    }
    groups.forEach((ids,t)=>{
      const group=[...new Set(ids.filter(id=>D.labels[id]))];
      const targets=priorities[role].filter(id=>group.includes(id)&&(n(c.cap[id])||n(orig[id])));
      if(!targets.length)return;
      const spent=sum(group,id=>n(orig[id]));
      const observed=Math.max(0,...c.points.map((p,j)=>sum(group,id=>n(p[id]))-links(t,j)));
      const estimated=Math.max(observed,pool.hasFormula?pool.budget[t]:0)+links(t,0);
      const override=manual[h.index+"-"+t];
      const free=override!=null?n(override):n(estimated-spent);
      let left=free;
      const cap=id=>Math.max(n(c.cap[id]),n(orig[id]));
      // Only move the four Hunter trapping talents. Preserve all unrelated investments.
      const transfer=mode==="move"&&group.includes(310)?[310,311,312,313]:[];
      for(const id of transfer){left+=n(orig[id]);points[id]=0}
      const order=[...new Set([...targets,...transfer])].filter(id=>cap(id));
      function give(id,limit){
        const add=Math.min(left,Math.max(0,Math.min(cap(id),limit)-n(points[id])));
        points[id]=n(points[id])+add;left-=add;
      }
      // Spend the Hunter pool on the primary result before secondary yields.
      if(role!=="open"&&!group.includes(310))for(const id of targets)give(id,1);
      for(const id of order){
        const bound=id===617?Math.max(n(orig[id]),Math.ceil(h.M.quests()*.1/.4)):Infinity;
        give(id,bound);
      }
      const rows=order.map(id=>({id,before:n(orig[id]),target:n(points[id]),cap:cap(id),
        page:t===5?1+Math.floor((D.order.indexOf(id,615)-615)/15):t+1,
        slot:ids.indexOf(id)%15+1}));
      sections.push({t,spent,free,left,estimated:override==null,rows});
    });
    return {role,mode,sections,points,active:c.active,known:pool.hasFormula};
  }
  function project(a,h,role,o){
    if(!o.talents||o.talents==="off")return h;
    const key=[h.index,role,o.talents,JSON.stringify(o.free||{})].join("/");
    if(a.talentCache.has(key))return a.talentCache.get(key);
    const plan=allocate(a,h,role,o.talents,o.free);
    let result={...h,talentPlan:plan,talentKey:key};
    if(plan?.sections.some(s=>s.rows.some(x=>x.target!==x.before))){
      const save={...a.save,["SL_"+h.index]:plan.points};
      const metric=Impact.create({save,players:a.heroes,cardState:a.cardState,statBaselines:{[h.index]:h.metric.rawStats}}).forPlayer(h,"trapping");
      const M=metric.base.model;
      const shiny=h.shiny*(Math.max(1,M.tal(1,313))/Math.max(1,h.M.tal(1,313)))**(1+Math.floor(h.lv/10));
      const eagle=side=>M.tal(side,310)||Math.max(...a.heroes.map(x=>M.tal(side,310,x.index)));
      const rate=Math.max(50,eagle(1)+h.extra);
      const foodDelta=h.food*(M.tal(1,631)-h.M.tal(1,631))/10000/Math.round(1+M.prayer(3,1));
      result={...result,M,metric,eff:metric.before,xp:XP.prepare(save,h.index,"trapping",metric.base,metric).evaluate(metric.base),
        shiny,rate,expRate:Math.max(40,Math.min(99,eagle(2))),open:h.open+foodDelta};
    }
    a.talentCache.set(key,result);
    return result;
  }
  return {prepare,allocate,project};
});
