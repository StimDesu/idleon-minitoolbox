"""Refresh game data with the path to the local game as argument."""
from pathlib import Path
import json, sys, re
from PIL import Image

root=Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'shared'))
from gamecode import Assets, literal, read_game
import items

s,p=read_game(sys.argv[1])
a=Assets(s,p)
it=items.parse(s)
ru=json.loads((root.parents[1]/'IdleOn-Rusificator/translation/lists.json').read_text('utf8'))
L=lambda name:literal(s,name)
def clean(v):
    return v.split('製')[0].replace('_',' ').replace('|',' ').replace('@',' ').strip()
def img(k):
    return a.image('assets/data/'+k+'.png')
def add(im):
    x=len(icons)
    icons.append(im)
    return x
icons=[]
def info(name):
    return [clean(name),clean(ru.get(name,''))]
calc=json.loads((root.parent/'cooking/src/data.json').read_text('utf8'))['calc']
data=dict(summon=calc['summon'],pristine=calc['pristine']['8'],titans=[[clean(t[0]),int(t[2]),int(t[11])] for t in L('Titans')],maps=[clean(x) for x in L('MapDispName')],paths=[list(map(int,x)) for x in L('RANDOlist')[105:110]],
          equip={},trees=[],talents={},classes=L('ClassNames'))
mapping={int(i):106+int(n) for i,n in re.findall(r'e\.h\[(\d+)\]="(\d+)"',s.split('Ka.CompassIconz=function')[1].split('}')[0])}
for key,res,size in [('Arcane','Tach',6),('Compass','Dust',5),('Grimoire','Bone',4)]:
    rows=[]
    for i,r in enumerate(L(key+'Upg')):
        j=mapping.get(i,i if i<106 else 0) if key=='Compass' else i
        rows.append(dict(name=info(r[0]),desc=info(r[-1]),icon=add(img(key+'Upg'+str(j))),base=float(r[1]),
                         rate=float(r[2]),currency=int(r[3]),cap=int(r[4]),value=float(r[5]),req=int(r[6]),
                         branch=int(r[10]) if key=='Compass' else 0,boost=r[9]=='1',missing='missing...' in r[-1]))
    currencies=[]
    for n in range(size):
        k=res+str(n)
        currencies.append(dict(name=clean(it[k]['displayName']),icon=add(img(k+'_x1'))))
    data['trees'].append(dict(rows=rows,currencies=currencies))
for k,v in it.items():
    if 'Tempest' in k or k in ('EquipmentWandsArc0','EquipmentRingsArc0'):
        data['equip'][k]=dict(tree=1 if 'Tempest' in k else 0,extra=v.get('UQ2val',0),name=clean(v['displayName']),wp=v.get('Weapon_Power',0),stat=clean(v.get('UQ1txt','')),base=v.get('UQ1val',0),icon=add(img(k)))
names,desc=L('TalentIconNames'),L('TalentDescriptions')
for i in [*range(585,600),*range(420,435),*range(195,210),483,529,165,167,168,*map(int,L("TalentOrder")[225:240])]:
    if i in data["talents"]:continue
    data['talents'][i]=dict(name=info(names[i]),icon=add(img('UISkillIcon'+str(i))),params=desc[i][1],desc=info(desc[i][0][0]))
# The armory uses the display position for costs' currency and gates,
# but the Research permutation for saved levels and effects.
arm=L('ArmoryUpg')
order=list(map(int,L('Research')[43]))
def resource(i):
    im=img('RGres'+str(i))
    im.thumbnail((72,72),Image.Resampling.NEAREST)
    return dict(name='RGres'+str(i),icon=add(im))
currencies=[resource(i) for i in range(1+max(int(r[3]) for r in arm[:len(order)]))]
rows=[]
for pos,i in enumerate(order):
    r=arm[i]
    currency=int(arm[pos][3])
    rows.append(dict(id=i,pos=pos,name=info(r[0]),desc=info(r[-1]),currency=currency,
                     icon=currencies[currency]['icon'],req=int(arm[pos][6]),base=float(r[1]),
                     rate=float(r[2]),cap=int(r[4]),value=float(r[5])))
data['trees'].append(dict(rows=rows,currencies=currencies))
data['royal']=dict(jelly=list(map(float,L('Research')[47])),xy=[row[:2] for row in L('RoyalResources')],nodes=[int(row[3]) for row in L('RoyalResources')],
                   talents=list(map(int,L('TalentOrder')[225:240])))
for world in range(1,1+(len(data['royal']['nodes'])+19)//20):
    img('UImap'+str(world)).save(root/'img'/f'world{world}.png',optimize=True)
sheet=Image.new('RGBA',(72*18,72*((len(icons)+17)//18)))
for i,im in enumerate(icons):
    assert max(im.size)<=72
    sheet.paste(im,(72*(i%18)+(72-im.width)//2,72*(i//18)+(72-im.height)//2))
sheet.save(root/'img/icons.png',optimize=True)
img('UISkillIcon586').save(root.parent/'img/masterclass.png')
(root/'src/data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'),'utf8')
