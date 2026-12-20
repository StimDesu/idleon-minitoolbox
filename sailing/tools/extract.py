"""Run with the installed Legends of Idleon directory as argument."""
import json,sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root.parent/'shared'))
from gamecode import Assets,literal,read_game

s,p=read_game(sys.argv[1])
a=Assets(s,p)
out=root/'img'
def sprite(n):
    return a.image(f'assets/graphics/1x/sprite-359-{n}.png')
def asset(k):
    return a.image(f'assets/data/{k}.png')

# Actor 358, animations Captain and CaptBoat, first of 18 frames per captain.
crew=Image.new('RGBA',(7*27,35))
for i in range(7):
    x,y=18*i%12*27,18*i//12*35
    crew.paste(sprite(19).crop((x,y,x+27,y+35)),(27*i,0))
crew.save(out/'crew.png')
sprite(20).save(out/'boats.png')
asset('Map_ui').save(out/'map.webp',lossless=True)
for i,x,y in [(15,648,380),(16,762,150)]:
    asset('SailingNewIsle'+str(i-15)).save(out/f'isle{i}.png')
for name,count,w,h in [('Arti',41,22,20),('SailT',35,22,22),('SailChest',6,42,36)]:
    strip=Image.new('RGBA',(w*count,h))
    for j in range(count):
        img=asset(name+str(j))
        assert img.size==(w,h)
        strip.paste(img,(w*j,0))
    strip.save(out/(name+'.png'))
icon=Image.new('RGBA',(72,72))
boat=sprite(20).crop((90,40,135,80))
icon.paste(boat,(13,16))
icon.save(root.parent/'img/sailing.png')
# English names for the original fifteen islands follow DigitalTQ's Sailing table.
names='Safari Island|Beachy Coast|Isolated Woods|Rocky Peaks|Stormy North|Snowy South|Toxic Bay Inc|Candied Island|Fungi Meadows|Cloudy Quay|Dungeon Cove|Crystal Enclave|Petulent Garage|Isle of Note|The Edge|Island 16|The Maw'.split('|')
isles=[]
for i,(r,b) in enumerate(zip(literal(s,'IslandInfo'),literal(s,'IslandInfobox'))):
    isles.append(dict(name=names[i],distance=int(float(r[1])),cloud=int(float(r[5])),
        next=list(map(int,r[6].split('.'))),x=b[3],y=b[4],count=4 if i==14 else b[2]))
arts=[dict(name=r[0].replace('_',' '),odds=int(float(r[2]))) for r in literal(s,'ArtifactInfo')]
assert sum(r['count'] for r in isles)==len(arts)
(root/'src/data.json').write_text(json.dumps(dict(isles=isles,arts=arts),indent=2),'utf8')
