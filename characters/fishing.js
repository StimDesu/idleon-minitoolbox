// N.js FishPools, FishingToolkit, SkillStats, HourlyKillRate and Fishpaste972.
(function(root,factory){
  if(typeof module!=="undefined" && module.exports)
    module.exports=factory(require("./fishing-data"),require("./gear"),require("./gear-data"),require("./cards"),require("./impact"));
  else root.Fishing=factory(FISHING_DATA,GearOptimizer,GEAR_DATA,CardsOptimizer,Impact);
})(globalThis,(data,G,db,C,Impact)=>{
  "use strict";
  const {pools,kits,rods}=data, {arr,read}=G;
  const n=x=>Number.isFinite(+x)?+x:0;
  const at=(obj,...path)=>path.reduce((v,k)=>read(v?.[k]),obj);
  const spots=[
    [["Salty Shores",0,25,5,0],["Salty Shores",30,5,0,0],["Faraway Piers",0,0,0,40],
      ["Faraway Piers",0,0,15,30],["Faraway Piers",0,0,35,0]],
    [["Deepwater Docks",0,0,0,70],["Deepwater Docks",0,0,0,54],["Deepwater Docks",0,0,45,0]],
    [["Seasalt Island",0,0,0,0]],[["Equinox Valley",0,0,0,0]],[["The Hole · Trench",0,0,0,0]]
  ];
  function odds(e,req,spot,kit,g){
    const green=spot[1]+kit[1];
    const y=Math.max(0,spot[2]+kit[2]+n(g._YELLOW_DEPTH)-green/3);
    const r=Math.max(0,spot[3]+kit[3]+n(g._RED_DEPTH)-green/3);
    const p=Math.max(0,spot[4]+kit[4]+n(g._PURPLE_DEPTH)-green/3);
    const f=x=>Math.floor(100*x)/100;
    const purple=e>=req[2]?f(3*e/(e+800)*(4*p/(p+100)+1)):0;
    const red=e>=req[1]?f(2*e/(e+200)*6*(2*r/(r+100)+1)-purple/5):0;
    const yellow=e>=req[0]?f(1.5*e/(e+10)*20*(2*y/(y+100)+1)-(red/3+purple/5)):0;
    return [f(100-(yellow+(red+purple))),yellow,red,purple];
  }
  function tackle(a,b){
    const row=kits[0][a].map((x,i)=>i?x+kits[1][b][i]:0);
    return Object.assign(row,{a,b});
  }
  function speed(e,lv,rod,bonus){
    const base=5.7-Math.min(e/(e+300)*1.7,.8)-Math.min(e/(e+1000)*2,1.7);
    const level=.9*Math.sqrt(lv)/(Math.sqrt(lv)+250)+.6*lv/(lv+40);
    return .4+Math.max(.57,base-level+(rod<3?(4-rod)**2.2:-.2*rod**1.3))*15/(1+bonus/100);
  }
  function modifiers(M,save,i,level){
    const v=(key,...args)=>n(M[key]?.(...args)),tal=id=>v("tal",1,id);
    const bubble=v("bubble","FishingACTIVE"),prow=v("box","FishProw")/100;
    const collection=new Set(arr(save.Cards1));
    let food=0;
    for(let k=0;k<Math.min(16,n(save["FoodSlO_"+i])||6);k++){
      if(at(save,"EquipQTY_"+i,2,k)>0)food+=n(data.food[at(save,"EquipOrder_"+i,2,k)]);
    }
    const foodEffect=v("box","PowerFoodEffect")+v("statue",3)+v("stamp","BFood")+v("sign","FoodEffect")+tal(631);
    const afk=52+(at(save,"TaskZZ2",1,2)>i?2:0)+v("fam",50)+v("guild",7)+v("sigil",16)+v("chipVal","safk")
      +v("prayer",4,0)-v("prayer",12,1)+v("arcade",6)+v("set","VOID_SET")+v("comp",6)+v("comp",25)
      +v("shrine",8)+tal(650)*data.collection.filter(id=>collection.has(id)).length+v("win",11)+v("gfood","AllAFK")+1.5*v("cardLv","w6d3")
      +v("roo",5)+v("vault",23)+(at(save,"BundlesReceived","bun_u")?30:0)
      +tal(89)+tal(118)+tal(621)+v("box","FishAFK")+v("sign","SkillAFK")+v("bribe",24)+v("bubble","MinFshAFK");
    return {afk,level,food,foodEffect,tool:1+v("bubble","ToolW")/100,
      speed:tal(637)+Math.round(n(M.world?.lab.gems[12])/20),
      multi:v("stamp","DoubleFish")+15*level/(level+40)+bubble+v("sign","MultiFish"),
      cap:(bubble<20?100:300)+100*n(at(save,"Holes",6,2)),
      exponent:.25+prow*.1/(prow+10)+Math.max(0,Math.min(.1,(v("bubble","ProwessMulti")-1)/10
        +.001*v("sign","SkillProw")+.0005*v("meal","Sprow")))};
  }
  function rodPiece(id,mod={},source){
    const def=rods[id],values={};
    if(!def)return {id,values,power:0,speed:0};
    for(const [key,value] of Object.entries(def.stats))values[key]=value+n(mod?.[key]);
    def.unique.forEach(([key,value],i)=>{
      const prefix="UQ"+(i+1),name=mod?.[prefix+"txt"];
      if(name && name!=="0")key=name;
      if(key!=="0")values[key]=n(values[key])+value+n(mod?.[prefix+"val"]);
    });
    return {id,values,source,power:def.power+n(mod?.Weapon_Power),speed:def.speed};
  }
  // Slot 8 in the search is the rod. Slots 9–16 map to the second equipment page.
  const extras=["aHelmetMTX","aKeychain","aTrophy","aKeychain","aCape","aChatRingMTX","aNametag","aGown"];
  function options(save,players,i,level,borrow){
    const worn=at(save,"EquipOrder_"+i,0),mods=at(save,"EMm0_"+i);
    const current=G.kinds.map((_,j)=>G.piece(worn?.[j],mods?.[j]));
    current.push(rodPiece(at(save,"EquipOrder_"+i,1,2),at(save,"EMm1_"+i,2)));
    const bag=G.inventory(save,players),tools=[];
    const extraBag=[];
    extras.forEach((kind,k)=>{
      const id=worn?.[8+k]||"Blank";
      current.push(G.piece(id,mods?.[8+k],null,data.extras[id]));
    });
    function tool(id,mod,source){
      if(Object.hasOwn(data.extras,id)&&data.extras[id].lv<=n(at(save,"Lv0_"+i,0)))
        extraBag.push(G.piece(id,mod,source,data.extras[id]));
      if(Object.hasOwn(rods,id)&&rods[id].level<=level)tools.push(rodPiece(id,mod,source));
    }
    function scan(key,qty,mods,owner){
      arr(save[key]).forEach((id,j)=>{
        if(at(save,qty,j)>0)tool(id,at(save,mods,j),{owner,index:j});
      });
    }
    scan("ChestOrder","ChestQuantity","CMm",-1);
    for(const {index:k} of players){
      scan("InventoryOrder_"+k,"ItemQTY_"+k,"IMm_"+k,k);
      if(!borrow || k===i)continue;
      tool(at(save,"EquipOrder_"+k,1,2),at(save,"EMm1_"+k,2),{owner:k,worn:true});
      extras.forEach((_,j)=>tool(at(save,"EquipOrder_"+k,0,8+j),at(save,"EMm0_"+k,8+j),{owner:k,index:8+j,worn:true}));
      G.kinds.forEach((_,j)=>{
        const id=at(save,"EquipOrder_"+k,0,j);
        if(!Object.hasOwn(db.gear,id))return;
        const item=G.piece(id,at(save,"EMm0_"+k,j),{owner:k,index:j,worn:true});
        if(item.premium||item.special)return;
        if(!bag.spares.has(id))bag.spares.set(id,[]);
        bag.spares.get(id).push(item);
      });
    }
    const hero=players.find(p=>p.index===i),family=G.career(hero.classId)[0];
    const slots=G.kinds.map((kind,j)=>{
      const list=[current[j]];
      if(current[j].special||current[j].premium)return list;
      for(const [id,pieces] of bag.spares){
        const def=db.gear[id];
        if(def.kind===kind && def.lv<=hero.level && (def.cls==="ALL"||def.cls===family))list.push(...pieces);
      }
      if([3,5,7].includes(j)&&Object.keys(current[j].values).some(k=>k.endsWith("_DEPTH")))list.push(G.piece("Blank"));
      return list;
    });
    slots.push([current[8],...tools].filter(r=>rods[r.id]));
    extras.forEach((kind,k)=>{
      const gate=({0:50,2:250,4:100,6:250})[k];
      const locked=gate && +at(save,"KLA_"+i,gate,0)<=0;
      const list=[current[9+k]];
      if(!locked)list.push(...extraBag.filter(item=>data.extras[item.id].kind===kind));
      slots.push(list);
    });
    return {slots,current};
  }
  function optimize(context,{index,fish=1,mode="afk",borrow=false,change=true,observed=0,afkRate=0,speedBonus=0}){
    const save=read(context.save.data)||context.save,player=context.players.find(p=>p.index===index);
    const metric=context.engine.forPlayer(player,"fishing");
    if(!metric)return {error:"data"};
    const group=fish<12?Math.floor(fish/4):fish-9,col=fish<12?fish%4:0;
    const req=pools[group].req.slice(),lvl=n(at(save,"Lv0_"+index,4));
    if(group===4)req[2]=500000*1.8**(1+n(at(save,"Holes",11,7)))+200;
    const {slots,current}=options(save,context.players,index,lvl,borrow);
    if(!slots[8].length||(!change&&!rods[current[8].id]))return {error:"rod"};
    const saved=[0,1].map(k=>n(at(save,"PVFishingToolkit_"+index,k)));
    const owned=saved.map((v,k)=>[...new Set([v,0,...arr(at(save,"FamValFishingToolkitOwned",k)).map(Number)])]
      .filter(id=>Number.isInteger(id)&&kits[k][id]));
    const combinations=owned[0].flatMap(a=>owned[1].map(b=>tackle(a,b)));
    const base=metric.base,mod=modifiers(base.model,save,index,lvl);
    const power=metric.explain(base).power-combinations[0][7]-current[8].power*mod.tool;
    const factor=observed>0?observed/metric.before:1;
    const afkValue=s=>(mod.afk+n(s.cards[39])+n(s.cards[46])+n(s.sets[5])+n(s.gear["%_SKILL_AFK_GAIN"])
      +n(s.gear["%_ALL_AFK_GAIN"])+n(s.gear["%_FISH_AFK_GAIN"]))/100;
    const afkDelta=afkRate>0?afkRate/100/(1+n(base.gear["%_AFK_GAINS_MULTI"])/100)-afkValue(base):0;
    function evaluate(state,rod,kit){
      const g=state.gear,wp=Math.max(0,power+rod.power*mod.tool+kit[7]);
      const eff=metric.evaluate({...state,fishingPower:wp})*factor;
      const afk=Math.max(.01,(afkValue(state)+afkDelta)*(1+n(g["%_AFK_GAINS_MULTI"])/100));
      const food=mod.food*(1+(mod.foodEffect+n(g["%_FOOD_EFFECT"])+n(state.cards[48])+n(state.sets[1]))/100);
      const seconds=speed(eff,lvl,rod.speed,kit[6]+mod.speed+food+n(state.cards[45])+n(g["%_ALL_SKILL_SPEED"])+speedBonus);
      const multi=Math.min(mod.cap,mod.multi+100*Math.sqrt(wp)/(4*Math.sqrt(wp)+50));
      const stack=Math.max(1,Math.floor((eff/req[2])**mod.exponent));
      // Active catches roll randomInt(1,100) < MultiFish for each successive bonus fish.
      let catches=1,survival=1;
      for(let j=0;j<7;j++){
        survival*=Math.max(0,Math.min(100,Math.ceil(multi-100*j)-1))/100;
        catches+=survival;
      }
      const total=3600/seconds*stack*(mode==="afk"?afk*(1+multi/100):catches);
      const chances=spots[group].map(spot=>group>=3?[100]:odds(eff,req,spot,kit,g));
      const pct=Math.max(...chances.map(r=>r[col])),rate=total*pct/100;
      // Preserve a gradient towards a locked depth, even when every candidate yields zero.
      const score=!pct?eff/(req[col-1]||1)-1:mode==="quest"?pct:rate;
      return {rate,total,score,pct,eff,stack,afk,multi,seconds,chances,kit,rod};
    }
    const rows=items=>items.map((item,slot)=>({slot:slot===8?16:slot>8?slot-1:slot,item,current:current[slot]}));
    let cards=base.cards,sets=base.sets,deck=null;
    const project=items=>metric.project(metric.loadout(rows(items)),cards,sets);
    function bestKit(items){
      const state=project(items);
      let best;
      for(const kit of combinations){
        const q=evaluate(state,items[8],kit);
        if(!best||q.score>best.score)best=q;
      }
      return best;
    }
    const before=rods[current[8].id]?evaluate(base,current[8],combinations[0]):null;
    let items=current.slice();
    items[8]=slots[8][0];
    let best=bestKit(items);
    const char=context.cardState?.chars.find(p=>p.index===index);
    if(change)for(let pass=0;pass<3;pass++){
      const previous=best.score;
      for(const slot of [8,0,1,2,3,4,5,6,7,9,10,11,12,13,14,15,16]){
        for(const item of slots[slot]){
          if(items.includes(item))continue;
          const trial=items.slice();trial[slot]=item;
          const q=bestKit(trial);
          if(q.score>best.score){best=q;items=trial}
        }
      }
      if(char?.deck.known){
        const objective={...metric,relevant:[5,7,9,30,39,45,46,48,82,84],
          evaluate:s=>evaluate(s,items[8],best.kit).score};
        const proposal=C.optimizeDeck(context.cardState,char,objective,rows(items));
        const ids=proposal.picks.map(x=>x?.id||"");
        const old=[cards,sets];
        cards=metric.fromDeck(ids);
        sets=proposal.set?{[proposal.set.id]:proposal.set.value}:{};
        const q=bestKit(items);
        if(q.score>best.score){best=q;deck=proposal}
        else [cards,sets]=old;
      }
      if(best.score===previous)break;
    }
    return {best,before,items,current,deck,group,col,req,owned,lvl};
  }

  const states=new WeakMap();
  function render(el,ctx){
    const ru=ctx.lang==="ru",t=(a,b)=>ru?a:b;
    const fmt=(v,d=2)=>v.toLocaleString(ru?"ru":"en",{maximumFractionDigits:d});
    const esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
    const hero=ctx.players.find(p=>ctx.activities[p.index]==="fishing")||ctx.players[0];
    const st=states.get(el)||{index:hero.index,fish:1,mode:"afk",borrow:false,change:true};
    if(!ctx.players.some(p=>p.index===st.index))st.index=hero.index;
    states.set(el,st);
    const select=(key,label,list)=>`<label>${label}<select name="${key}">${list.map(([id,text])=>`<option value="${id}" ${st[key]===id?"selected":""}>${esc(text)}</option>`).join("")}</select></label>`;
    const field=(key,label)=>`<label>${label}<input name="${key}" placeholder="${t("Авто","Auto")}" value="${st[key]||""}"></label>`;
    const check=(key,label)=>`<label class="row"><input type="checkbox" name="${key}" ${st[key]?"checked":""}>${label}</label>`;
    const save=read(ctx.save.data)||ctx.save;
    const fishList=pools.flatMap(p=>p.names).map((name,i)=>[i,name]);
    el.innerHTML=`<div class="box fish-form"><div class="fish-grid">
      ${select("index",t("Персонаж","Character"),ctx.players.map(p=>[p.index,p.name+" · 🎣 "+n(at(save,"Lv0_"+p.index,4))]))}
      ${select("fish",t("Цель","Target"),fishList)}
      ${select("mode",t("Что максимизировать","Optimize for"),[["afk",t("АФК · рыбы в час","AFK · fish per hour")],["active",t("Активно · рыбы в час","Active · fish per hour")],["quest",t("Квест · 3 банки подряд","Quest · 3 cans in a row")]])}
      </div><div class="row">${check("change",t("Подбирать экипировку, удочку и карты","Optimize equipment, rod and cards"))}
      ${check("borrow",t("Брать вещи с других героев","Borrow worn gear from other characters"))}</div>
      <details><summary>${t("Уточнить по показателям из игры","Calibrate with in-game stats")}</summary>
      <div class="fish-grid">${field("observed",t("Текущая эффективность, напр. 2,59M","Current efficiency, e.g. 2.59M"))}
      ${field("afkRate",t("Текущие АФК-бонусы рыбалки, %","Current fishing AFK rate, %"))}
      ${field("speedBonus",t("Доп. скорость сверх расчёта, %","Extra speed beyond model, %"))}</div>
      <small>${t("Введите значения с исходными вещами и снастями из сохранения. Для сброса очистите поля.","Use stats with the original saved loadout. Clear fields to reset.")}</small></details></div><div class="fish-output" aria-live="polite"></div>`;
    const output=el.querySelector(".fish-output");
    function refresh(){
      el.querySelector('[name="borrow"]').disabled=!st.change;
      const result=optimize(ctx,st);
      if(result.error){
        output.innerHTML='<div class="box">'+(result.error==="rod"?t("Нужна подходящая удочка. Проверьте сундук, уровень и настройки подбора.","No usable rod. Check storage, fishing level and gear options."):t("Недостаточно данных персонажа.","Incomplete character data."))+'</div>';
        return;
      }
      const {best:b,before,group,col,items,deck,current,owned,req}=result;
      const pos=t(["слева","центр","справа"],["left","middle","right"]);
      const location=j=>spots[group][j][0]+(group>2?"":" · "+(group===2?t("любая точка","any spot"):pos[group===0?[0,2,0,1,2][j]:j]));
      const winner=b.chances.findIndex(r=>r[col]===b.pct);
      const p=b.pct/100,quest=st.mode==="quest";
      const names=pools[group].names,target=names[col];
      const kitName=k=>kits[0][k.a][0]+" + "+kits[1][k.b][0];
      const value=q=>quest?fmt(q.pct)+"%":fmt(Math.floor(q.rate),0)+t(" шт/ч"," /h");
      const source=item=>{
        if(item.id==="Blank")return t("Снять","Remove");
        const src=item.source;
        if(!src)return t("Надето","Equipped");
        const owner=src.owner===-1?t("Сундук","Storage"):esc(ctx.players.find(p=>p.index===src.owner)?.name);
        return owner+" · "+(src.worn?t("надето","worn"):t("ячейка ","slot ")+(src.index+1));
      };
      const labels=t(["Шлем","Оружие","Броня","Кулон","Штаны","Кольцо 1","Обувь","Кольцо 2","Удочка","Премиум-шлем","Брелок 1","Трофей","Брелок 2","Плащ","Кольцо чата","Именная табличка","Мантия"],
        ["Helmet","Weapon","Shirt","Pendant","Pants","Ring 1","Shoes","Ring 2","Rod","Premium hat","Keychain 1","Trophy","Keychain 2","Cape","Chat ring","Nametag","Gown"]);
      const itemName=item=>item.id==="Blank"?"—":esc(rods[item.id]?.name||data.extras[item.id]?.en||db.gear[item.id]?.[ctx.lang]||db.gear[item.id]?.en||item.id);
      const cardRows=deck?.picks.map((card,j)=>`<li>${j+1}. ${card?esc(ru&&card.nameRu||card.name)+(card.dbl?" ×2":""): "—"}</li>`).join("");
      const questInfo=st.fish===1?`<aside class="box"><b>Can you do the can can can</b>
        <p>${t("Ловите активно до трёх Hermit Can подряд. Каждая банка добавляет 1 к серии независимо от размера стопки. Другая рыба сбрасывает счётчик. Остановитесь на 3/3 и сдайте квест, оставив 3 свободные ячейки.","Fish actively for three consecutive Hermit Cans. Each catch counts once regardless of stack size. Another species resets the counter. Stop at 3/3 and turn in with 3 empty slots.")}</p>
        ${p?t("Шанс на три следующие банки подряд","Chance of three cans in the next three catches")+" <b>"+fmt(100*p**3)+"%</b> · "+t("В среднем до серии с нуля","Mean catches from zero")+" <b>"+fmt((1+p+p*p)/p**3,1)+"</b>":""}
        ${quest?"":'<button type="button" class="primary">'+t("Подобрать для квеста","Optimize for quest")+'</button>'}</aside>`:"";
      output.innerHTML=`<div class="box fish-top"><div><small>${target} · ${quest?t("шанс на банку","chance per catch"):t("прогноз","estimate")}</small>
        <h2>${value(b)}</h2>${before?'<small>'+t("Сейчас на лучшей точке","Current gear at its best spot")+' · '+value(before)+'</small>':""}</div>
        <div><b>${p?location(winner):t("Пока недоступно","Locked")}</b>
        <p>${p?kitName(b.kit):t("Нужна эффективность от ","Requires efficiency of ")+fmt(req[col-1])}</p>
        <small>${t("Удочка","Rod")} · ${itemName(b.rod)} · ${source(b.rod)}</small></div></div>
        ${questInfo}
        <div class="box"><b>${t("Сравнение точек с выбранным комплектом","Spots with the recommended loadout")}</b>
        <div class="gear-table"><table><thead><tr><th>${t("Точка","Spot")}</th>${names.map((x,k)=>`<th>${x}<small>${k?"≥ "+fmt(req[k-1]):""}</small></th>`).join("")}<th>${target} / ${t("ч","h")}</th></tr></thead>
        <tbody>${b.chances.map((row,j)=>`<tr><td>${location(j)}</td>${row.map((v,k)=>`<td class="${v&&v===Math.max(...b.chances.map(z=>z[k]))?"fish-best":""}">${v?fmt(v)+"%":"—"}</td>`).join("")}<td>${fmt(Math.floor(b.total*row[col]/100))}</td></tr>`).join("")}</tbody></table></div>
        <p>${t("Эффективность","Efficiency")} ≈ ${Impact.format(b.eff,ru)} · ${fmt(b.seconds)} ${t("с/заброс","s/cast")} · Multi-Fish ${fmt(b.multi)}% · ×${fmt(b.stack)} ${t("за улов","per catch")} ${st.mode==="afk"?"· AFK "+fmt(b.afk*100)+"%":""}</p>
        <small>${t("Открытые снасти","Unlocked tackle")} · ${owned[0].length} × ${owned[1].length} ${before?" · "+t("Сейчас","Current")+": "+kitName(before.kit):""}</small></div>
        <div class="box"><b>${t("Экипировка и карты","Gear and cards")}</b><div class="fish-grid">
        <ul>${items.map((item,j)=>`<li class="${item!==current[j]?"fish-best":""}">${labels[j]} · ${itemName(item)} ${item!==current[j]?"← "+source(item):""}</li>`).join("")}</ul>
        <div>${deck?`<ul>${cardRows}</ul>${deck.set?esc(deck.set[ctx.lang].replace("{",fmt(deck.set.value))):""}`:t("Оставить текущую колоду.","Keep current cards.")}</div></div></div>
        <small class="muted">${t("Перебраны все открытые снасти и точки для выбранной рыбы. Вещи и карты подбираются поэтапно из имеющихся. Доступ к картам мира проверьте в игре. Прогноз предполагает полную выживаемость и непрерывную ловлю. Учтена экипированная еда на скорость без расхода. Часть поздних бонусов и временные эффекты не учитываются.","All unlocked tackle combinations and spots for the target are compared. Gear and cards are selected in stages from owned items. Check map access in game. Estimates assume full survival and continuous fishing. Equipped speed food is assumed to last. Some late bonuses and temporary effects are omitted.")}</small>`;
      const button=output.querySelector("button");
      if(button)button.onclick=()=>{st.mode="quest";render(el,ctx)};
    }
    el.onchange=({target:x})=>{
      const key=x.name;
      if(!key)return;
      st[key]=x.type==="checkbox"?x.checked:key==="mode"?x.value:Impact.parseAmount(x.value);
      if(key==="index"){st.observed=st.afkRate=st.speedBonus=0;return render(el,ctx)}
      if(key==="mode"&&st.mode==="quest")st.fish=1;
      if(key==="fish"&&st.fish!==1&&st.mode==="quest")st.mode="afk";
      el.querySelector('[name="fish"]').value=st.fish;
      el.querySelector('[name="mode"]').value=st.mode;
      refresh();
    };
    refresh();
  }
  return {optimize,odds,tackle,speed,render};
});
