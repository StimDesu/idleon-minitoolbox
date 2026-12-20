"""Extract pet portraits, gene types and territory metadata from IdleOn."""
import json, re, sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent / "shared"))
from gamecode import Assets, literal, read_game

s, pak = read_game(sys.argv[1])
assets = Assets(s, pak)
dictionary = root.parents[1] / "IdleOn-Rusificator/translation/monsters.json"
ru = json.loads(dictionary.read_text("utf8")) if dictionary.exists() else {}
lists = dictionary.with_name("lists.json")
translations = json.loads(lists.read_text("utf8")) if lists.exists() else {}
def clean(t):
    return t.replace("_"," ").replace("|"," ").replace("@","·")

info = literal(s, "TerritoryInfo")
genes = literal(s, "PetGenes")[:34]
ids = {r[0] for world in literal(s, "PetStats")[:4] for r in world}
ids.update(r[j] for r in info for j in range(8,28,4) if not r[j].startswith("Mob"))
# PetTerritory2..27 labels are baked into the original backgrounds.
territories = ("Grasslands|Jungle|Encroaching Forest|Tree Interior|Stinky Sewers|Desert Oasis|"
               "Beach Docks|Coarse Mountains|Twilight Desert|The Crypt|Frosty Peaks|Tundra Outback|"
               "Crystal Caverns|Pristalle Lake|Nebulon Mantle|Starfield Skies|Shores of Eternity|"
               "Molten Bay|Smokey Lake|Wurm Catacombs|Spirit Fields|Bamboo Forest|Lullaby Airways|"
               "Dharma Mesa|Shallow Shoals|Murky Trenches").split("|")
# Actor 2 idle sheets for Pet0..11. Their shared MonsterFace 23 is a shovel.
frames = [(118,5,5),(119,5,5),(120,5,5),(121,5,4),(122,5,4),(123,5,5),
          (124,5,4),(125,6,5),(126,5,4),(133,5,4),(134,6,5),(135,5,5)]
def portrait(key, face):
    if key in ("skele","skele2"):
        sprite = 80 if key == "skele" else 81
        sheet = assets.image(f"assets/graphics/1x/sprite-2-{sprite}.png")
        return sheet.crop((0,0,100,64)).resize((50,32),Image.Resampling.NEAREST)
    if not key.startswith("Pet"):
        return assets.image("assets/data/Mface"+face+".png")
    sprite, cols, rows = frames[int(key[3:])]
    sheet = assets.image(f"assets/graphics/1x/sprite-2-{sprite}.png")
    assert sheet.width % cols == sheet.height % rows == 0
    im = sheet.crop((0,0,sheet.width//cols,sheet.height//rows))
    return im.crop(im.getbbox())

order = literal(s, "RANDOlist")[55]
sources = [[r[0],int(order[int(r[5])-1]),w,j]
           for w,world in enumerate(literal(s,"PetStats")[:4],1)
           for j,r in enumerate(world,1)]
pets = {}
images = []
for key, name, face in re.findall(r'addNewMonster\("([^"]+)",\{Name:"([^"]+)",AFKtype:"[^"]+",MonsterFace:(\d+)', s):
    if key in ids:
        pets[key] = [len(images), name.replace("_"," "), ru.get(name,"").replace("_"," ")]
        images.append(portrait(key,face))
print(ids - pets.keys(), len(images), set(im.size for im in images))
cell = max(max(im.size) for im in images)
atlas = Image.new("RGBA", (cell*10, cell*((len(images)+9)//10)))
for i, im in enumerate(images):
    atlas.paste(im, (i%10*cell+(cell-im.width)//2, i//10*cell+(cell-im.height)//2))
atlas.save(root/"img/pets.webp", lossless=True, method=6)
data = dict(territories=territories,sources=sources,pets=pets, cell=cell, genes=[[r[0],int(r[1]),clean(r[5]),clean(r[6]),clean(translations.get(r[5],"")),clean(translations.get(r[6],""))] for r in genes],
            base=[int(r[1]) for r in info],
            enemies=[[r[j] for j in range(8,28,4) if not r[j].startswith("Mob")] for i,r in enumerate(info) if i!=14 and not r[4].startswith("Filler")])
(root/"src/pets.json").write_text(json.dumps(data,ensure_ascii=False,indent=2),"utf8")
