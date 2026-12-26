"""Package both guides, reusing the tools' canonical game assets."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent
repo = root.parent
files = {name: root/name for name in ['app.py', 'cog_tracker.py', 'cog_memory.py', 'auto_cogs.py', 'Start.cmd', 'OVERLAY.txt']}
for name in ['data/lab-layout.json', *(f'assets/idleon/LabBonus{i}.png' for i in range(18))]:
    files[name] = repo/'lab'/name
icons = sorted((repo/'cogs/icons/cogs').glob('*.png'))
if not icons:
    raise FileNotFoundError('Missing cog sprites')
for icon in icons:
    files['cog-icons/'+icon.name] = icon

# Stable bytes across working copies with CRLF or LF line endings.
with ZipFile(root/'overlay.zip', 'w', ZIP_DEFLATED) as archive:
    for name, path in files.items():
        data = path.read_bytes()
        if path.suffix != '.png':
            data = data.replace(b'\r\n', b'\n')
            if path.suffix == '.cmd':
                data = data.replace(b'\n', b'\r\n')
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
