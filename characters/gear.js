// Slots, item modifiers and recipes follow the Steam client. Rank replacements by their modeled change to the selected character.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./gear-data.js'),require('./impact'),require('./cards'),require('./fishing-data').extras,require('./skills-data').toolGear);
  else root.GearOptimizer = factory(GEAR_DATA,Impact,CardsOptimizer,FISHING_DATA.extras,SKILLS_DATA.toolGear);
})(typeof window !== 'undefined' ? window : null, function (db,Impact,Cards,extras,tools) {
  'use strict';
  const kinds = ['aHelmet','aWeapon','aShirt','aPendant','aPants','aRing','aShoes','aRing'];
  const groups = {all:[1,0,2,4,6,3,5,7], weapon:[1], armor:[0,2,4,6], jewelry:[3,5,7]};
  const gear = new Map(Object.entries({...db.gear,...extras,...tools}));
  const toolSlot={mining:16,chopping:17,fishing:18,catching:19,trapping:20,worship:21};
  const toolLevels=[1,3,4,6,7,9],toolKinds=["aPick","aHatchet","aFishingRod","aBugNet","aTrap","aSkull"];
  const secondPage=["aHelmetMTX","aKeychain","aTrophy","aKeychain","aCape","aChatRingMTX","aNametag","aGown"];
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
  function piece(id,mods={},source=null,def=gear.get(id)) {
    const values=Object.create(null);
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
  function inventory(save,players,includeSpecial=false) {
    const stock={}, spares=new Map();
    function collect(order,qty,mods,owner) {
      const amounts=arr(save[qty]), map=read(save[mods]) || {};
      arr(save[order]).forEach((id,index)=>{
        const count=Math.floor(n(amounts[index]));
        if (count<=0) return;
        if (gear.has(id)) {
          const item=piece(id,map[index],{owner,index});
          if (item.premium || (item.special&&!includeSpecial)) return;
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
      if (benefit<=row.benefit+1e-8) break;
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
    const {item,metric,player}=row, def=gear.get(item.id);
    if (!def || item.special || !item.slots || mode==='off') return;
    const [,main]=career(player.classId);
    let best;
    for (const [id,stone] of Object.entries(db.stones)) {
      if (!(stock[id]>0) || stone.weapon!==(def.kind==='aWeapon') || (stone.helmet && def.kind!=='aHelmet')) continue;
      const {Random_Stat:random=0, Main_Stat:fixed=0, Misc_Bonus:misc=0, ...effect}=stone.effect;
      if (mode==='main' && !fixed) continue;
      if (fixed) add(effect,main,fixed);
      const p=Math.min(1,(stone.chance+bonus.total)/100);
      if(!(p>0))continue;
      const attempts=Math.min(stock[id],Math.ceil(item.slots/p));
      const hits=expectedHits(item.slots,attempts,p);
      const upgrade={id,effect,random,misc,p,attempts,hits};
      const total=metric.compare([{...row,stone:upgrade}]).percent;
      const benefit=total-row.benefit;
      if(benefit>1e-8 && (!best || benefit>best.benefit || (benefit===best.benefit && p>best.p)))
        best={...upgrade,benefit};
    }
    if (best) stock[best.id]-=best.attempts;
    return best;
  }

  // A physical item is represented once. Selected wearers keep their item until
  // a replacement frees it, or a direct exchange benefits both sides together.
  function allocateOwned(rows,bag,players,save,selected,options){
    const pool=[...bag.spares.values()].flat();
    const held=new Map();
    for(const row of rows){
      row.item=row.current;
      row.benefit=0;
      if(row.locked||options.hold?.has(row.key))continue;
      if(gear.has(row.current.id)){
        const original={...row.current,source:{owner:row.player.index,index:row.slot,worn:true}};
        row.original=original;
        held.set(original,row);
        pool.push(original);
      }
    }
    for(const {index:i} of players){
      if(selected.has(i))continue;
      const eq=arr(save["EquipOrder_"+i]);
      for(let page=0;page<=1;page++){
        const mods=read(save["EMm"+page+"_"+i])||{};
        arr(eq[page]).slice(0,page?6:16).forEach((id,j)=>{
          if(!gear.has(id))return;
          const slot=j+16*page;
          if(options.hold?.has(i+"-"+slot))return;
          const item=piece(id,mods[j],{owner:i,index:slot,worn:true});
          if(!item.premium&&(!item.special||options.replaceSpecial))pool.push(item);
        });
      }
    }
    function offer(row,item){
      const def=gear.get(item.id);
      if(def.kind!==row.kind||def.lv>row.level||def.cls&&def.cls!=="ALL"&&def.cls!==row.family)return;
      if(item===row.original)return {item,benefit:0};
      const benefit=row.metric.compare([{slot:row.slot,current:row.current,item}]).percent;
      if(benefit>=-1e-8)return {item,benefit};
    }
    const movable=rows.filter(r=>!r.locked&&!options.hold?.has(r.key));
    for(const row of movable){
      row.choices=pool.map(item=>offer(row,item)).filter(x=>x&&x.benefit>1e-8&&
        (row.current.id==="Blank"||x.benefit+1e-8>=options.minGain)).sort((a,b)=>b.benefit-a.benefit);
    }
    movable.sort((a,b)=>(b.choices[0]?.benefit||0)-(a.choices[0]?.benefit||0));
    function assign(row,item,benefit){
      if(item)held.set(item,row);
      row.item=item===row.original||!item?row.current:item;
      row.benefit=benefit;
    }
    for(let pass=0;pass<=movable.length;pass++){
      let improved=false;
      for(const row of movable){
        for(const {item,benefit} of row.choices){
          if(benefit<=row.benefit+1e-8)break;
          const owner=held.get(item),prior=row.item===row.current?row.original:row.item;
          if(owner){
            if(owner.player===row.player)continue;
            const swap=prior&&offer(owner,prior);
            if(!swap||swap.benefit+1e-8<owner.benefit)continue;
            assign(owner,prior,swap.benefit);
          }else if(prior)held.delete(prior);
          assign(row,item,benefit);
          improved=true;
          break;
        }
      }
      if(!improved)break;
    }
    for(const row of rows){delete row.choices;delete row.original}
  }

  function optimize(context,settings={}) {
    const options={scope:'all',goal:'auto',stones:'main',useWorn:true,minGain:.1,reserve:'near',...settings};
    const save=read(context.save?.data || context.save) || {};
    const players=context.players, selected=new Set(context.selected);
    const owned=context.ownedOnly??options.ownedOnly;
    const bag=inventory(save,players,owned&&options.replaceSpecial), stock={...bag.stock}, rows=[], skipped=[];
    const bonus=chanceBonus(save,options.gambit);
    const engine=context.engine || (save.Lv0_0 && Impact.create({...context,cardState:Cards.read(save,players)}));
    for (const player of players) {
      const i=player.index;
      if (!selected.has(i)) continue;
      const equipped=arr(arr(save['EquipOrder_'+i])[0]), mods=read(save['EMm0_'+i]) || {};
      if (!equipped.length || !(player.classId>0) || !(player.level>0)) { skipped.push(player); continue }
      const [family]=career(player.classId);
      const activity=options.goal==='auto' ? context.activities?.[i] || 'fight' : options.goal;
      const metric=engine?.forPlayer(player,activity);
      if(!metric){ skipped.push(player); continue }
      const slots=groups[options.scope].slice();
      if(options.scope==="all" && (owned||metric.training||metric.kind==="skill"||metric.kind==="divinity")){
        for(let slot=8;slot<16;slot++){
          const gate=({8:50,12:100,10:250,14:250})[slot];
          if(gate && +read(read(save["KLA_"+i])?.[gate])?.[0]<=0)continue;
          if(equipped[slot]!=null)slots.push(slot);
        }
      }
      if(owned&&options.scope==="all"&&Object.hasOwn(toolSlot,activity))slots.push(toolSlot[activity]);
      for (const slot of slots) {
        const tool=slot>=16;
        const current=tool?piece(arr(arr(save["EquipOrder_"+i])[1])[slot-16]||"Blank",read(save["EMm1_"+i])?.[slot-16]):piece(equipped[slot],mods[slot]), key=i+'-'+slot, choices=[];
        const unknown=!current.id || (current.id!=='Blank' && !gear.has(current.id));
        const locked=unknown || current.premium || (current.special && !options.replaceSpecial);
        const row={key,player,slot,current,metric,activity,choices,locked,unknown};
        rows.push(row);
        if(owned){
          row.kind=kinds[slot]||secondPage[slot-8]||toolKinds[slot-16];
          row.level=tool?n(arr(save["Lv0_"+i])[toolLevels[slot-16]]):player.level;
          row.family=family;
          continue;
        }
        if (locked) continue;
        function offer(item) {
          const benefit=metric.compare([{slot,current,item}]).percent;
          if (benefit>1e-8 && (current.id==='Blank' || benefit+1e-8>=options.minGain)) choices.push({item,benefit});
        }
        for (const [id,def] of gear) {
          if (def.kind!==(kinds[slot]||secondPage[slot-8]) || def.lv>player.level || (def.cls && def.cls!=='ALL' && def.cls!==family)) continue;
          for (const it of bag.spares.get(id) || []) offer(it);
          if (slot<8 && db.recipes[id] && id!==current.id) offer(piece(id));
        }
        choices.sort((a,b)=>b.benefit-a.benefit || Number(!!b.item.source)-Number(!!a.item.source));
      }
    }
    if(owned){
      allocateOwned(rows,bag,players,save,selected,options);
      return {rows,make:{},missing:{},take:{},stones:{},stock,skipped,bonus,tabs:bag.tabs,smith:bag.smith};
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
      if (row.slot>=8 || row.locked || options.noStone?.has(row.key) || row.interim) continue;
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
    const pct=q=>Impact.percent(q,ru);
    const forecast=(metric,r)=>Impact.label(metric,ru)+' ≈ '+Impact.summary(r,ru);
    const sum=map=>Object.values(map).reduce((a,b)=>a+b,0);
    const state=states.get(container) || {scope:'all',goal:'auto',stones:'main',minGain:.1,useWorn:true,reserve:'near',
      hold:new Set(),noStone:new Set()};
    states.set(container,state);
    const labels=t(['Шлем','Оружие','Нагрудник','Кулон','Штаны','Кольцо 1','Обувь','Кольцо 2','Премиум-шлем','Брелок 1','Трофей','Брелок 2','Плащ','Кольцо чата','Табличка','Мантия','Кирка','Топор','Удочка','Сачок','Ловушка','Череп'],
      ['Helmet','Weapon','Shirt','Pendant','Pants','Ring 1','Shoes','Ring 2','Premium hat','Keychain 1','Trophy','Keychain 2','Cape','Chat ring','Nametag','Gown','Pickaxe','Axe','Rod','Net','Trap','Skull']);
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
    const name=id=>escape(id==='Blank'?t('Пусто','Empty'):itemData(id)?.[ru?'ru':'en'] || itemData(id)?.en || id || '—');
    const icon=id=>{
      const i=itemData(id)?.i;
      return i==null ? '' : `<i class="gear-icon" aria-hidden="true" style="background-size:${db.cols*36}px auto;background-position:-${i%db.cols*36}px -${Math.floor(i/db.cols)*36}px"></i>`;
    };
    const source=it=>!it.source?'':(it.source.owner<0?t('Склад','Storage'):
      escape(context.players.find(p=>p.index===it.source.owner)?.name || '#'+(it.source.owner+1)))+(it.source.worn?' · '+labels[it.source.index]:' #'+(it.source.index+1));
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
          const before=a[k]||0, after=b[k]||0, diff=after-before;
          return `<tr><td>${stat(k)}</td><td>${fmt(before)}</td><td>${fmt(after)}</td><td class="${diff>0?'ok':diff<0?'bad':''}">${signed(diff)}</td></tr>`;
        }).join('');
      }
      function showRow(row) {
        const {current,item,slot,key,benefit,stone,plan,next,future}=row;
        const hasItem=gear.has(item.id), held=state.hold.has(key);
        const conserving=row.interim && state.stones!=='off';
        const reason=row.unknown?t('Нет данных','Unknown gear'):row.locked?t('Особая вещь','Special item'):held?t('Закреплено','Pinned'):
          plan?(plan.ready?t('Скрафтить','Craft'):t('Накопить','Save up')):item.source?t('Надеть','Equip'):stone?t('Улучшить','Upgrade'):t('Оставить','Keep');
        const target=benefit>0||item.source?`<span class="gear-item"><span aria-hidden="true">→</span>${icon(item.id)}<b>${name(item.id)}</b>${context.ownedOnly?'<small>'+source(item)+'</small>':''}</span>`:'';
        const actionable=benefit>0 || item.source || stone;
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
            <span class="gear-score" title="${t('Прирост с учётом камней','Gain including stones')}">${actionable?pct(benefit+(stone?.benefit||0)):'—'}</span>
          </summary>
          <div class="gear-detail">
            <div class="row">
              ${row.locked?'':checkbox('hold',t('Оставить надетое','Keep worn item'),held,key)}
              ${!context.ownedOnly && !conserving && !item.special && !row.locked && item.slots ? checkbox('noStone',t('Сберечь камни','Skip stones'),state.noStone.has(key),key) : ''}
              ${item.source?`<b>${source(item)}</b>`:''}
              ${hasItem?`<span class="muted">${t('Свободно гнёзд','Open slots')} · ${current.slots} → ${item.slots}</span>`:''}
            </div>
            ${actionable?`<b>${forecast(row.metric,row.metric.compare([row]))}</b>`:''}
            ${benefit>0 && stone?`<span>${t("Замена без камней","Replacement without stones")} · ${pct(benefit)}</span>`:""}
            ${warning?`<strong class="bad">${warning}</strong>`:''}
            ${row.locked?`<span class="muted">${row.unknown?t('Не удалось определить предмет в этой ячейке.','No recognizable item in this slot.'):t('Автозамена особого снаряжения отключена.','Automatic replacement of special gear is off.')}</span>`:''}
            ${table?`<div class="gear-table"><table><thead><tr>${t(['Параметр','Сейчас','Итог','Δ'],['Stat','Now','Plan','Δ']).map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div>`:''}
            ${plan?line(t('Порядок крафта','Craft order'),list(plan.make))+line(t('Из запаса','From stock'),list(plan.take))+line(t('Не хватает','Missing'),list(plan.missing)):''}
            ${stone?`<div class="gear-stone-note">
              <b>${t('Шанс за попытку','Success per attempt')} ${fmt(stone.p*100,2)}% · ${t('В среднем успехов','Expected successes')} ${fmt(stone.hits,2)} / ${item.slots} · ${t('От камней','Stones')} ≈ ${pct(stone.benefit)}</b>
              <span>${t('За один успех','Per success')} · ${statEffect}</span>
              <span>${t('Общий прирост с камнями','Total gain with stones')} ≈ ${pct(benefit+stone.benefit)}</span>
            </div>`:''}
            ${conserving ? '<span class="muted">'+t('Следующий рецепт расходует эту вещь. Сохраните камни до замены.','The next upgrade would consume this piece. Save stones for its replacement.')+'</span>' : !context.ownedOnly && !stone && !row.locked && item.slots>0 && !item.special ? `<span class="muted">${t('Камни не заложены. Проверьте запас, выбранную цель и фильтр камней.','No stones allocated. Check stock, goal and stone filter.')}</span>`:''}
            ${gap ? line(t('Следующая цель','Next goal')+' · '+name(next.item.id)+' · '+fmt(next.ready*100)+'% · '+t('не хватает','missing'),list(gap)) : ''}
            ${blocked && !gap ? `<div class="muted">${t('Дальняя цель','Future goal')} · ${name(future.item.id)} · ${blocked.type==='tab'?t('Наковальня','Anvil')+' '+blocked.value:blocked.type==='smith'?t('Кузнечное дело','Smithing')+' '+blocked.value:t('Закрыт рецепт','Locked recipe')+' '+name(blocked.id)}</div>` : ''}
          </div></details>`;
      }
      function character(player) {
        const mine=rows.filter(row=>row.player.index===player.index);
        if (!mine.length) return '';
        const id='p'+player.index;
        const count=mine.filter(r=>r.benefit>0 || r.item.source || r.stone).length;
        const shown=state.onlyChanges?mine.filter(r=>r.benefit>0 || r.item.source || r.stone || r.interim || state.hold.has(r.key) || state.noStone.has(r.key)):mine;
        if(!shown.length)return '';
        const goal=(context.activityNames?.[mine[0].activity] || t('Защита','Defence'))+(mine[0].metric.training?t(" · Опыт"," · EXP"):"");
        return `<details data-id="${id}" class="gear-player" ${expanded(id)}>
          <summary><strong>${escape(player.name)}</strong><span>${escape(goal)} · ${count} / ${mine.length} ${t('слотов','slots')}</span><span class="gear-count">
            ${context.ownedOnly?'':mine.filter(r=>r.plan).length+' '+t('крафт','craft')+' · '}${mine.filter(r=>r.item.source).length} ${t('надеть','equip')}${context.ownedOnly?'':' · '+mine.filter(r=>r.stone).length+' '+t('улучшить','upgrade')}
          </span><b class="gear-result">${forecast(mine[0].metric,mine[0].metric.compare(mine))}</b></summary>${shown.map(showRow).join('')}</details>`;
      }
      container.innerHTML=`<div class="gear-wrap${context.ownedOnly?" owned-only":""}">
        <div class="box gear-config">
          <div class="row">
            ${select('scope',t('Слоты','Slots'),{all:t('Все слоты','All slots'),weapon:t('Оружие','Weapon'),armor:t('Броня','Armor'),jewelry:t('Кольца и кулон','Rings & pendant')})}
            ${select('goal',t('Приоритет вещей','Gear objective'),{auto:t('По занятию','By activity'),fight:t('Урон','Damage'),afkrate:t('Процент АФК-боя','Fight AFK rate'),defence:t('Защита','Defence'),drop:t('Добыча','Drops'),accuracy:t('Меткость','Accuracy')})}
            ${select('stones',t('Камни улучшения','Upgrade stones'),{main:t('С основным статом','Main stat only'),safe:t('Все без потери гнезда','All safe stones'),off:t('Не тратить','Save all')})}
            ${select('reserve',t('Беречь камни до замены','Save stones until upgrade'),{near:t('Если собрано ≥80%','When ≥80% ready'),all:t('Всегда в цепочке','Always in chains'),off:t('Не откладывать','Use now')})}
            ${select('minGain',t('Мин. прирост за замену','Min. replacement gain'),{0:'> 0%',0.1:'0.1%',0.5:'0.5%','1.0':'1%','5.0':'5%'})}
          </div>
          <div class="row">
            ${checkbox('target',t('Показать план с дефицитом','Include missing materials'),state.target)}
            ${checkbox('useWorn',t('Расходовать заменяемую вещь в рецепте','Use replaced item in recipe'),state.useWorn)}
            ${checkbox('replaceSpecial',t('Разрешить замену Tempest и Arcane','Allow replacing Tempest & Arcane'),state.replaceSpecial)}
          </div>
          <details data-id="explain" ${expanded('explain')}><summary>${t('Расчёт и ограничения','Calculation & limits')}</summary>
          <p>${t('Для боя считаем максимальный урон обычного удара, для профессий — эффективность или опыт. На второй странице экипировки подбираются доступные вещи из сундука и сумок. Каждая строка сравнивает одну замену с текущим снаряжением. В итогах пересчитывается весь комплект. Случайные бонусы кузнеца, время между атаками и DPS не учитываются.',
            'Combat uses maximum normal hit damage, professions use efficiency or EXP. Second-page equipment comes from storage and bags. Each slot compares one change against current gear. The full loadout is recalculated together. Random smith bonuses, attack timing and DPS are excluded.')}</p>
          <p>${t('Сначала выбираются слоты с наибольшим доступным приростом. Запасы склада и сумок общие. Улучшенные вещи в запасе можно надеть, но они не идут в рецепты. План с дефицитом ограничен открытыми рецептами и уровнем кузнеца. Пустые слоты игнорируют порог. Глобальный максимум не гарантирован.',
            'The largest available upgrades get priority. Storage and bags are shared. Modified spare items can be worn but are excluded as ingredients. Deficit mode still requires unlocked recipes and sufficient Smithing. Empty slots ignore the threshold. This greedy plan can miss a better combination.')}</p>
          <p>${t('Камни стоит приберечь, если следующий рецепт расходует вещь и для него собрано ≥80% каждого материала. Камни распределяются по уровню конечной вещи, по одному виду на слот, отдельно от оценки замены. Расход ограничен запасом и округлённым вверх средним числом попыток до заполнения. Остановитесь, когда гнёзда закончатся. Камни с риском потери гнезда, Mystery, Tempest и премиум исключены. При неудаче тратится камень, гнездо сохраняется. Применяйте камень персонажем, который носит вещь, для получения его основного стата. Для Gambit проверен порог базовых очков без множителей.',
            'Save stones when the next recipe consumes the item and you own ≥80% of each ingredient. Stone budgets prioritize higher-level final items, one type per piece, separately from replacements. Attempts are capped by stock and the rounded-up mean to fill all slots. Stop when full. Slot-loss, Mystery, Tempest and premium stones are excluded. Failure consumes the stone and leaves the slot open. Apply on the wearer for their main stat. Gambit uses base points without multipliers.')}</p>
          <div class="row"><span>${t('Гильдия','Guild')} +${fmt(bonus.guild,2)}%</span>${checkbox('gambit',t('Бонус Gambit +20%','Gambit reward +20%'),bonus.gambit)}</div>
          </details>
        </div>
        ${skipped.length ? `<div class="muted">${t('Обычное снаряжение недоступно для подземелий или при неполных данных','Normal gear is unavailable for dungeons or incomplete profiles')} · ${skipped.map(p=>escape(p.name)).join(', ')}</div>` : ''}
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
      if(!context.ownedOnly)window.GearTransfer?.mount(container,context,result);
      if(context.ownedOnly)for(const key of ["stones","reserve","target","useWorn"]){
        container.querySelector('[data-setting="'+key+'"]')?.closest("label")?.setAttribute("hidden","");
      }
      context.onGear?.(result);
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
  return {career,kinds,secondPage,arr,read,render,optimize,expectedHits,chanceBonus,piece,inventory,recipe,settings:el=>states.get(el)};
});
