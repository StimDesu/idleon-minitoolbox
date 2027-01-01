// Character skill efficiency. Only stats, gear, cards and sets change during a search.
// Compute save-wide bonuses once per character/activity, never once per candidate.
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports)
    module.exports = factory(require("./skills-data.js"), require("./base.js"), require("./cards-data.js"));
  else root.Skills = factory(SKILLS_DATA, CharacterBase, CardsCatalog);
})(globalThis, (data, baseData, catalog) => {
  "use strict";
  const {GM,f5}=baseData;
  const skills = {
    mining: 1, chopping: 3, fishing: 4, catching: 6, trapping: 7, worship: 9,
    cooking: 10, lab: 12, divinity: 14, spelunking: 19
  };
  const slotFor = {1: 0, 3: 1, 4: 2, 6: 3, 7: 4, 9: 5};
  const cardsById = new Map(catalog.groups.flatMap(g => g.cards.map(c => [c.id, c])));
  const num = v => Number.isFinite(+v) ? +v : 0;
  const pct = value => 1 + value / 100;
  const parse = v => {
    if (typeof v === "string" && /^\s*[{[]/.test(v)) {
      try { return JSON.parse(v); } catch {}
    }
    return v;
  };

  function prepare(save, player, activity, base) {
    if (!Object.hasOwn(skills, activity)) return null;
    const id = skills[activity], index = player.index;
    const M = base.model || {}, src = parse(save?.data) || save || {}, cache = new Map();
    function read(key, ...indices) {
      if (!cache.has(key)) cache.set(key, parse(src[key]));
      return indices.reduce((row, i) => parse(row?.[i]), cache.get(key));
    }
    const n = (...keys) => num(read(...keys));
    const lv = n("Lv0_" + index, id), opt = i => n("OptLacc", i);
    const bonus = (key, ...args) => num(M[key]?.(...args));
    const bubble = key => bonus("bubble", key), vial = key => bonus("vial", key);
    const box = key => bonus("box", key), stamp = key => bonus("stamp", key);
    const sign = key => bonus("sign", key), ach = key => bonus("ach", key);
    const tal = (i, which = 1) => {
      if (base.talents?.[i] == null) return bonus("tal", which, i);
      const level = num(base.talents[i]), curve = GM.tal[i], start = which === 2 ? 3 : 0;
      return level > 0 && curve ? f5(curve[start+2], curve[start], curve[start+1], level) : 0;
    };
    const totalLv = Array(20).fill(0);
    for (let i = 0; i < 32 && read("Lv0_" + i); i++)
      for (let s = 1; s < totalLv.length; s++) totalLv[s] += n("Lv0_" + i, s);
    const hasMastery = n("Rift", 0) >= 15;
    // Divinity's AFK rate is always 100%. Optimize the meditation style's
    // DivPerHr_EXP with the expected double-EXP roll at claim instead.
    if(activity==="divinity"){
      const style=[1,2,1,1,7,3,8,10][n("Divinity",index)] || 1;
      const linked=bonus("comp",0)===1 || Array.from({length:12},(_,i)=>n("Divinity",i+12)).includes(6);
      const fixed=style*(1+n("GemItemsPurchased",130)/4)*pct(150*n("Spelunk",18,15))
        *pct(75*n("Spelunk",18,20))*pct(bonus("merit",10))*pct(10*opt(427))*pct(50*opt(618))*(1+bonus("comp",32))*(linked?2:1)
        *pct(bonus("getbonus2",506))*(1+bonus("comp",16));
      const normal=10*Math.max(0,n("Divinity",25)-10)+box("22c")+bonus("sigil",22)
        +6*bonus("cardLv","w5a5")+stamp("DivineExp")+bubble("M3ACTIVE")+bonus("statue",23)
        +bonus("meal","DivExp")+vial("DivXP")+tal(464)+10*n("TaskZZ2",4,4)
        +(hasMastery && totalLv[14]>=150?25:0)+sign("62")+bonus("guild",14)
        +bonus("arcade",37)+bonus("set","MAGMA_SET")+bonus("vault",72);
      const double=bubble("DubEXP")+bonus("bribe",7)+bonus("guild",15)+box("14a")+15*bonus("superBit",10);
      return {offset:0,evaluate:s=>fixed*pct(normal+num(s.gear["%_DIVINITY_EXP"]))*pct(num(s.sets[10]))
        *(1+Math.ceil(Math.min(90,double+Math.min(20,num(s.cards[47]))))/101)};
    }
    const rift = hasMastery && totalLv[id] >= 200 ? 10 : 0;
    const masteryEff = 7 + (hasMastery ? 5 * totalLv.filter((v, i) =>
      i <= 18 && ![1,3,4,6,7,9].includes(i) && v >= 500).length : 0);
    const ruby = String(read("OptLacc",155) || "").split(",");
    const six = String(read("OptLacc",603) || "").split(",");
    function passive(key) {
      const owned = n("Cards0", key), card = cardsById.get(key);
      if (six.includes(key)) return 7;
      let rank = owned > 0 ? 1 : 0;
      const cap = 4 + (n("Rift", 0) >= 45) + (n("Spelunk",0,2) >= 1);
      const steps = [1, 2, 3, 5, 22, 123];
      for (let i = 0; card && i < cap; i++)
        if (owned > card.req * steps[i] ** 2) rank = i + 2;
      return ruby.includes(key) ? Math.max(6, rank) : rank;
    }
    // SkillStats("AllEfficiencies"). Keep independent percent groups separate.
    const allGear = bonus("fam",42) + vial("6SkillEff") + 30 * n("Sailing",3,15)
      + Math.min(.1 * bonus("quests"), tal(617));
    const allCard = bonus("comp",5);
    let prayer = bonus("prayer",1,0);
    const prayers = Object.values(read("Prayers_" + index) || {});
    if (prayers.length && prayers.every(x => +x === -1) && (bonus("superBit",9) || bonus("superBit",39))) {
      const scale = .2 * (bonus("superBit",9) + bonus("superBit",39) + bonus("superBit",53));
      prayer = Math.round(30 * Math.max(1,1+(n("PrayOwned",1)-1)/10) * scale);
    }
    const allSet = bonus("guild",6) + prayer;
    const world=M.world, gem=world?.lab.gems, hole=i=>n("Holes",13,i)>0;
    const layers=hole(49)?15*(n("Holes",11,1)+n("Holes",11,3)*hole(50)
      +n("Holes",11,5)*hole(79)+n("Holes",11,7)*hole(98)):0;
    const account=world?world.palette(10)+world.friends[2]+world.tome.skill+layers:0;
    const allFixed = pct(bonus("meal","Seff") + tal(646) + bonus("chipVal","toteff")
      + 3 * passive("Crystal4") + masteryEff + opt(422) + opt(180)*(world?.shimmer??1) + account)
      * pct(bonus("win",14)) * Math.max(.01, pct(-bonus("buff",40,2)-bonus("prayer",17,1)));
    const allFlat = stamp("BaseAllEff") + box("20b") + bonus("chipVal","eff") + tal(636) + num(gem?.[12]) + num(world?.shiny[22]);
    const blessing = data.blessing * n("Divinity",30);
    const blessingRate = ((bubble("MinEff") + bubble("ChopEff")) / 100) ** 2;
    const maestro = bonus("maestro",43,id-1);
    // Tool slot power has its own multipliers. A combat weapon's WP never enters this term.
    const slot = slotFor[id];
    let power = 0, powerScale=0;
    if (slot != null) {
      const tool = read("EquipOrder_" + index,1,slot);
      const wp = num(data.tools[tool]) + n("EMm1_" + index,slot,"Weapon_Power");
      const color = ["W","M","W","A","A","M"][slot];
      const levels = Math.max(1, Math.floor((n("Lv0_" + index,0)-500)/10));
      powerScale = pct(bubble("Tool"+color)) * (id === 1 ? pct(tal(103)*lv/10) : 1);
      power = wp * powerScale
        + (id === 4 || id === 6 ? 3 : 4) + bonus("statue",[2,6,8,9,15,16][slot])
        + bubble(color+"2") + levels * bubble(color === "A" ? "A8" : color+"7");
      if (id === 4) {
        power += Math.min(n("FamValMinigameHiscores",1), tal(116,2));
        for (let i = 0; i < 2; i++) power += num(data.fish[i][n("PVFishingToolkit_" + index,i)]);
      }
    }
    const q = Math.max(0,power) ** 1.3, catchPower=id===6?5*ach(74):0;
    const str = pct(tal(142)), agi = pct(tal(367)), wis = pct(tal(532));
    const level = pct(lv/2);
    function storage(talent, item) {
      const atom = item === "Leaf1" ? 0 : data.atom * n("Atoms",1);
      let count = 0;
      for (const [k,v] of Object.entries(read("ChestOrder") || {}))
        if (v === item) count += n("ChestQuantity",k);
      return pct(tal(talent) * (atom + Math.log(Math.max(1,count))/2.30259));
    }
    function goldenFood(effect) {
      const food = bonus("gfood",effect), multi = bonus("gfoodMult");
      const worn = num(base.gear?.["%_GOLD_FOOD_EFFECT"]);
      const slope = multi ? food / multi * pct(bonus("set","SECRET_SET") + 50*bonus("comp",174)) / 100 : 0;
      return g => pct(food + slope * (g("%_GOLD_FOOD_EFFECT") - worn));
    }
    let calculate, offset = 0, mining, chowBonus=0;
    switch (activity) {
      case "mining": {
        offset = 12;
        const fund = [0,0,0];
        data.fund.forEach(([kind,value],i) => {
          if (kind < 3 && n("ResFund",0,i) === 1) fund[kind] += value;
        });
        const ores = [1,3,6,7,11,13].reduce((a,i) => {
          const key = "Ore" + i;
          return a * pct(num(cardsById.get(key)?.value) * passive(key));
        },1);
        const plush=new Map();
        for(const row of world?.list("DailyGiftPlush")||[]){
          for(let index=0;index<84 && row?.[index]!=null;index+=3){
            const key=+row[index];
            if(key>=0)plush.set(key,Math.max(plush.get(key)??-1,num(row[index+1])));
          }
        }
        // Permanent plush bonuses stack by unlocked tier. Daily gains are already in DailyGift.
        const gifts=data.plush.reduce((s,[key,rank,value])=>s+(plush.get(key)>=rank?value:0),n("DailyGift",0,0));
        const munch=[1,3,5,6].reduce((x,i)=>x*pct(data.ore[i]*n("Research",20,5*i)),1);
        mining={gifts:pct(gifts),munch,event:1+(world?.event(68)??0),ores};
        const flat = q + stamp("BaseMinEff") + fund[0];
        const gear = tal(85) + rift + bonus("set","COPPER_SET") + fund[1];
        const cards = sign("MiningEff") + vial("MinEff") + bonus("monument",0,0);
        const food = goldenFood("MiningEff");
        const mult = level * pct(box("MinEffPct") + maestro) * pct(power) * pct(fund[2]) * ores
          * mining.munch * mining.gifts * mining.event
          * pct(bonus("arcade",75)) * pct(bubble("MinEff")) * storage(101,"Copper");
        calculate = (s,a,w,b,all,g,c) => offset + (flat + b + (s+1)**.6*str)
          * (1 + (s/100)**.35*str) * mult * all * food(g) * pct(gear + g("%_MINING_EFFICINCY"))
          * pct(cards + c(24)) * pct(g("%_MINING_EFF_MULTI")) * pct(g("%_EXTRA_MINING_EFF"));
        break;
      }
      case "chopping": {
        offset = 8;
        const flat = q + stamp("BaseChopEff"), axe = pct(tal(462));
        const gear = tal(445) + rift + bonus("set","COPPER_SET");
        const cards = vial("ChopEff") + 10 * ach(352);
        const mult = level * pct(box("ChopEffPct") + maestro + sign("ChopEff"))
          * pct(bubble("ChopEff") + bonus("monument",2,0)) * pct(power) * storage(461,"Leaf1");
        calculate = (s,a,w,b,all,g,c) => offset + (flat + b + ((w+2)*axe*wis)**.6)
          * (1 + (w*axe/100)**.35*wis) * mult * all * pct(gear + g("%_CHOP_EFFICIENCY")) * pct(cards + c(27));
        break;
      }
      case "fishing": {
        const flat = stamp("BaseFishEff");
        const roo = bonus("roo",0);
        const scale = pct(tal(142) + rift + bonus("set","PLATINUM_SET") + 15*bonus("bribe",29) + stamp("FishEffPerLv")*lv);
        const cards = vial("FishEff") + roo, food = goldenFood("FishingEff");
        const mult = level * pct(box("FishEffPct") + maestro) * pct(tal(85)) * pct(sign("FishEff"));
        calculate = (s,a,w,b,all,g,c,rodPower=power) => (flat + Math.max(0,rodPower)**1.3 + b + s**.6*str) * (1 + (s/100)**.35*scale) * pct(rodPower)
          * mult * all * food(g) * pct(cards + c(30) + g("%_FISHIN_EFFICINCY"));
        break;
      }
      case "catching": {
        const flat = q + stamp("BaseCatchEff"), net = pct(tal(296));
        const cards = vial("CatchEff") + bonus("monument",1,0) + rift + bonus("set","PLATINUM_SET") + 10*ach(351);
        const mult = level * pct(box("CatchEffPct") + maestro + sign("CatchingEff"))
          * storage(295,"OakTree") * pct(power + catchPower) * pct(tal(263));
        calculate = (s,a,w,b,all,g,c) => (flat + b + (a*net)**.6*agi) * (1 + (a*net/100)**.35*agi)
          * mult * all * pct(cards + c(32) + g("%_CATCH_EFFICINCY"));
        break;
      }
      case "trapping": {
        const flat = q + stamp("TrappingEff");
        const cards = tal(263) + sign("TrapEff") + box("16a") + (opt(99)>=50 ? 5 : 0) + (opt(99)>=175 ? 5 : 0);
        const mult = pct(bubble("TrapACTIVE") + rift) * storage(311,"Critter1");
        const inside = pct(lv) * pct(maestro);
        calculate = (s,a,w,b,all,g,c) => (10 + (flat + b + (a+1)**.6*agi)*inside*all) * mult * pct(cards + c(57));
        break;
      }
      case "worship": {
        offset = 10;
        const flat = q + stamp("WorshipEff");
        const mult = level * pct(tal(445)*rift + box("18a") + maestro + sign("WorshEff")) * storage(476,"Soul1");
        calculate = (s,a,w,b,all) => offset + (flat + b + (w+1)**.6*wis) * mult * all;
        break;
      }
      case "cooking": {
        const chow = Object.entries(data.maps).filter(([map,kills]) =>
          read("KLA_" + index,map,0)!=null && kills - n("KLA_" + index,map,0) >= 1e6).length;
        chowBonus = tal(146) * Math.min(chow,tal(146,2));
        const skill = chowBonus + tal(85);
        const flat = 250 + stamp("CookingEff") + rift + box("19a");
        calculate = (s,a,w,b,all,g) => (flat + b + s**.6*str + g("_COOKING_EFFICNCY"))
          * pct(skill + g("%_COOKING_EFFICNCY")) * all;
        break;
      }
      case "lab": {
        const flat = 200 + box("15a"), scale = pct(tal(445)), skill = tal(538) + rift;
        calculate = (s,a,w,b,all,g) => (flat + b + w**.6*wis + g("_LAB_EFFICIENCY"))
          * pct(skill + g("%_LAB_EFFICIENCY")) * scale * all;
        break;
      }
      case "spelunking": {
        const artifact = pct(30*n("Sailing",3,35));
        const chapter = i => n("Spelunk",8,i);
        const depths = Object.values(read("Spelunk",47) || {}).reduce((v,x) => v+num(x),0);
        const skill = stamp("spelunkeff") + vial("7spelunkeff") + bubble("A11");
        const mult = (10 + artifact * (5*chapter(0) + 10*chapter(4))) * pct(3*rift)
          * pct(n("Spelunk",5,56)*pct(5*depths)) * pct(artifact*1000*chapter(1)/(1000+chapter(1)))
          * Math.max(1,bonus("getbonus2",237));
        calculate = (s,a,w,b,all,g,c) => mult * Math.max(1,1+(all-1)/20) * pct(skill+c(98));
        break;
      }
    }
    function allEfficiency(state){
      return allFixed * pct(allGear + num(state.gear?.["%_SKILL_EFFICIENCY"])) *
        pct(allCard + num(state.cards?.[84])) * pct(allSet + num(state.sets?.[2]));
    }
    function evaluate(state) {
      const g = key => num(state.gear?.[key]), c = key => num(state.cards?.[key]);
      const s = Math.max(0,num(state.stats?.STR)), a = Math.max(0,num(state.stats?.AGI)), w = Math.max(0,num(state.stats?.WIS));
      const all = allEfficiency(state);
      // Goharut's flat blessing varies with total efficiency and the mean of STR, AGI and WIS.
      const rating = Math.max(1,all + blessingRate + Math.sqrt((s+a+w)/3)/7);
      const flat = allFlat + blessing * Math.min(1.8,Math.max(.1,4*((rating+1e4)/(1000*(rating+1)))**2));
      const changed=power+num(state.toolDelta)*powerScale;
      if(id===4)return calculate(s,a,w,flat,all,g,c,state.fishingPower??changed);
      if(!state.toolDelta||slot==null)return calculate(s,a,w,flat,all,g,c);
      const value=calculate(s,a,w,flat+Math.max(0,changed)**1.3-q,all,g,c);
      if(id===7||id===9)return value;
      return offset+(value-offset)*pct(changed+catchPower)/pct(power+catchPower);
    }
    return {evaluate, offset, power, chow:chowBonus, explain:state=>({all:allEfficiency(state),power,mining})};
  }
  return {prepare};
});
