// Pets[0..26] is the fence. Negative keys address PetsStored independently.
const PetBook=(()=>{
  function list(v){
    if(Array.isArray(v)) return v;
    if(!v || typeof v!=="object") return [];
    const size=Number(v.length)||Object.keys(v).reduce((n,k)=>Math.max(n,(+k||0)+1),0);
    return Array.from({length:Math.min(size,2000)},(_,i)=>v[i]);
  }
  function read(raw,stock,data,parse){
    const rows=k=>list(raw(k)).map(x=>list(parse(x)));
    const pets=rows("Pets"),stored=rows("PetsStored"),territory=rows("Territory");
    const ola=raw("OptLacc")||[], gems=raw("GemItemsPurchased")||[], upgrades=rows("Breeding")[2];
    const unlocked=rows("Breeding")[1]||[];
    const capacity=upgrades?Math.min(27,Math.round(5+(+upgrades[4]||0)+2*(+gems[125]||0))):null;
    const wave=ola[89]==null?null:Math.max(0,+ola[89]||0);
    const count=Math.min(data.enemies.length,Math.max(stock.filter(n=>n>=0).length,+ola[85]||0));
    const pet=(x,key)=>{
      const [id,g,v,hue]=x||[];
      return id && id!=="none" ? {key,id:String(id),g:data.genes[+g]?+g:-1,v:+v||0,hue:+hue||0}:null;
    };
    const bank=stored.map((x,j)=>pet(x,-1-j));
    const yard=Array.from({length:27},(_,j)=>pet(pets[j],j));
    yard.length=Math.max(capacity||0,yard.findLastIndex(Boolean)+1);
    const maps=Array.from({length:count},(_,i)=>Array.from({length:4},(_,j)=>{
      const k=27+i*4+j;
      return pet(pets[k],k);
    }));
    return {unlocked,pets,stored,bank,yard,maps,capacity,wave,territory,count,known:ola[85]!=null||stock.some(n=>n>=0)};
  }
  function requirement(base,filled,row){
    const mono=row.filter(p=>p?.g===16).length;
    return (base+filled)*(1+.02/(1+mono/5))**filled;
  }
  // Prefer one pet per role, then fill remaining slots by raw power.
  function team(pool,size,arena){
    const available=pool.filter(p=>p && p.g>=0 && p.g!==4 && p.g!==5 && p.v>0).sort((a,b)=>b.v-a.v);
    const picks=[];
    const roles=[
      [11,32,31,7,8,6,0,10,12,30,28],
      [33,1,19,23,24],
      arena?[18,22,3,16]:[22,16,3,18],
      [1,22,16,18,3],
      arena?[21,16,22,3]:[16,12,17,21],
      [22,3,18,21,12]
    ];
    for(const genes of roles.slice(0,size)){
      for(const g of genes){
        const p=available.find(x=>x.g===g);
        if(p){picks.push(p);available.splice(available.indexOf(p),1);break}
      }
    }
    return picks.concat(available.slice(0,size-picks.length));
  }
  // Back to front. Short lineups are stepping stones to the six-slot builds.
  function targets(size,arena){
    const small={2:[7,1],3:[11,22,1]};
    if(small[size])return small[size];
    const builds=arena?
      {4:[21,11,22,33],5:[11,18,22,1,33],6:[11,18,22,21,1,33]}:
      {4:[11,22,1,33],5:[16,11,22,1,33],6:[21,16,11,22,1,22]};
    return builds[size];
  }
  function needs(size,arena,owned,available){
    const genes=targets(size,arena);
    return [...new Set(genes)].map(g=>{
      const count=arr=>arr.filter(p=>p?.g===g).length;
      const need=genes.filter(x=>x===g).length;
      return {g,need,missing:Math.max(0,need-count(owned)),free:count(available)};
    });
  }
  return {list,read,requirement,team,targets,needs};
})();
if(typeof module!=="undefined") module.exports=PetBook;
