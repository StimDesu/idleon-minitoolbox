const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = vm.runInNewContext(fs.readFileSync(require.resolve('../web.js'),'utf8')+
  '\n({overlayPlan,labOverlayCode,cogOverlayCode})', {btoa,TextEncoder});

test('Lab exports only placement data',()=>{
  const plan=api.overlayPlan({positions:[{characterId:0,x:20,y:31}]},
    [{name:'A',current:{x:1.9,y:2.1},equipment:['unused']}]);
  assert.deepEqual(JSON.parse(JSON.stringify(plan)),{format:'idleon-lab-route-v1',
    steps:[{slot:1,name:'A',start:[2,2],end:[20,31]}]});
});

test('Cogs uses a board buffer across pages and excludes player names',()=>{
  const code=api.cogOverlayCode({cogs:{
    2:{icon:{path:'icons/cogs/Cog_Nooby.png'}},
    108:{icon:{path:'icons/cogs/Cog_Nooby.png'}},
    109:{icon:{type:'hat'},name:'PrivateName',isPlayer:true}
  }},[{keyFrom:108,keyTo:123}]);
  assert.ok(code.startsWith('COG1.'));
  const payload=atob(code.slice(5));
  assert.ok(!payload.includes('PrivateName'));
  assert.deepEqual(JSON.parse(payload)[2],[[108,2],[123,2],[108,2]]);
});

test('Players use anonymous stable ranks across moves',()=>{
  const inventory={cogs:{0:{isPlayer:true,icon:{type:'head'}},1:{isPlayer:true,icon:{type:'hat'}}}};
  const code=api.cogOverlayCode(inventory,[{keyFrom:0,keyTo:1}],{CogO:['Player_Zed','Player_Anna']});
  const data=atob(code.slice(5));
  assert.ok(!data.includes('Zed')&&!data.includes('Anna'));
  assert.deepEqual(JSON.parse(data)[3],{0:[2,0,0],1:[1,0,0]});
});

test('LAB1 encodes the JSON route as UTF-8 including non-Latin names',()=>{
  const route={positions:[{characterId:0,x:91,y:120}]};
  const players=[{name:'Маг ⭐',equipment:['unused']}];
  const code=api.labOverlayCode(route,players);
  assert.match(code,/^LAB1[.]/);
  assert.equal(Buffer.from(code.slice(5),'base64').toString('utf8'),JSON.stringify(api.overlayPlan(route,players)));
});

test('export checks current player positions when choosing a buffer',()=>{
  const cog={icon:{path:'icons/cogs/Cog_Nooby.png'}};
  const inv={cogs:{0:cog,1:{isPlayer:true},108:cog,123:cog}};
  const step={keyFrom:1,keyTo:0};
  const code=api.cogOverlayCode(inv,[step,{keyFrom:108,keyTo:123}]);
  assert.deepEqual(JSON.parse(atob(code.slice(5)))[2],[[1,0],[108,1],[123,1],[108,1]]);
  assert.throws(()=>api.cogOverlayCode(inv,[step,{keyFrom:0,keyTo:108}]),/player/);
});
