// Save readers shared by the home dashboard and character tools. No persistence of raw data.
const ToolboxProfile = (() => {
  function decode(value) {
    for (let i=0; i<2 && typeof value==="string"; i++){
      try { value=JSON.parse(value) } catch { break }
    }
    return value;
  }
  function parse(value){
    const wrapper=decode(value);
    const inner=decode(wrapper?.data);
    const save=inner && typeof inner==="object" && !wrapper.Lv0_0 ? {...inner} : wrapper;
    if (!save || typeof save!=="object" || Array.isArray(save)) throw Error("invalid");
    if (save!==wrapper && !save.playerNames) save.playerNames=wrapper.playerNames || wrapper.charNames || wrapper.CharacterNames;
    return save;
  }
  function names(save){
    const roster=decode(save.playerNames || save.charNames || save.CharacterNames);
    if (!roster || typeof roster!=="object") return [];
    return Object.keys(roster).some(key=>/^\d+$/.test(key)) ? roster : Object.values(roster);
  }
  function players(save,lang){
    const roster=names(save), result=[];
    for (let i=0;i<30;i++){
      const levels=decode(save["Lv0_"+i]);
      if (!levels || typeof levels!=="object") continue;
      const name=typeof roster[i]==="string" && roster[i].trim() || (lang==="ru"?"Персонаж ":"Player ")+(i+1);
      const classId=Number(save["CharacterClass_"+i])||0;
      result.push({index:i,name,classId,level:Number(levels[0])||0,equipment:decode(save["EquipOrder_"+i])});
    }
    return result;
  }
  // Separate preferences by first character, without putting roster names in storage keys.
  // With no identity the caller keeps changes in memory for this session only.
  function key(save,nickname){
    const first=names(save)[0] || nickname;
    if(typeof first!=="string" || !first.trim())return null;
    let h=2166136261;
    for(const c of first.trim().toLowerCase()) h=Math.imul(h^c.codePointAt(0),16777619);
    return (h>>>0).toString(36);
  }
  async function fetchProfile(name,signal){
    if (!/^[a-zA-Z0-9_-]{2,30}$/.test(name)) throw Error("nickname");
    const result=await fetch("https://cdn.idleonefficiency.com/profiles/"+encodeURIComponent(name.toLowerCase())+".json?t="+Date.now(),{cache:"no-store",signal,credentials:"omit"});
    if (!result.ok) throw Error("profile");
    return parse(await result.text());
  }
  return {decode,parse,players,key,fetchProfile};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=ToolboxProfile;
