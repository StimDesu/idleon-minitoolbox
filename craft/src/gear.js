// Compact optimizer requests are keyed by player and slot. The anvil's
// editable cp-plan is intentionally independent of these saved intentions.
const CraftGear=(()=>{
  const kinds=["aHelmet","aWeapon","aShirt","aPendant","aPants","aRing","aShoes","aRing"];
  const add=(map,id)=>map[id]=(map[id]||0)+1;

  function merge(previous,incoming,recipes,items){
    const slots=new Map();
    for(const entry of [...previous,...incoming]){
      if(!entry)continue;
      const {player,slot,craft,wear,reserved}=entry;
      if(!Number.isInteger(player)||player<0||player>=30 || !Number.isInteger(slot)||!kinds[slot])continue;
      const key=player+"-"+slot;
      const fits=id=>typeof id==="string" && Object.hasOwn(items,id) && items[id].g===kinds[slot];
      if(craft && fits(craft) && Object.hasOwn(recipes,craft)){
        slots.set(key,{player,slot,craft,wear:fits(wear)?wear:null});
      }else if(reserved && fits(reserved)) slots.set(key,{player,slot,reserved});
      else if(!craft && !reserved)slots.delete(key);
    }
    return [...slots.values()];
  }

  // Match the gear planner: modified, premium and special spares can never
  // become recipe ingredients. Worn items are credited only when explicitly
  // requested and still equipped on the original character in the same slot.
  function safeParts(order,qty,mods,items,out){
    if(!order || !qty)return;
    for(const i of Object.keys(order)){
      const id=order[i];
      if(!/^\d+$/.test(i) || !(qty[i]>0) || !kinds.includes(items[id]?.g) || /Tempest|WandsArc|RingsArc/.test(id))continue;
      let mod=mods?.[i];
      if(typeof mod==="string"){try{mod=JSON.parse(mod)}catch{continue}}
      if(!Object.values(mod||{}).some(v=>Number.isFinite(+v)&&+v!==0)) add(out,id);
    }
  }

  function budget(slots,account,own,includeInventory,items){
    const groups=new Map(), reserved={}, worn={};
    let done=0,changed=0,total=0;
    for(const entry of slots){
      const {player,slot,craft,wear}=entry;
      const current=account?.chars.find(c=>c.index===player)?.equipped?.[slot];
      if(entry.reserved){
        if(current!==entry.reserved)add(reserved,entry.reserved);
        continue;
      }
      if(current===craft){done++;continue}
      if(!groups.has(craft))groups.set(craft,[]);
      groups.get(craft).push(entry);
      total++;
      if(wear){
        if(current===wear)add(worn,wear);
        else changed++;
      }
    }
    const stock={...own};
    if(total){
      for(const id of Object.keys(stock)){
        if(!kinds.includes(items[id]?.g))continue;
        const safe=(account?.parts[id]||0)+(includeInventory?account?.invParts[id]||0:0);
        stock[id]=Math.max(0,Math.min(stock[id],safe)-(reserved[id]||0));
      }
      for(const [id,q] of Object.entries(worn))stock[id]=(stock[id]||0)+q;
    }
    return {groups,stock,done,changed,total,worn};
  }
  return {merge,safeParts,budget};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=CraftGear;
