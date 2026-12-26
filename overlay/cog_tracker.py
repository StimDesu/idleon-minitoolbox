"""Visual tracker for the 960 x 540 construction screen. No input injection."""
import base64
import json
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ICONS = HERE/'cog-icons'
if not ICONS.exists():
    ICONS = HERE.parent/'cogs/icons/cogs'


def page(key):
    return 1+(key-108)//15 if key >= 108 else 0


def origin(key):
    if key < 96:
        return 185+47*(key%12), 74+47*(key//12)
    return 47*(key%3), 74+47*((key-108)%15//3)


def decode(code):
    invalid = ValueError('Нужен новый код COG1 из оптимизатора шестерёнок.')
    code = code.strip()
    if not code.startswith('COG1.') or len(code)>24000:
        raise invalid
    try:
        icons, cells, moves, stats = json.loads(base64.b64decode(code[5:],validate=True))
        if not all(type(v) is list for v in (icons,cells,moves)):
            raise invalid
        allowed = {p.stem for p in ICONS.glob('*.png')}
        if not 1<=len(icons)<=128 or icons[0]!='' or any(n not in allowed for n in icons[1:]):
            raise invalid
        if len(cells)!=228 or any(type(i) is not int or not -1<=i<len(icons) for i in cells):
            raise invalid
        if not 1<=len(moves)<=700:
            raise invalid
        if type(stats) is not dict:
            raise invalid
        for key,values in stats.items():
            if not key.isdecimal() or not 0<=int(key)<228 or type(values) is not list or len(values)!=3:
                raise invalid
            if any(type(n) not in (int,float) or not 0<=n<=1e100 for n in values):
                raise invalid
        for a,b in moves:
            if any(type(i) is not int or not (0<=i<96 or 108<=i<228) for i in (a,b)):
                raise invalid
            if a==b or (page(a) and page(b) and page(a)!=page(b)):
                raise invalid
    except (ValueError,TypeError,IndexError,RecursionError):
        raise invalid from None
    return icons,cells,moves,[stats.get(str(i)) for i in range(228)]


def template(name):
    with Image.open(ICONS/(name+'.png')) as im:
        im=im.convert('RGBA')
        if im.size!=(47,47):
            return None
        pixels=np.asarray(im)
    y,x=np.where(pixels[:,:,3]>230)
    stride=max(1,len(y)//180)
    y,x=y[::stride],x[::stride]
    if len(x)<20:
        return None
    return y,x,pixels[y,x,:3].astype(np.int16)


class CogTracker:
    def __init__(self,code):
        icons,self.cells,self.moves,self.stats=decode(code)
        self.patterns={i:template(name) for i,name in enumerate(icons) if i}
        self.index=0
        self.labels={}
        self.history=[]
        self.clear()
        self.status='Открой доску шестерёнок'

    def clear(self):
        self.ready=False
        self.after=0
        self.stable=0
        self.visible=0
        self.allowed=False
        self.view=None

    def locate(self,image):
        # Match several independent occupied cells before accepting the viewport.
        frame=np.asarray(image.resize((960,540),Image.Resampling.BILINEAR),dtype=np.int16)
        candidates=[k for k in range(96) if self.patterns.get(self.cells[k]) is not None]
        if len(candidates)<2:
            return None
        keys=candidates[::max(1,len(candidates)//24)]
        self.frame=frame
        if sum(self.match(k,self.cells[k]) for k in keys)<max(2,len(keys)*.48):
            return None
        return 0

    def patch(self,key):
        x,y=origin(key)
        return self.frame[y:y+47,x:x+47]

    def error(self,key,icon):
        t=self.patterns.get(icon)
        if t is None:
            return 255
        y,x,colors=t
        return np.abs(self.patch(key)[y,x]-colors).mean()

    def match(self,key,icon):
        return self.error(key,icon)<35

    def detect_page(self,bind=0):
        # Fingerprint the printed PAGE / СТРАНИЦА label, not the arrows.
        label=self.frame[310:331,26:114]
        if bind:
            self.labels[bind]=label.copy()
        hits=[p for p,v in self.labels.items() if np.mean(np.abs(v-label)>40)<.004]
        if len(hits)==1:
            return hits[0]
        scores=[]
        for p in range(1,9):
            start=108+15*(p-1)
            keys=[k for k in range(start,start+15) if self.cells[k]>0]
            errors=[self.error(k,self.cells[k]) for k in keys]
            good=sum(d<35 for d in errors)
            if good>=max(2,len(keys)*.6):
                scores.append((good-.75*(len(keys)-good),p))
        scores.sort(reverse=True)
        if scores and (len(scores)==1 or scores[0][0]-scores[1][0]>=2):
            return scores[0][1]
        return 0

    def describe(self,key):
        if self.cells[key]==-1:
            return 'персонаж'
        if not self.stats[key]:
            return 'ячейка'
        build,flag,xp=self.stats[key]
        return f'стройка {build:.5g} · флаг {flag:.4g} · опыт {xp:.4g}%'

    def move(self,delta):
        if delta<0 and self.index:
            self.index-=1
            self.cells=self.history.pop()
            a,b=self.moves[self.index]
            self.stats[a],self.stats[b]=self.stats[b],self.stats[a]
        elif delta>0 and self.allowed and self.index<len(self.moves):
            a,b=self.moves[self.index]
            self.history.append(self.cells.copy())
            self.stats[a],self.stats[b]=self.stats[b],self.stats[a]
            self.cells[a],self.cells[b]=self.cells[b],self.cells[a]
            self.index+=1
        self.clear()

    def observe(self,bind=0,drag=False):
        self.allowed=False
        self.view=None
        if self.index==len(self.moves):
            self.status='Готово · проверь доску в игре'
            return
        a,b=self.moves[self.index]
        wanted=page(a) or page(b)
        visible=self.detect_page(bind)
        self.visible=visible
        if wanted and visible!=wanted:
            self.status=(f'Открой страницу {wanted} · сейчас {visible}' if visible else
                         f'Нужна стр. {wanted} · Ctrl + номер открытой страницы')
            self.stable=self.after=0
            return
        if drag:
            if self.ready:
                self.view=(a,b)
            self.status='Перенос…'
            self.after=0
            return
        src,dst=self.cells[a],self.cells[b]
        va,vb=self.match(a,src),self.match(b,dst)
        same=src==dst
        definite=not same and all(self.patterns.get(v) is not None for v in (src,dst))
        flipped=self.match(a,dst) and self.match(b,src)
        if self.ready and definite and flipped:
            # Require both cells to change in the expected direction on three frames.
            if self.error(a,src)-self.error(a,dst)>9 and self.error(b,dst)-self.error(b,src)>9:
                self.after+=1
                self.status='Проверяю обмен…'
                if self.after>=3:
                    self.allowed=True
                    self.move(1)
                return
            if not (va and vb):
                self.status='Сверь вручную · после обмена Ctrl + →'
                self.allowed=True
                return
        self.after=0
        correct=(va or self.patterns.get(src) is None) and (vb or self.patterns.get(dst) is None)
        if not correct:
            self.stable=0
            self.status='Проверь позиции · убери курсор или обнови план'
            # Allow deliberate confirmation for swaps involving a player or blank.
            self.allowed=self.ready and not definite and (self.match(a,dst) or self.match(b,src))
            if self.allowed:
                self.status='Подтверди обмен · Ctrl + →'
            return
        self.stable+=1
        if self.stable<2:
            self.status='Сверяю ячейки…'
            return
        self.ready=self.allowed=True
        self.view=(a,b)
        self.status='Перетащи 1 → 2' if definite else 'Сверь вручную · после обмена Ctrl + →'
