from pathlib import Path
import json
root=Path(__file__).parent
def read(f):return (root.parent/f).read_text('utf-8-sig')
def data(f):return json.loads(read(f+'/src/data.json'))
d=data('account')
d['stars']=json.loads(read('stars/src/stars.json'))
d['excluded']=data('library')['excluded']
d['master']=data('masterclass')
for k in ('classes','pristine','summon'):d[k]=d['master'][k]
d['sea']=data('sailing')
c=data('cooking')
d['food']={k:c[k] for k in ('arenaWaves','meals','calc','jewels','triagulon','spices','causticolumn')}
d['territories']=json.loads(read('cooking/src/pets.json'))['territories']
# Embed the same save parser, multipliers and prices as the kitchen planner.
source=read('cooking/src/template.html')
def part(a,b):return source[source.index(a):source.index(b,source.index(a))]
kitchen='''function kitchenModel(text,D){
const NM=D.meals.length,NK=10,big=String,charSel=()=>0;
'''+part('const asArr =','\n')+'\n'+part('function addInv(','function kFireParts(')+part('function upgCost(','const cookKitchens')+'''
const acct=parseSave(text);
return {acct,upgCost,speed:k=>kSpeed(k,acct.lv,acct.qty),cabbage:(catSums(acct.lv).KitchenEff||0)/100};
}'''
core='\n'.join(read(x+'/src/core.js') for x in ('library','masterclass','sailing'))
core+='\n'+read('cooking/src/pets.js')+'\n'+read('cooking/src/optimizer.js')+'\n'+kitchen+'\n'+read('account/src/core.js')+'\n'+read('shared/talent-budget.js')+'\n'+read('account/src/builds.js')+'\n'+read('account/src/cards.js')+'\n'+read('account/src/signs.js')
page=read('account/src/template.html').replace('__DATA__',json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')).replace('__CORE__',core).replace('__APP__',read('account/src/build-view.js')+'\n'+read('account/src/app.js'))
(root/'index.html').write_text(page,'utf8')
