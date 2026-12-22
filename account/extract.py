"""Run with the IdleOn installation path and sibling RU translation checkout."""
from pathlib import Path
import sys,json,re
from PIL import Image
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'shared'))
from gamecode import Assets,literal,read_game
import items
s,p=read_game(sys.argv[1])
a=Assets(s,p)
it=items.parse(s)
ru=json.loads((root.parents[1]/'IdleOn-Rusificator/translation/lists.json').read_text('utf8'))
names=literal(s,'TalentIconNames')
desc=literal(s,'TalentDescriptions')
def clean(v):
    return v.replace('_',' ').replace('|',' ').replace('@',' ').strip()
def img(k):
    return a.image('assets/data/'+k+'.png')
data=dict(order=literal(s,'TalentOrder'),talents={},bubbles=[],stamps=[],icons={})
r=literal(s,'RANDOlist')
data['shinySigns']=float(r[92][3])
data['shiny']=[[int(r[90][int(x[5])]) for x in world] for world in literal(s,'PetStats')[:4]]
# Only talents with an attack definition can be assigned to the bar.
moves=dict(re.findall(r'\.addAtkMoveDef\("([^"]+)",\{([^}]+)\}',s))
data['moves']={}
for i,name in enumerate(names[:659]):
    if name not in moves or i not in data['order']:continue
    values=dict(pair.split(':') for pair in moves[name].split(','))
    data['moves'][i]=[float(values[k]) for k in ('AFKactivity','D','K')]
sprites=[]
def add(key,im):
    data['icons'][key]=len(sprites)
    sprites.append(im)
for i,n in enumerate(names[:659]):
    if not clean(n):continue
    text=desc[i][0][0]
    data['talents'][i]=[clean(n).title(),clean(text),desc[i][1],clean(ru.get(n,'')).capitalize(),clean(ru.get(text,''))]
    add(i,img('UISkillIcon'+str(i)))
for i in [*range(1,5),7,8,9,10,12,14,16,19,20,21,22,25,29,31,32,33,34,36,40]:
    add('c'+str(i),img('ClassIcons'+str(i)))
for i in [4,5]:
    add('tab'+str(i),img('TalentPoint'+str(i)))
for i in [13,14,15,16,17,20]:
    key='StampC'+str(i)
    st=it[key]
    add(key,img(key))
    data['stamps'].append(dict(i=i-1,name=clean(st['displayName']),icon=key,material=clean(it[st['desc_line1'].split(',')[5]]['displayName'])))
al=literal(s,'AlchemyDescription')
for i in [8,9,11,13,17,21,22]:
    r=al[3][i]
    add('bubble'+str(i),img('aUpgradesY'+str(i)))
    data['bubbles'].append(dict(i=i,name=clean(r[0]).title(),a=float(r[1]),b=float(r[2]),type=r[3],icon='bubble'+str(i)))
mobs=dict(re.findall(r'addNewMonster\("(\w+)",\{Name:"([^"]*)"',s))
mapping=s.split('.IDforCardBonus=function()',1)[1].split('},',1)[0]
codes={v:int(k) for k,v in re.findall(r'e.h\[(\d+)\]="([^"]+)"',mapping)}
data['cardGroups']=[]
sets=literal(s,'CardSets')
for i,group in enumerate(literal(s,'CardStuff')):
    desc,amount,file=sets[i]
    add('set'+str(i),img(file[:-4]))
    cards=[]
    for key,code,req,text,value in group:
        if key=='Blank':continue
        add('card'+key,img('2Cards'+code))
        cards.append(dict(id=key,name=clean(mobs.get(key,key)),req=float(req),stat=codes.get(text,0),
                          value=float(value),en=clean(text),ru=clean(ru.get(text,''))))
    data['cardGroups'].append(dict(en=clean(desc),ru=clean(ru.get(desc,'')),value=float(amount),cards=cards))
# SSignInfoUI is in map order, not sign ID order.
sky=root/'img'/'signs'
sky.mkdir(exist_ok=True)
data['signs']=[]
for page,letter in enumerate("abc"):
    for file in ['SignBG'+str(page+1),'SignStarInf'+str(page),'SignStar'+letter.upper()+'2',*['SignStar'+str(k)+letter for k in (0,2,3)]]:
        img(file).save(sky/(file+'.png'),optimize=True)
signs=literal(s,'StarSigns')
for pos,(key,x,y,*_) in enumerate(literal(s,'SSignInfoUI')):
    i=int(key)
    if i>=80:continue
    name,*parts=signs[i]
    parts=[t for t in parts if clean(t)]
    data['signs'].append(dict(id=i,key=name,page=0 if pos<34 else 1 if pos<64 else 2,x=int(x)-6,y=int(y)-37,
        en=[clean(t) for t in parts],ru=[clean(ru.get(t) or t) for t in parts]))
sheet=Image.new('RGBA',(112*16,72*((len(sprites)+15)//16)))
for i,im in enumerate(sprites):
    assert im.width<=112 and im.height<=72
    sheet.paste(im,(112*(i%16)+(112-im.width)//2,72*(i//16)+(72-im.height)//2))
sheet.save(root/'img/icons.png',optimize=True)
img('TalentPoint5').save(root.parent/'img/account.png')
(root/'src/data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'),'utf8')
