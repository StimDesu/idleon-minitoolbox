from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parents[1]
files=['lab_overlay.py','cog_overlay.py','Start.cmd','OVERLAY.txt','data/lab-layout.json']
files += ['assets/idleon/LabBonus%d.png'%i for i in range(18)]
with ZipFile(root/'overlay.zip','w',ZIP_DEFLATED) as z:
    for icon in sorted((root.parent/'cogs/icons/cogs').glob('*.png')):
        z.write(icon,'cog-icons/'+icon.name)
    for name in files:
        z.write(root/name,name)
