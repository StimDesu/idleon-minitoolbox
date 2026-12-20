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
pets = {}
images = []
for key, name, face in re.findall(r'addNewMonster\("([^"]+)",\{Name:"([^"]+)",AFKtype:"[^"]+",MonsterFace:(\d+)', s):
    if key in ids:
        pets[key] = [len(images), name.replace("_"," "), ru.get(name,"").replace("_"," ")]
        images.append(assets.image("assets/data/Mface"+face+".png"))
print(ids - pets.keys(), len(images), set(im.size for im in images))
cell = max(max(im.size) for im in images)
atlas = Image.new("RGBA", (cell*10, cell*((len(images)+9)//10)))
for i, im in enumerate(images):
    atlas.paste(im, (i%10*cell+(cell-im.width)//2, i//10*cell+(cell-im.height)//2))
atlas.save(root/"img/pets.webp", lossless=True, method=6)
data = dict(pets=pets, cell=cell, genes=[[r[0],int(r[1]),clean(r[5]),clean(r[6]),clean(translations.get(r[5],"")),clean(translations.get(r[6],""))] for r in genes],
            base=[int(r[1]) for r in info],
            enemies=[[r[j] for j in range(8,28,4) if not r[j].startswith("Mob")] for i,r in enumerate(info) if i!=14 and not r[4].startswith("Filler")])
(root/"src/pets.json").write_text(json.dumps(data,ensure_ascii=False,indent=2),"utf8")
