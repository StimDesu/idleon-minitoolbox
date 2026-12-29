// Slots, item modifiers and recipes follow the Steam client. Scores are estimates.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./gear-data.js'));
  else root.GearOptimizer = factory(GEAR_DATA);
})(typeof window !== 'undefined' ? window : null, function (db) {
  'use strict';
  const kinds = ['aHelmet','aWeapon','aShirt','aPendant','aPants','aRing','aShoes','aRing'];
  const groups = {all:[1,0,2,4,6,3,5,7], weapon:[1], armor:[0,2,4,6], jewelry:[3,5,7]};
  const gear = new Map(Object.entries(db.gear));
  const stats = ['Weapon_Power','STR','AGI','WIS','LUK','Defence','Speed','Reach'];
  const add = (o,k,v) => { o[k]=(o[k] || 0)+v };
  const n = x => Number.isFinite(+x) ? +x : 0;
  function read(x) {
    if (typeof x !== 'string' || !/^\s*[\[{"-]/.test(x)) return x;
    try { return JSON.parse(x) } catch { return null }
  }
  function arr(x) {
    x=read(x);
    if (Array.isArray(x)) return x;
    if (!x || typeof x!=='object') return [];
    const size = n(x.length) || Object.keys(x).reduce((max,k)=>/^\d+$/.test(k)?Math.max(max,+k+1):max,0);
    return Array.from({length:Math.min(5000,size)},(_,i)=>x[i]);
  }
  function career(id) {
    return id<7 ? ['BEGINNER','LUK','LUK'] : id<19 ? ['WARRIOR','STR','WIS'] :
      id<31 ? ['ARCHER','AGI','STR'] : ['MAGE','WIS','AGI'];
  }
  function weights(activity, classId) {
    const [,main,accuracy]=career(classId);
    const gathering = {
      mining:['STR','%_MINING_EFFICINCY'], chopping:['WIS','%_CHOP_EFFICIENCY'],
      fishing:['STR','%_FISHIN_EFFICINCY','%_FISH_AFK_GAIN'],
      catching:['AGI','%_CATCH_EFFICINCY','%_CATCH_AFK_GAIN'],
      trapping:['AGI'], worship:['WIS']
    }[activity];
    if (activity==='divinity') return {'%_DIVINITY_EXP':8}; // Fixed AFK and efficiency
    if (gathering || ['lab','cooking','skillxp','spelunking'].includes(activity)) {
      const w={'%_SKILL_AFK_GAIN':8, '%_ALL_AFK_GAIN':8, '%_SKILL_EFFICIENCY':4, '%_AFK_GAINS_MULTI':8};
      if (gathering) {
        w[gathering[0]]=1; w['%_'+gathering[0]]=4; w['%_ALL_STATS']=4;
        if (gathering[1]) w[gathering[1]]=5;
        if (gathering[2]) w[gathering[2]]=8;
      }
      if (activity==='lab') Object.assign(w,{'%_LAB_EXP':6,'%_LAB_EFFICIENCY':4,'_LAB_EFFICIENCY':0.2});
      if (activity==='cooking') Object.assign(w,{'%_COOKING_EFFICNCY':4,'_COOKING_EFFICNCY':0.2});
      if (activity==='fishing') w['%_FISHING_XP_GAIN']=2;
      return w;
    }
    const w={Weapon_Power:5, [main]:1, Defence:0.2, ['%_'+main]:4, '%_ALL_STATS':4,
      '%_TOTAL_DAMAGE':1.5, '%_DAMAGE_BONUS':2, '%_DAMAGE_MULTI':4, '%_CRIT_DAMAGE':0.4,
      '%_CRIT_CHANCE':2, '%_BASIC_ATK_SPEED':1.5, '%_MOB_RESPAWN':2, '_BASE_DAMAGE':0.1};
    if (activity==='afk') Object.assign(w,{'%_FIGHT_AFK_GAIN':8,'%_ALL_AFK_GAIN':8,
      '%_AFK_GAINS_MULTI':8,'%_MULTIKILL_PER_TIER':2,'%_MULTIKILL':1});
    if (activity==='defence') Object.assign(w,{Defence:6,'%_DEFENCE':10});
    if (activity==='accuracy') Object.assign(w,{[accuracy]:6,['_ACCURACY']:5,['%_'+accuracy]:8});
    if (activity==='drop' || activity==='crystal') w['%_DROP_RATE']=8;
    if (activity==='money') Object.assign(w,{'%_MONEY':8,'%_BONUS_MONEY':8});
    if (activity==='classxp') Object.assign(w,{'%_XP_FROM_MONSTERS':8,'%_CLASS_EXP_MULTI':8});
    return w;
  }
  function score(values, w) {
    return Object.entries(values).reduce((v,[k,q])=>v+q*n(w[k]),0);
  }
  function piece(id,mods={},source=null) {
    const def=gear.get(id), values=Object.create(null);
    mods=read(mods) || {};
    if (!def) return {id,values,source,slots:0};
    for (const k of stats) {
      const value=n(def.stats[k])+n(mods[k]);
      if (value) values[k]=value;
    }
    def.bonuses.forEach(([key,q],i)=>{
      const prefix='UQ'+(i+1), override=mods[prefix+'txt'];
      if (typeof override==='string' && override!=='0') key=override;
      if (key && key!=='0' && key!=='__proto__') add(values,key,n(q)+n(mods[prefix+'val']));
    });
    const slots=Math.max(0, Math.min(50, Math.round(def.slots+n(mods.Upgrade_Slots_Left))));
    const special=/Tempest|WandsArc|RingsArc/.test(id);
    return {id,values,source,slots,special,
      modified:Object.values(mods).some(v=>n(v)!==0), premium:!!n(mods.Premiumified)};
  }
  function inventory(save,players) {
    const stock={}, spares=new Map();
    function collect(order,qty,mods,owner) {
      const amounts=arr(save[qty]), map=read(save[mods]) || {};
      arr(save[order]).forEach((id,index)=>{
        const count=Math.floor(n(amounts[index]));
        if (count<=0) return;
        if (gear.has(id)) {
          const item=piece(id,map[index],{owner,index});
          if (item.premium || item.special) return;
          if (!spares.has(id)) spares.set(id,[]);
          spares.get(id).push(item); // equipment is unstackable
          add(stock,id,1);
        } else if (Object.hasOwn(db.materials,id) || Object.hasOwn(db.stones,id)) add(stock,id,count);
      });
    }
    collect('ChestOrder','ChestQuantity','CMm',-1);
    let smith=0;
    for (const {index:i} of players) {
      collect('InventoryOrder_'+i,'ItemQTY_'+i,'IMm_'+i,i);
      smith=Math.max(smith,n(arr(save['Lv0_'+i])[2]));
    }
    const anvil=arr(save.AnvilCraftStatus).map(arr);
    const tabs=Math.max(1,n(save.CYAnvilTabsOwned));
    return {stock,spares,smith,anvil,tabs,used:new Set()};
  }

  // Probe without changing shared stock. Reserve only the chosen recipe, including subcrafts.
  function recipe(id,bag,worn) {
    const take={},missing={},make={},parts=[],blocked=[];
    let usesWorn=false;
    function consume(key,count) {
      if (worn && worn.id===key && !usesWorn) {
        usesWorn=true;
        if (--count===0) return;
      }
      let available=(bag.stock[key] || 0)-(take[key] || 0);
      if (gear.has(key)) {
        const free=(bag.spares.get(key) || []).filter(it=>!it.modified && !bag.used.has(it) && !parts.includes(it));
        available=free.length;
        parts.push(...free.slice(0,count));
      }
      const used=Math.min(count,available);
      if (used>0) add(take,key,used);
      if (used<count) craft(key,count-used);
    }
    function craft(key,count) {
      const r=db.recipes[key];
      if (!r) { add(missing,key,count); return }
      const [tab,pos,level,cost]=r;
      const status=bag.anvil[tab]?.[pos];
      if (tab>=bag.tabs) blocked.push({id:key,type:'tab',value:tab+1});
      else if (status==null || !(+status>=0)) blocked.push({id:key,type:'recipe'});
      if (level>bag.smith) blocked.push({id:key,type:'smith',value:level});
      for (const [ingredient,amount] of cost) consume(ingredient,amount*count);
      add(make,key,count);
    }
    craft(id,1);
    return {take,make,parts,missing,blocked,usesWorn,ready:!blocked.length && !Object.keys(missing).length};
  }

  function best(row,bag,options) {
    const {current,choices}=row;
    if (row.locked || options.hold?.has(row.key)) return {item:current,benefit:0};
    let future;
    for (const candidate of choices) {
      const {item,benefit}=candidate;
      if (item.source) {
        if (!bag.used.has(item)) return {...candidate,future};
      } else {
        const worn=options.useWorn && !current.special && !current.premium ? current : null;
        const plan=recipe(item.id,bag,worn);
        if (plan.blocked.length) { future ||= {item,plan,benefit}; continue }
        if (plan.ready || options.target) return {...candidate,plan,future};
      }
    }
    return {item:current,benefit:0,future};
  }
  // Re-evaluate the closest next craft using the final piece and unallocated stock.
  // Readiness is the smallest fraction owned among the required ingredients.
  function nextUpgrade(row,bag,options) {
    if (row.locked || options.hold?.has(row.key) || options.target) return;
    let next;
    for (const {item,benefit} of row.choices) {
      if (benefit<=row.benefit+0.01) break;
      if (item.source) continue;
      const worn=options.useWorn && !row.item.special ? row.item : null;
      const plan=recipe(item.id,bag,worn);
      if (plan.blocked.length || plan.ready) continue;
      const ready=Math.min(...Object.entries(plan.missing).map(([id,q])=>{
        const have=plan.take[id]||0;
        return have/(q+have);
      }));
      if (!next || next.ready<ready) next={item,plan,ready};
    }
    return next;
  }
  function reserve(choice,bag) {
    const {item,plan,benefit}=choice;
    if (benefit<=0) return;
    if (item.source) {
      bag.used.add(item);
      bag.stock[item.id]--;
    }
    if (plan) {
      for (const [id,qty] of Object.entries(plan.take)) bag.stock[id]-=qty;
      for (const it of plan.parts) bag.used.add(it);
    }
  }

  // Bestone (guild bonus 13) plus Gambit reward 4. Base Gambit points are
  // a lower bound because late-game multipliers need many other systems.
  function chanceBonus(save,forceGambit) {
    const level=Math.max(0,n(arr(arr(save.Guild)[0])[13]));
    const guild=16*level/(level+50);
    const points=arr(arr(save.Holes)[11]).slice(65,71).reduce((sum,x,i)=>{
      const v=Math.max(0,n(x));
      return sum+(i?200:100)*(v+3*Math.floor(v/10)+10*Math.floor(v/60));
    },0);
    const gambit=forceGambit ?? (points>=2000+5000*1.8*1.26**4);
    return {guild,gambit,total:guild+(gambit?20:0)};
  }
  function expectedHits(slots,attempts,p) {
    // Successful uses consume slots. Stop on the last free slot.
    const probabilities=Array(slots+1).fill(0);
    probabilities[0]=1;
    for (let i=0;i<attempts;i++) {
      for (let j=slots-1;j>=0;j--) {
        probabilities[j+1]+=p*probabilities[j];
        probabilities[j]*=1-p;
      }
    }
    return probabilities.reduce((v,p,i)=>v+i*p,0);
  }
  function enchant(row,stock,bonus,mode) {
    const {item,w,player}=row, def=gear.get(item.id);
    if (!def || item.special || !item.slots || mode==='off') return;
    const [,main]=career(player.classId);
    let best;
    for (const [id,stone] of Object.entries(db.stones)) {
      if (!(stock[id]>0) || stone.weapon!==(def.kind==='aWeapon') || (stone.helmet && def.kind!=='aHelmet')) continue;
      const {Random_Stat:random=0, Main_Stat:fixed=0, Misc_Bonus:misc=0, ...effect}=stone.effect;
      if (mode==='main' && !fixed) continue;
      if (fixed) add(effect,main,fixed);
      const value=score(effect,w)+random*['STR','AGI','WIS','LUK'].reduce((v,k)=>v+(w[k]||0),0)/4;
      const p=Math.min(1,(stone.chance+bonus.total)/100);
      if (!(value>0) || (best && (value<best.value || (value===best.value && p<=best.p)))) continue;
      const attempts=Math.min(stock[id],Math.ceil(item.slots/p));
      const hits=expectedHits(item.slots,attempts,p);
      best={id,effect,random,misc,p,value,attempts,hits,benefit:value*hits};
    }
    if (best) stock[best.id]-=best.attempts;
    return best;
  }

  function optimize(context,settings={}) {
    const options={scope:'all',goal:'auto',stones:'main',useWorn:true,minGain:5,reserve:'near',...settings};
    const save=read(context.save?.data || context.save) || {};
    const players=context.players, selected=new Set(context.selected);
    const bag=inventory(save,players), stock={...bag.stock}, rows=[], skipped=[];
    const bonus=chanceBonus(save,options.gambit);
    for (const player of players) {
      const i=player.index;
      if (!selected.has(i)) continue;
      const equipped=arr(arr(save['EquipOrder_'+i])[0]), mods=read(save['EMm0_'+i]) || {};
      if (!equipped.length || !(player.classId>0) || !(player.level>0)) { skipped.push(player); continue }
      const [family]=career(player.classId);
      const activity=options.goal==='auto' ? context.activities?.[i] || 'fight' : options.goal;
      const w=weights(activity,player.classId);
      for (const slot of groups[options.scope]) {
        const current=piece(equipped[slot],mods[slot]), key=i+'-'+slot, choices=[];
        const base=score(current.values,w);
        const unknown=!current.id || (current.id!=='Blank' && !gear.has(current.id));
        const locked=unknown || current.premium || (current.special && !options.replaceSpecial);
        const row={key,player,slot,current,w,base,activity,choices,locked,unknown};
        rows.push(row);
        if (locked) continue;
        function offer(item) {
          const benefit=score(item.values,w)-base;
          if (benefit>0.01 && (current.id==='Blank' || benefit+1e-8>=options.minGain)) choices.push({item,benefit});
        }
        for (const [id,def] of gear) {
          if (def.kind!==kinds[slot] || def.lv>player.level || (def.cls!=='ALL' && def.cls!==family)) continue;
          for (const it of bag.spares.get(id) || []) offer(it);
          if (db.recipes[id] && id!==current.id) offer(piece(id));
        }
        choices.sort((a,b)=>b.benefit-a.benefit || Number(!!b.item.source)-Number(!!a.item.source));
      }
    }
    // Rank slots by achievable benefit, then recheck each against what remains.
    for (const row of rows) row.priority=best(row,bag,options).benefit;
    const byGain=[...rows].sort((a,b)=>b.priority-a.priority);
    for (const row of byGain) {
      const choice=best(row,bag,options);
      reserve(choice,bag);
      Object.assign(row,choice);
    }
    const make={}, missing={}, stones={}, take={};
    // Prefer long-lived, higher-level items. Never put stones on intermediate crafts.
    const byLevel=[...rows].sort((a,b)=>(gear.get(b.item.id)?.lv||0)-(gear.get(a.item.id)?.lv||0));
    for (const row of byLevel) {
      if (row.plan) {
        for (const [id,qty] of Object.entries(row.plan.make)) add(make,id,qty);
        for (const [id,qty] of Object.entries(row.plan.missing)) add(missing,id,qty);
        for (const [id,qty] of Object.entries(row.plan.take)) add(take,id,qty);
      }
      row.next=nextUpgrade(row,bag,options);
      delete row.choices;
      row.interim=!!(row.next?.plan.usesWorn && row.item.slots && options.reserve!=='off' &&
        (options.reserve==='all' || row.next.ready>=0.8));
      if (row.locked || options.noStone?.has(row.key) || row.interim) continue;
      row.stone=enchant(row,bag.stock,bonus,options.stones);
      if (row.stone) add(stones,row.stone.id,row.stone.attempts);
    }
    return {rows,make,missing,take,stones,stock,skipped,bonus,tabs:bag.tabs,smith:bag.smith};
  }

  const escape = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const states=new WeakMap();
  function render(container,context) {
    const ru=context.lang==='ru', t=(ruText,enText)=>ru?ruText:enText;
    const fmt=(q,d=1)=>Number(q).toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:d});
    const signed=q=>(q>0?'+':'')+fmt(q);
    const sum=map=>Object.values(map).reduce((a,b)=>a+b,0);
    const state=states.get(container) || {scope:'all',goal:'auto',stones:'main',minGain:5,useWorn:true,reserve:'near',
      hold:new Set(),noStone:new Set()};
    states.set(container,state);
    const labels=t(['Шлем','Оружие','Нагрудник','Кулон','Штаны','Кольцо 1','Обувь','Кольцо 2'],
      ['Helmet','Weapon','Shirt','Pendant','Pants','Ring 1','Shoes','Ring 2']);
    const dictionary=t({
      Weapon_Power:'Сила оружия', Defence:'Защита', Speed:'Скорость', Reach:'Дальность',
      '%_DEFENCE':'% защиты', '%_MOVEMENT_SPEED':'% скорости', '%_TOTAL_DAMAGE':'% урона',
      '%_ALL_AFK_GAIN':'% АФК', '%_FIGHT_AFK_GAIN':'% боя АФК', '%_SKILL_AFK_GAIN':'% АФК навыков',
      '%_SKILL_EFFICIENCY':'% эффективности навыков','%_ALL_STATS':'% ко всем статам',
      '%_MINING_EFFICINCY':'% шахты','%_FISHIN_EFFICINCY':'% рыбалки','%_CATCH_EFFICINCY':'% ловли',
      '%_CHOP_EFFICIENCY':'% рубки','%_COOKING_EFFICNCY':'% готовки','%_LAB_EFFICIENCY':'% лаборатории',
      '_COOKING_EFFICNCY':'Готовка','_LAB_EFFICIENCY':'Лаборатория','%_DROP_RATE':'% добычи',
      '%_MOB_RESPAWN':'% возрождения','%_CRIT_DAMAGE':'% крит. урона','%_CRIT_CHANCE':'% шанса крита',
      '%_BASIC_ATK_SPEED':'% скорости атаки','%_CLASS_EXP_MULTI':'% опыта класса','%_MONEY':'% денег',
      '%_MASTERY':'% мастерства','%_XP_FROM_MONSTERS':'% опыта за монстров','%_MULTIKILL_PER_TIER':'% мультиубийства за тир',
      '%_LAB_EXP':'% опыта лаборатории','%_DIVINITY_EXP':'% опыта божественности',
      Random_Stat:'Случайный стат',Misc_Bonus:'Доп. бонус'
    },{});
    const stat=k=>escape(Object.hasOwn(dictionary,k) ? dictionary[k] : k.replaceAll('_',' ').trim());
    const itemData=id=>gear.get(id) || (Object.hasOwn(db.stones,id)?db.stones[id]:null) ||
      (Object.hasOwn(db.materials,id)?db.materials[id]:null);
    const name=id=>escape(id==='Blank'?t('Пусто','Empty'):itemData(id)?.[ru?'ru':'en'] || id || '—');
    const icon=id=>{
      const i=itemData(id)?.i;
      return i==null ? '' : `<i class="gear-icon" aria-hidden="true" style="background-size:${db.cols*36}px auto;background-position:-${i%db.cols*36}px -${Math.floor(i/db.cols)*36}px"></i>`;
    };
    const source=it=>!it.source?'':(it.source.owner<0?t('Склад','Storage'):
      escape(context.players.find(p=>p.index===it.source.owner)?.name || '#'+(it.source.owner+1)))+' #'+(it.source.index+1);
    const list=map=>Object.entries(map).map(([id,q])=>`<span class="gear-chip">${icon(id)}${name(id)} <b>×${fmt(q)}</b></span>`).join('');
    const line=(title,body)=>body?`<div class="gear-info"><b>${title}</b><div class="gear-list">${body}</div></div>`:'';
    const checkbox=(key,caption,checked,slot='')=>`<label class="gear-toggle"><input data-setting="${key}" data-slot="${slot}" type="checkbox" ${checked?'checked':''}>${caption}</label>`;
    const select=(key,caption,options)=>`<label class="gear-select"><span>${caption}</span><select data-setting="${key}">${Object.entries(options).map(([value,label])=>
      `<option value="${value}" ${String(state[key])===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
    function draw() {
      const open=new Set(Array.from(container.querySelectorAll('details[open]')).map(el=>el.dataset.id));
      const initial=!container.querySelector('.gear-players');
      const expanded=id=>open.has(id)?'open':'';
      const result=optimize(context,state);
      const {rows,stock,missing,take,stones,make,skipped,bonus}=result;
      if (initial && rows.length) open.add('p'+rows[0].player.index);
      const crafts=rows.filter(r=>r.plan).length, saved=rows.filter(r=>r.item.source).length;
      const tile=(number,label)=>`<div><b>${fmt(number)}</b><span>${label}</span></div>`;
      const totals=Object.keys({...take,...missing,...stones}).sort((a,b)=>Number(!!missing[b])-Number(!!missing[a]) || name(a).localeCompare(name(b)));
      const amounts=totals.map(id=>{
        const needed=(take[id]||0)+(stones[id]||0)+(missing[id]||0);
        return `<tr><td>${icon(id)} ${name(id)}</td><td>${fmt(needed)}</td><td>${fmt(stock[id]||0)}</td><td class="${missing[id]?'bad':'ok'}">${missing[id]?fmt(missing[id]):'✓'}</td></tr>`;
      }).join('');
      function comparison(row) {
        const a=row.current.values,b=row.item.values;
        const keys=[...new Set([...Object.keys(a),...Object.keys(b)])];
        return keys.map(k=>{
          const before=a[k]||0, after=b[k]||0, diff=after-before, weight=n(row.w[k]);
          return `<tr><td>${stat(k)}</td><td>${fmt(before)}</td><td>${fmt(after)}</td><td class="${diff>0?'ok':diff<0?'bad':''}">${signed(diff)}</td><td>${fmt(weight,2)}</td><td>${signed(weight*diff)}</td></tr>`;
        }).join('');
      }
      function showRow(row) {
        const {current,item,slot,key,benefit,stone,plan,next,future}=row;
        const hasItem=gear.has(item.id), held=state.hold.has(key);
        const conserving=row.interim && state.stones!=='off';
        const reason=row.unknown?t('Нет данных','Unknown gear'):row.locked?t('Особая вещь','Special item'):held?t('Закреплено','Pinned'):
          plan?(plan.ready?t('Скрафтить','Craft'):t('Накопить','Save up')):item.source?t('Надеть','Equip'):stone?t('Улучшить','Upgrade'):t('Оставить','Keep');
        const target=benefit>0?`<span class="gear-item"><span aria-hidden="true">→</span>${icon(item.id)}<b>${name(item.id)}</b></span>`:'';
        const actionable=benefit>0 || stone;
        const table=comparison(row);
        const blocked=future?.plan.blocked[0];
        const gap=next?.plan.missing;
        const statEffect=stone ? Object.entries({...stone.effect,Random_Stat:stone.random,Misc_Bonus:stone.misc})
          .filter(([,v])=>v).map(([k,v])=>`${stat(k)} ${signed(v)}`).join(' · ') : '';
        const warning=plan?.usesWorn?t('Рецепт расходует надетую вещь. Её улучшения пропадут.','This recipe consumes the worn item and its upgrades.'):'';
        const stamp=conserving ? '<span class="gear-stone">'+t('Сберечь камни','Save stones')+'</span>' : stone ? `<span class="gear-stone">${icon(stone.id)}<span>${name(stone.id)} ×${fmt(stone.attempts)}</span></span>`:'';
        return `<details class="gear-line" data-id="${key}" ${expanded(key)}>
          <summary>
            <span class="gear-slot">${labels[slot]}<b class="${plan&&!plan.ready?'bad':actionable?'ok':''}">${reason}</b></span>
            <span class="gear-change"><span class="gear-item">${icon(current.id)}${name(current.id)}</span>${target}</span>
            ${stamp}
            <span class="gear-score" title="${t('Баллы за замену без камней','Replacement score before stones')}">${benefit>0?signed(benefit):'—'}</span>
          </summary>
          <div class="gear-detail">
            <div class="row">
              ${row.locked?'':checkbox('hold',t('Оставить надетое','Keep worn item'),held,key)}
              ${!conserving && !item.special && !row.locked && item.slots ? checkbox('noStone',t('Сберечь камни','Skip stones'),state.noStone.has(key),key) : ''}
              ${item.source?`<b>${source(item)}</b>`:''}
              ${hasItem?`<span class="muted">${t('Свободно гнёзд','Open slots')} · ${current.slots} → ${item.slots}</span>`:''}
            </div>
            ${warning?`<strong class="bad">${warning}</strong>`:''}
            ${row.locked?`<span class="muted">${row.unknown?t('Не удалось определить предмет в этой ячейке.','No recognizable item in this slot.'):t('Автозамена особого снаряжения отключена.','Automatic replacement of special gear is off.')}</span>`:''}
            ${table?`<div class="gear-table"><table><thead><tr>${t(['Параметр','Сейчас','Итог','Δ','Вес','Баллы'],['Stat','Now','Plan','Δ','Weight','Points']).map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div>`:''}
            ${plan?line(t('Порядок крафта','Craft order'),list(plan.make))+line(t('Из запаса','From stock'),list(plan.take))+line(t('Не хватает','Missing'),list(plan.missing)):''}
            ${stone?`<div class="gear-stone-note">
              <b>${t('Шанс за попытку','Success per attempt')} ${fmt(stone.p*100,2)}% · ${t('В среднем успехов','Expected successes')} ${fmt(stone.hits,2)} / ${item.slots} · ≈ ${signed(stone.benefit)} ${t('балл.','pts')}</b>
              <span>${t('За один успех','Per success')} · ${statEffect}</span>
              <span>${t('Общий прирост с камнями','Total gain with stones')} ≈ ${signed(benefit+stone.benefit)} ${t('балл.','pts')}</span>
            </div>`:''}
            ${conserving ? '<span class="muted">'+t('Следующий рецепт расходует эту вещь. Сохраните камни до замены.','The next upgrade would consume this piece. Save stones for its replacement.')+'</span>' : !stone && !row.locked && item.slots>0 && !item.special ? `<span class="muted">${t('Камни не заложены. Проверьте запас, выбранную цель и фильтр камней.','No stones allocated. Check stock, goal and stone filter.')}</span>`:''}
            ${gap ? line(t('Следующая цель','Next goal')+' · '+name(next.item.id)+' · '+fmt(next.ready*100)+'% · '+t('не хватает','missing'),list(gap)) : ''}
            ${blocked && !gap ? `<div class="muted">${t('Дальняя цель','Future goal')} · ${name(future.item.id)} · ${blocked.type==='tab'?t('Наковальня','Anvil')+' '+blocked.value:blocked.type==='smith'?t('Кузнечное дело','Smithing')+' '+blocked.value:t('Закрыт рецепт','Locked recipe')+' '+name(blocked.id)}</div>` : ''}
          </div></details>`;
      }
      function character(player) {
        const mine=rows.filter(row=>row.player.index===player.index);
        if (!mine.length) return '';
        const id='p'+player.index;
        const count=mine.filter(r=>r.benefit>0 || r.stone).length;
        const shown=state.onlyChanges?mine.filter(r=>r.benefit>0 || r.stone || r.interim || state.hold.has(r.key) || state.noStone.has(r.key)):mine;
        if(!shown.length)return '';
        const goal=context.activityNames?.[mine[0].activity] || t('Защита','Defence');
        return `<details data-id="${id}" class="gear-player" ${expanded(id)}>
          <summary><strong>${escape(player.name)}</strong><span>${escape(goal)} · ${count} / ${mine.length} ${t('слотов','slots')}</span><span class="gear-count">
            ${mine.filter(r=>r.plan).length} ${t('крафт','craft')} · ${mine.filter(r=>r.item.source).length} ${t('надеть','equip')} · ${mine.filter(r=>r.stone).length} ${t('улучшить','upgrade')}
          </span></summary>${shown.map(showRow).join('')}</details>`;
      }
      container.innerHTML=`<div class="gear-wrap">
        <div class="box gear-config">
          <div class="row">
            ${select('scope',t('Слоты','Slots'),{all:t('Все 8 слотов','All 8 slots'),weapon:t('Оружие','Weapon'),armor:t('Броня','Armor'),jewelry:t('Кольца и кулон','Rings & pendant')})}
            ${select('goal',t('Приоритет','Priority'),{auto:t('По занятию','By activity'),fight:t('Урон','Damage'),afk:t('АФК-бой','AFK combat'),defence:t('Защита','Defence'),drop:t('Добыча','Drops'),accuracy:t('Меткость','Accuracy')})}
            ${select('stones',t('Камни улучшения','Upgrade stones'),{main:t('С основным статом','Main stat only'),safe:t('Все без потери гнезда','All safe stones'),off:t('Не тратить','Save all')})}
            ${select('reserve',t('Беречь камни до замены','Save stones until upgrade'),{near:t('Если собрано ≥80%','When ≥80% ready'),all:t('Всегда в цепочке','Always in chains'),off:t('Не откладывать','Use now')})}
            ${select('minGain',t('Мин. баллов за замену','Min. replacement gain'),{0:'> 0',5:'5',15:'15',30:'30'})}
          </div>
          <div class="row">
            ${checkbox('target',t('Показать план с дефицитом','Include missing materials'),state.target)}
            ${checkbox('useWorn',t('Расходовать заменяемую вещь в рецепте','Use replaced item in recipe'),state.useWorn)}
            ${checkbox('replaceSpecial',t('Разрешить замену Tempest и Arcane','Allow replacing Tempest & Arcane'),state.replaceSpecial)}
          </div>
          <details data-id="explain" ${expanded('explain')}><summary>${t('Расчёт и ограничения','Calculation & limits')}</summary>
          <p>${t('Баллы оценивают полезность по характеристикам предмета. Раскройте слот, чтобы увидеть веса, потери и затраты. Эффекты комплектов, таланты, скорость атак, базовые бонусы кузнеца и итоговый DPS не моделируются. Для божественности учитывается только бонус её опыта. Для неподдержанных занятий используются общие боевые или ремесленные бонусы.',
            'Points measure item stats for the selected activity. Expand a slot for weights, trade-offs and costs. Sets, talents, attack speed timing, random smith bonuses and final DPS are omitted. Divinity uses only its own EXP bonus. Unsupported activities use general combat or skill bonuses.')}</p>
          <p>${t('Сначала выбираются слоты с наибольшим доступным приростом. Запасы склада и сумок общие. Улучшенные вещи в запасе можно надеть, но они не идут в рецепты. План с дефицитом ограничен открытыми рецептами и уровнем кузнеца. Пустые слоты игнорируют порог. Глобальный максимум не гарантирован.',
            'The largest available upgrades get priority. Storage and bags are shared. Modified spare items can be worn but are excluded as ingredients. Deficit mode still requires unlocked recipes and sufficient Smithing. Empty slots ignore the points threshold. This greedy plan can miss a better combination.')}</p>
          <p>${t('Камни стоит приберечь, если следующий рецепт расходует вещь и для него собрано ≥80% каждого материала. Камни распределяются по уровню конечной вещи, по одному виду на слот, отдельно от оценки замены. Расход ограничен запасом и округлённым вверх средним числом попыток до заполнения. Остановитесь, когда гнёзда закончатся. Камни с риском потери гнезда, Mystery, Tempest и премиум исключены. При неудаче тратится камень, гнездо сохраняется. Применяйте камень персонажем, который носит вещь, для получения его основного стата. Для Gambit проверен порог базовых очков без множителей.',
            'Save stones when the next recipe consumes the item and you own ≥80% of each ingredient. Stone budgets prioritize higher-level final items, one type per piece, separately from replacement scores. Attempts are capped by stock and the rounded-up mean to fill all slots. Stop when full. Slot-loss, Mystery, Tempest and premium stones are excluded. Failure consumes the stone and leaves the slot open. Apply on the wearer for their main stat. Gambit uses base points without multipliers.')}</p>
          <div class="row"><span>${t('Гильдия','Guild')} +${fmt(bonus.guild,2)}%</span>${checkbox('gambit',t('Бонус Gambit +20%','Gambit reward +20%'),bonus.gambit)}</div>
          </details>
        </div>
        ${skipped.length ? `<div class="bad">${t('Не хватает данных','Incomplete character data')} · ${skipped.map(p=>escape(p.name)).join(', ')}</div>` : ''}
        ${rows.length ? `<div class="gear-totals box">
          ${tile(crafts,t('Скрафтить','Craft'))}${tile(saved,t('Взять из запаса','Equip from stock'))}${tile(sum(stones),t('Камней в плане','Stone budget'))}${tile(Object.keys(missing).length,t('Видов не хватает','Missing types'))}
        </div>
        <details data-id="totals" class="gear-player" ${expanded('totals')}>
          <summary><strong>${t('Сводка крафта и затрат','Crafts & costs')}</strong><span>${t('Наковальня','Anvil')} ${result.tabs} · ${t('Кузнечное дело','Smithing')} ${result.smith}</span></summary>
          <div class="gear-detail">
          ${line(t('Изготовить вместе с деталями','Craft including parts'),list(make))}
          ${line(t('Лимит попыток','Attempt budget'),list(stones))}
          ${amounts ? `<div class="gear-table"><table><thead><tr>${t(['Расход','Нужно','Было','Дефицит'],['Cost','Need','Owned','Missing']).map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${amounts}</tbody></table></div>` : t('Расходов нет','No resources needed')}
          </div>
        </details>
        <div class="row gear-title"><strong>${t('План по персонажам','Character plans')}</strong>
          ${checkbox('onlyChanges',t('Только рекомендации','Recommendations only'),state.onlyChanges)}
          <button type="button" data-action="expand">${t('Развернуть всех','Expand all')}</button>
          <button type="button" data-action="collapse">${t('Свернуть','Collapse')}</button>
          ${state.hold.size || state.noStone.size ? `<button type="button" data-action="clear">${t('Снять ограничения слотов','Clear slot overrides')}</button>` : ''}
        </div>
        <div class="gear-players">${context.players.map(character).join('') || t('Нет рекомендаций при выбранных условиях.','No recommendations with these settings.')}</div>` : ''}
      </div>`;
    }
    container.onchange=e=>{
      const key=e.target.dataset.setting;
      if (!key) return;
      if (key==='hold' || key==='noStone') {
        const set=state[key], slot=e.target.dataset.slot;
        if (e.target.checked) set.add(slot); else set.delete(slot);
      } else state[key]=e.target.type==='checkbox'?e.target.checked:e.target.value;
      draw();
      container.querySelector(`[data-setting="${key}"]${e.target.dataset.slot?'[data-slot="'+e.target.dataset.slot+'"]':''}`)?.focus({preventScroll:true});
    };
    container.onclick=e=>{
      const action=e.target.closest('button')?.dataset.action;
      if (action==='clear') { state.hold.clear(); state.noStone.clear(); draw() }
      if (action==='expand' || action==='collapse') {
        container.querySelectorAll('.gear-players .gear-player').forEach(el=>{el.open=action==='expand'});
      }
    };
    draw();
  }
  return {render,optimize,expectedHits,score,chanceBonus,piece,weights,inventory,recipe};
});
