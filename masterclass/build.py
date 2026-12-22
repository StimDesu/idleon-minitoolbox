from pathlib import Path
import json
root=Path(__file__).parent
read=lambda f:(root/'src'/f).read_text('utf8')
page=read('template.html').replace('__DATA__',read('data.json')).replace('__CORE__',(root.parent/'library/src/core.js').read_text('utf8')+'\n'+read('core.js')).replace('__APP__',read('royal.js')+'\n'+read('app.js'))
(root/'index.html').write_text(page,'utf8')
