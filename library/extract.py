"""Run with the IdleOn installation directory as argument."""
import json, sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/'shared'))
from gamecode import Assets, literal, read_game

s,p = read_game(sys.argv[1])
assets = Assets(s,p)
calc = json.loads((root.parent/'cooking/src/data.json').read_text('utf8'))['calc']
data = dict(classes=literal(s,'ClassNames'), order=literal(s,'TalentOrder'),
            excluded=list(map(int,literal(s,'RANDOlist')[16])), talents={},
            summon=calc['summon'], pristine=calc['pristine']['8'])
ru = json.loads((root.parents[1]/'IdleOn-Rusificator/translation/lists.json').read_text('utf8'))
names = literal(s,'TalentIconNames')
desc = literal(s,'TalentDescriptions')
sheet = Image.new('RGBA',(56*20,56*31))
for i,name in enumerate(names[:615]):
    if name in ('','_') or i in data['excluded']:
        continue
    art = assets.image(f'assets/data/UISkillIcon{i}.png')
    assert art.size == (56,56), (i,art.size)
    sheet.paste(art,(56*(i%20),56*(i//20)))
    data['talents'][i] = [name.replace('_',' ').title(),desc[i][0][0].replace('_',' '),desc[i][1],
                          ru.get(name,'').replace('_',' ').capitalize(),
                          ru.get(desc[i][0][0],'').replace('_',' ')]
sheet.save(root/'img/talents.png',optimize=True)
assets.image('assets/data/TalentBook1.png').save(root.parent/'img/library.png')
(root/'src/data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'),'utf8')
