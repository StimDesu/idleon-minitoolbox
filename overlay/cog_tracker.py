"""Visual tracker for the 960 x 540 construction screen. No input injection."""
import base64
import json
from pathlib import Path
import numpy as np
from PIL import Image
from cog_memory import near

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
    # The game draws dynamic build/flag/XP text at y=104 on tiles starting at y=74.
    y,x=np.where(pixels[:28,:,3]>230)
    stride=max(1,len(y)//180)
    y,x=y[::stride],x[::stride]
    if len(x)<20:
        return None
    return y,x,pixels[y,x,:3].astype(np.int16)


class CogTracker:
    def __init__(self,code):
        icons,self.cells,self.moves,self.stats=decode(code)
        self.patterns={i:template(name) for i,name in enumerate(icons) if i}
        for k,icon in enumerate(self.cells):
            if icon==-1 and self.stats[k]:
                self.stats[k]=[-self.stats[k][0],0,0]
        self.original=self.stats.copy()
        self.legacy=any(self.cells[i]==-1 and not self.stats[i] for pair in self.moves for i in pair)
        moved={i for pair in self.moves for i in pair}
        self.anchors=[i for i in range(96) if i not in moved and self.patterns.get(self.cells[i]) is not None]
        self.live_ids=None
        self.pending=None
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
        self.page_hint=None

    def locate(self,image):
        # Match several independent occupied cells before accepting the viewport.
        frame=np.asarray(image.resize((960,540),Image.Resampling.BILINEAR),dtype=np.int16)
        candidates=[k for k in range(96) if self.patterns.get(self.cells[k]) is not None]
        if len(candidates)<2:
            return None
        # On reconnect the cursor may be dozens of exchanges behind the board.
        # Untouched cells still identify the workbench at any plan step.
        fixed=self.anchors if len(self.anchors)>=12 else candidates
        keys=fixed[::max(1,len(fixed)//24)]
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

    def align(self,snapshot):
        """Find the current plan prefix from live records, even after a missed frame."""
        ids,values=snapshot[:2]
        if self.live_ids is not None and all(self.stats[k] is None or self.live_ids.get(k)==v for k,v in ids.items()):
            return True
        keys=list(ids)
        # Within one heap generation the game swaps the actual StringMap references.
        # After a GC or on initial attachment use the saved base stats instead.
        same_heap=self.live_ids is not None and set(ids.values())==set(self.live_ids.values())
        if same_heap:
            expected=self.live_ids.copy()
            for a,b in reversed(self.moves[:self.index]):
                expected[a],expected[b]=expected[b],expected[a]
            def matches(i):
                return expected[i]==ids[i]
        else:
            expected={k:self.original[k] for k in keys}
            if not any(v and any(v) for v in expected.values()):
                return False
            if any(values[k] is None for k in keys):
                return False
            def matches(i):
                return expected[i] is None or near(expected[i],values[i])
        errors=sum(not matches(i) for i in keys)
        possible=[0] if not errors else []
        for n,(a,b) in enumerate(self.moves,1):
            errors-=int(not matches(a))+int(not matches(b))
            expected[a],expected[b]=expected[b],expected[a]
            errors+=int(not matches(a))+int(not matches(b))
            if not errors:
                possible.append(n)
        if not possible:
            return 'mismatch' if same_heap else 'stale'
        if len(possible)>1 and self.index not in possible:
            return False
        goal=self.index if self.index in possible else possible[0]
        while self.index!=goal:
            self.allowed=True
            self.move(1 if self.index<goal else -1)
        self.live_ids=ids
        return True

    def sync_memory(self,snapshot,bind,drag,searching):
        # Never let the visual fallback change the plan while live tracking
        # is enabled, even when two players or identical icons trade places.
        if snapshot and self.observe_live(snapshot,bind,drag):
            self.status='Память · '+self.status
            return True
        self.clear()
        self.pending=None
        if snapshot:
            self.status='Сверяю позиции · жду однозначного совпадения'
        elif searching:
            self.status='Ищу доску в памяти · дождись сверки'
        else:
            self.status='Нет данных доски · проверь Steam x64 и код плана'
        return False

    def observe_live(self,snapshot,bind,drag):
        self.allowed=False
        self.view=None
        self.page_hint=None
        if drag:
            self.status='Перенос…'
            if self.index<len(self.moves) and self.ready:
                self.view=tuple(self.moves[self.index])
            return True
        # Player records are refreshed by the game even while stationary.
        # Only the actual cog references need to settle between samples.
        stable=snapshot[0]
        if self.legacy:
            stable={k:v for k,v in stable.items() if self.stats[k] is not None
                    and snapshot[1].get(k) is not None and
                    any(near(self.original[i],snapshot[1][k]) for i in snapshot[0] if self.original[i])}
        if stable!=self.pending:
            self.pending=stable
            self.status='Проверяю обмен…'
            return True
        result=self.align(snapshot)
        if result is False:
            return False
        if result=='stale':
            self.status='Доска отличается · обнови сохранение и скопируй новый план'
            self.ready=False
            return True
        if result=='mismatch':
            self.status='Обмен вне плана · верни шестерёнки или пересчитай'
            self.ready=False
            return True
        if self.index==len(self.moves):
            self.status='Готово · проверь доску в игре'
            return True
        a,b=self.moves[self.index]
        wanted=page(a) or page(b)
        self.visible=(snapshot[2] if len(snapshot)>2 else 0) or self.detect_page(bind)
        self.ready=not wanted or wanted==self.visible
        if self.ready:
            self.view=(a,b)
            self.status='Перетащи 1 → 2'
        elif self.visible:
            self.page_hint=(self.visible,wanted)
            self.status=f'Открой страницу {wanted} · сейчас {self.visible}'
        else:
            self.status=f'Нужна стр. {wanted} · Ctrl + номер открытой страницы'
        return True

    def observe(self,bind=0,drag=False):
        self.allowed=False
        self.view=None
        self.page_hint=None
        if self.index==len(self.moves):
            self.status='Готово · проверь доску в игре'
            return
        a,b=self.moves[self.index]
        wanted=page(a) or page(b)
        visible=self.detect_page(bind)
        self.visible=visible
        if wanted and visible!=wanted:
            if visible:
                self.page_hint=(visible,wanted)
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
