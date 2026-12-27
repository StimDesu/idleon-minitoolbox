"""IdleOn companion overlay for Laboratory and Cogs. Optional F8 mouse control for verified cog steps."""
import ctypes as ct
from ctypes import wintypes as wt
import base64
import json
from pathlib import Path
import sys
from time import monotonic
from threading import Event, Thread
from queue import SimpleQueue
import tkinter as tk
from tkinter import filedialog, messagebox

import mss
import numpy as np
from PIL import Image
from cog_tracker import CogTracker, origin
from cog_memory import LiveBoard
from auto_cogs import AutoCogs, GameMouse, verified

HERE = Path(__file__).resolve().parent
LAB = HERE if (HERE/'data/lab-layout.json').exists() else HERE.parent/'lab'
TITLE = 'Вспомогательный оверлей'
KEY = '#ff00ff'


def load(path):
    if Path(path).stat().st_size > 100000:
        raise ValueError('Выберите экспорт idleon-lab-route, а не сохранение игры.')
    return parse_route(json.loads(Path(path).read_text('utf-8-sig')))


def decode_lab(code):
    code=code.strip()
    if not code.startswith('LAB1.') or len(code)>134000:
        raise ValueError('Нужен код LAB1 из оптимизатора лаборатории.')
    try:
        payload=base64.b64decode(code[5:],validate=True)
        data=json.loads(payload.decode('utf-8'))
    except (ValueError,RecursionError):
        raise ValueError('Код повреждён. Скопируй маршрут заново.') from None
    return parse_route(data)


def parse_route(data):
    if not isinstance(data,dict) or data.get('format')!='idleon-lab-route-v1':
        raise ValueError('Нужен маршрут из оптимизатора лаборатории.')
    steps=data.get('steps')
    if not isinstance(steps,list) or not 1<=len(steps)<=30:
        raise ValueError('Нет подходящих шагов.')
    for s in steps:
        if not isinstance(s,dict) or type(s.get('slot')) is not int or not 1<=s['slot']<=30:
            raise ValueError('Неверный номер персонажа.')
        if not isinstance(s.get('name'),str):
            raise ValueError('Нет имени персонажа.')
        s['name']=' '.join(s['name'].split())[:36]
        for key in ('start','end'):
            p=s.get(key)
            if key=='start' and p is None:
                continue
            if (not isinstance(p,list) or len(p)!=2 or any(type(v) not in (int,float) for v in p)
                    or not (0<=p[0]<=2110 and 0<=p[1]<=470)):
                raise ValueError('Координаты вне лаборатории.')
            s[key]=[round(v) for v in p]
    return split_moves(steps)


def split_moves(steps):
    # The side panel leaves only 771 game pixels visible. Keep both ends of a
    # drag on screen and avoid placing intermediate stops on other characters.
    layout = json.loads((LAB/'data/lab-layout.json').read_text('utf8'))
    obstacles = [(b['x'], b['y']) for b in layout['bonuses'] + layout['jewels']]
    occupied = [p for s in steps for p in (s.get('start'),s['end']) if p]
    result = []
    for step in steps:
        start, end = step.get('start'), step['end']
        while start and abs(start[0]-end[0]) > 650:
            direction = 1 if end[0] > start[0] else -1
            aim = start[0] + direction * min(500,abs(start[0]-end[0])//2)
            free = ([x,y] for x in range(aim-140,aim+141,10) for y in range(95,436,10)
                    if all(abs(x-u)>50 or abs(y-v)>52 for u,v in obstacles+occupied))
            stop = min(free,key=lambda p:abs(p[0]-aim)+abs(p[1]-240),default=None)
            if stop is None:
                break
            result.append(dict(step,start=start,end=stop,temporary=True))
            start=stop
        result.append(dict(step,start=start))
    return result


class Tracker:
    """Find horizontal pan by matching independent bonus sprites at their fixed heights."""
    def __init__(self):
        layout = json.loads((LAB/'data/lab-layout.json').read_text('utf8'))
        self.tiles = []
        for b in layout['bonuses']:
            im = Image.open(LAB/'assets/idleon'/('LabBonus%d.png' % b['id'])).convert('RGBA')
            y,x = np.where(np.asarray(im)[:,:,3] > 230)
            step = max(1,len(x)//96)
            x,y = x[::step],y[::step]
            v = np.asarray(im.convert('L'))[y,x].astype(np.float32)
            v -= v.mean()
            self.tiles.append((b['x'], b['y']-32+y, x-32, v/max(1,np.linalg.norm(v))))

    def locate(self, image):
        frame = np.asarray(image.resize((960,540)).convert('L'),dtype=np.float32)
        votes = []
        for cx,y,x,v in self.tiles:
            lo,hi = max(32,cx-1300),min(740,cx)
            cols = np.arange(lo,hi+1)
            a = frame[y[:,None],x[:,None]+cols]
            a -= a.mean(axis=0)
            corr = (a*v[:,None]).sum(axis=0)/np.sqrt((a*a).sum(axis=0)+1)
            idx = int(corr.argmax())
            if corr[idx] >= .58:
                votes.append(int(cx-cols[idx]))
        if len(votes)<2:
            return None
        group = max(([j for j in votes if abs(j-i)<=1] for i in votes),key=len)
        return round(float(np.median(group))) if len(group)>=2 else None


def game_rect(hwnd=None):
    hwnd = hwnd or user.GetForegroundWindow()
    pid = wt.DWORD()
    user.GetWindowThreadProcessId(hwnd,ct.byref(pid))
    handle = kernel.OpenProcess(0x1000,False,pid)
    if not handle:
        return None
    try:
        name = ct.create_unicode_buffer(1024)
        size = wt.DWORD(1024)
        if not kernel.QueryFullProcessImageNameW(handle,0,name,ct.byref(size)):
            return None
        if Path(name.value).name.lower() != 'legendsofidleon.exe':
            return None
    finally:
        kernel.CloseHandle(handle)
    r,pt = wt.RECT(),wt.POINT()
    user.GetClientRect(hwnd,ct.byref(r))
    user.ClientToScreen(hwnd,ct.byref(pt))
    if r.right < 480 or r.bottom < 270:
        return None
    return pt.x,pt.y,r.right,r.bottom


def focus_game():
    hwnd=user.FindWindowW(None,'Legends Of Idleon')
    if hwnd and game_rect(hwnd):
        if user.IsIconic(hwnd):
            user.ShowWindow(hwnd,9)
        user.SetForegroundWindow(hwnd)


def locate_canvas(tracker, image, previous=None):
    """Match the game, accounting for custom title bars and letterboxing."""
    width,height=image.size
    for top in dict.fromkeys([previous,32,0,40,48,64,24]):
        if top is None:
            continue
        scale=min(width/960,(height-top)/540)
        w,h=round(scale*960),round(scale*540)
        x,y=(width-w)//2,top+(height-top-h)//2
        pan=tracker.locate(image.crop((x,y,x+w,y+h)))
        if pan is not None:
            return top,(x,y,w,h),pan
    return None


def first_move(steps):
    return next((i for i,s in enumerate(steps) if s.get('start')!=s['end']),0)


class Guide:
    def __init__(self,root,steps):
        self.root=root
        self.tracker=Tracker()
        self.capture=mss.MSS() if hasattr(mss,'MSS') else mss.mss()
        self.steps=steps
        self.index=first_move(self.steps) if self.steps else 0
        self.bar=None
        self.visible=True
        self.keys=set()
        self.last=None
        root.title(TITLE+' · Лаборатория')
        root.configure(bg='#101e31')
        tk.Label(root,text='Маршрут лаборатории',bg='#101e31',fg='white',
                 font=('Segoe UI',15,'bold')).pack(padx=22,pady=8)
        plan_controls(root)
        self.status=tk.StringVar(value='Вставь код LAB1 из лаборатории')
        tk.Label(root,textvariable=self.status,bg='#101e31',fg='#58ead7',font=('Segoe UI',11)).pack()
        tk.Label(root,text='Открой лабораторию в игре. Голубой круг — исходная позиция.\n'
                 'Перетащи персонажа к жёлтому прицелу. Листай карту в игре.\n'
                 'Ctrl + → вперёд    Ctrl + ← назад    Ctrl + ↑ скрыть / показать\n'
                 'Шаги подтверждаются вручную. Исходные места взяты из снимка.',
                 bg='#101e31',fg='white',justify='left').pack(padx=16,pady=10)
        controls=tk.Frame(root,bg='#101e31')
        controls.pack()
        for title,step in [('← Назад',-1),('Далее →',1)]:
            tk.Button(controls,text=title,command=lambda d=step:self.advance(d)).pack(side='left',padx=4)
        tk.Button(controls,text='Перейти в игру',command=focus_game).pack(side='left',padx=4)
        self.make_window()
        self.tick()

    def make_window(self):
        root=self.root
        self.win=tk.Toplevel(root)
        self.win.withdraw()
        self.win.overrideredirect(True)
        self.win.attributes('-topmost',True,'-transparentcolor',KEY)
        self.canvas=tk.Canvas(self.win,bg=KEY,highlightthickness=0)
        self.canvas.pack(fill='both',expand=True)
        self.win.update_idletasks()
        self.hwnd=user.GetParent(self.win.winfo_id())
        self.apply_style()

    def apply_style(self):
        hwnd=self.hwnd
        user.SetWindowLongW(hwnd,-20,user.GetWindowLongW(hwnd,-20)|0x80000|0x20|0x80|0x8000000)
        user.SetWindowDisplayAffinity(hwnd,0x11)

    def advance(self,delta):
        self.index=max(0,min(len(self.steps),self.index+delta))

    def tick(self):
        if not self.steps:
            self.timer=self.root.after(200,self.tick)
            return
        rect=game_rect()
        keys={i for i in (37,38,39) if user.GetAsyncKeyState(i)&0x8000}
        pressed=keys-self.keys
        self.keys=keys
        if rect and user.GetAsyncKeyState(17)&0x8000:
            if 38 in pressed:
                self.visible=not self.visible
            self.advance((39 in pressed)-(37 in pressed))
        pan=None
        if rect and self.visible:
            x,y,w,h=rect
            try:
                shot=self.capture.grab((x,y,x+w,y+h))
                image=Image.frombytes('RGB',(w,h),shot.bgra,'raw','BGRX')
                found=locate_canvas(self.tracker,image,self.bar)
                if found:
                    self.bar,(left,top,w,h),pan=found
                    x,y=x+left,y+top
                    rect=(x,y,w,h)
            except mss.exception.ScreenShotError:
                pass
        if pan is None:
            if self.last is not None:
                self.win.withdraw()
            self.last=None
        else:
            if self.last is None:
                self.win.geometry('%dx%d%+d%+d'%(w,h,x,y))
                self.win.deiconify()
                self.win.update_idletasks()
                self.apply_style()
            user.SetWindowPos(self.hwnd,-1,x,y,w,h,0x10|0x40)
            cursor=wt.POINT()
            user.GetCursorPos(ct.byref(cursor))
            mouse=(round((cursor.x-x)*960/w)+pan,round((cursor.y-y)*540/h))
            state=(rect,pan,self.index,mouse)
            if state!=self.last:
                self.draw(w/960,pan,mouse)
                self.last=state
        self.status.set(('Скрыто · Ctrl + ↑' if not self.visible else 'Переключись в окно игры' if not rect else 'Открой плату лаборатории' if pan is None else 'Карта найдена')+
                        ' · %d/%d'%(self.index,len(self.steps)))
        self.timer=self.root.after(40 if rect and pan is not None else 200,self.tick)

    def draw(self,k,pan,mouse):
        c=self.canvas
        c.delete('all')
        def line(*p,colour,arrow='none'):
            for col,w in [('#101626',5),(colour,2)]:
                c.create_line(*(round(n*k) for n in p),fill=col,width=max(1,w*k),arrow=arrow)
        def label(x,y,text,col):
            item=c.create_text(x*k,y*k,text=text,fill=col,font=('Segoe UI',-max(10,round(13*k)),'bold'))
            a,b,d,e=c.bbox(item)
            c.tag_lower(c.create_rectangle(a-5,b-3,d+5,e+3,fill='#101626',outline=col),item)
        gold,blue='#ffda47','#48faff'
        if self.index==len(self.steps):
            label(390,28,'Все шаги отмечены · проверь связи в игре · Ctrl + ← назад',gold)
            return
        s=self.steps[self.index]
        x,y=s['end']
        dx,dy=x-mouse[0],y-mouse[1]
        title='%d/%d   #%d %s   →   X %d  Y %d   ·   Ctrl + ← / →   ·   Ctrl + ↑ скрыть'%(
            self.index+1,len(self.steps),s['slot'],s['name'],x,y)
        if s.get('temporary'):
            title='ЭТАП · '+title
        if s.get('start')==s['end']:
            title='Уже на месте · '+title
        label(410,22,title,gold)
        tx=x-pan
        if s.get('start'):
            sx,sy=s['start'][0]-pan,s['start'][1]
            if 0<=sx<=771:
                if 0<=tx<=771 and abs(tx-sx)+abs(y-sy)>40:
                    line(sx,sy,tx,y,colour=gold,arrow='last')
                c.create_oval((sx-27)*k,(sy-43)*k,(sx+27)*k,(sy+12)*k,outline=blue,width=3)
                label(sx,sy+23,'#%d'%s['slot'],blue)
            else:
                label(110 if sx<0 else 680,62,'← Персонаж' if sx<0 else 'Персонаж →',blue)
        if not 0<=tx<=771:
            label(390,62,'← Цель левее' if tx<0 else 'Цель правее →',gold)
        else:
            colour='#65ff81' if dx==dy==0 else gold
            for sign in (-1,1):
                line(tx+sign*3,y,tx+sign*18,y,colour=colour)
                line(tx,y+sign*3,tx,y+sign*18,colour=colour)
            label(390,57,'До цели   X %+d   Y %+d'%(dx,dy),colour)


class CogGuide(Guide):
    def __init__(self,root,tracker):
        self.root=root
        self.visible=True
        self.keys=set()
        self.bar=None
        self.tracker=tracker
        self.reader=None
        self.viewport=None
        self.live=False
        self.auto=AutoCogs(GameMouse(user))
        self.hotkeys=SimpleQueue()
        self.end_keys=Event()
        self.notice_until=0
        self.use_memory=tk.BooleanVar(value=True)
        self.capture=mss.MSS() if hasattr(mss,'MSS') else mss.mss()
        root.title(TITLE+' · Шестерёнки')
        root.configure(bg='#101e31')
        tk.Label(root,text='Шестерёнки',bg='#101e31',fg='white',
                 font=('Segoe UI',15,'bold')).pack(pady=8)
        tk.Label(root,text='Скопируй код после расчёта на сайте и начни с исходной доски.\n'
                 'Дождись «Готов к F8». Персонажи и шестерёнки сверяются автоматически.\n'
                 'Если страница не определилась, нажми Ctrl + номер открытой страницы.\n'
                 'Ctrl + ↑ скрыть / показать. В режиме «Экран» Ctrl + → / ← листают шаги.',
                 bg='#101e31',fg='white',justify='left').pack(padx=18,pady=6)
        plan_controls(root)
        tk.Label(root,text='F8 в игре · начать / остановить автообмены     Esc · стоп',
                 bg='#101e31',fg='#ffda47',font=('Segoe UI',11,'bold')).pack(pady=5)
        tk.Checkbutton(root,text='Сверять шестерёнки по памяти игры · только чтение',
                       variable=self.use_memory,bg='#101e31',fg='white',selectcolor='#101e31',
                       command=self.stop_reader).pack(pady=5)
        tk.Button(root,text='Перейти в игру',command=focus_game).pack(pady=4)
        self.status=tk.StringVar(value='Нужен код COG1')
        tk.Label(root,textvariable=self.status,bg='#101e31',fg='#58ead7',
                 font=('Segoe UI',11)).pack(pady=12)
        self.make_window()
        Thread(target=self.poll_hotkeys,daemon=True).start()
        self.tick()

    def poll_hotkeys(self):
        # Tk can be busy resizing a frame. Only sample F8 and Esc.
        held={k for k in (119,27) if user.GetAsyncKeyState(k)&0x8000}
        while not self.end_keys.wait(.015):
            current={k for k in (119,27) if user.GetAsyncKeyState(k)&0x8000}
            if current-held:
                self.hotkeys.put((user.GetForegroundWindow(),monotonic(),current-held))
            held=current

    def stop_reader(self):
        if self.auto.state:
            self.auto.stop("Авто остановлено")
        if self.reader:
            self.reader.close()
            self.reader=None
        self.live=False
        if self.tracker:
            self.tracker.pending=self.tracker.live_ids=None

    def tick(self):
        try:
            self.update_board()
        except Exception:
            self.auto.stop('Авто остановлено · ошибка проверки')
            raise

    def update_board(self):
        t=self.tracker
        hwnd=user.GetForegroundWindow() if t else None
        rect=game_rect(hwnd) if hwnd else None
        keys={i for i in (37,38,39,27,*range(49,57)) if user.GetAsyncKeyState(i)&0x8000}
        hot=set()
        while not self.hotkeys.empty():
            window,at,edges=self.hotkeys.get()
            if window==hwnd and (self.auto.state or monotonic()-at<.6):
                hot.update(edges)
        start=rect and self.visible and 119 in hot and not self.auto.state and 27 not in keys and 27 not in hot
        if self.auto.state and (not rect or 119 in hot or 27 in keys or 27 in hot):
            self.auto.stop('Авто остановлено')
        pressed=keys-self.keys if rect and user.GetAsyncKeyState(17)&0x8000 else set()
        self.keys=keys
        if 38 in pressed:
            self.visible=not self.visible
        found=None
        memory=self.use_memory.get()
        snapshot=self.reader.current() if memory and self.reader else None
        if rect and self.visible:
            x,y,w,h=rect
            # In live mode the screen only establishes viewport geometry and
            # checks periodically that the workbench is still on screen.
            action_due=self.auto.state in ("ready","press") and monotonic()>=self.auto.next_at
            if (not start and not action_due and memory and self.viewport
                    and (not self.auto.state or self.live and snapshot and snapshot[2])
                    and self.viewport[0]==rect and monotonic()<self.viewport[1]):
                found=self.viewport[2]
            else:
                try:
                    shot=self.capture.grab((x,y,x+w,y+h))
                    image=Image.frombytes('RGB',(w,h),shot.bgra,'raw','BGRX')
                    found=locate_canvas(t,image,self.bar)
                    self.viewport=(rect,monotonic()+.55,found) if found else None
                except mss.exception.ScreenShotError:
                    self.viewport=None
        if found:
            self.bar,(left,top,w,h),_=found
            bind=next((k-48 for k in pressed if 49<=k<=56),0)
            drag=bool(user.GetAsyncKeyState(1)&0x8000)
            if memory:
                pid=wt.DWORD()
                user.GetWindowThreadProcessId(hwnd,ct.byref(pid))
                if self.reader and self.reader.parent!=pid.value:
                    self.stop_reader()
                    snapshot=None
                if not self.reader:
                    self.reader=LiveBoard(pid.value,t.original,t.moves)
                self.reader.resume()
                self.live=t.sync_memory(snapshot,bind,drag,self.reader.searching)
            else:
                self.live=False
                t.observe(bind,drag)
                t.status='Экран · '+t.status
                if 37 in pressed or (39 in pressed and t.allowed):
                    t.move(-1 if 37 in pressed else 1)
                    t.status='Сверяю доску…'
            viewport=(x+left,y+top,w,h)
            if start:
                self.notice_until=monotonic()+3
                if drag:
                    self.auto.stop('F8 · отпусти мышь и нажми снова')
                elif memory and not snapshot:
                    self.auto.stop('F8 · дождись «Готов к F8»')
                else:
                    self.auto.start(hwnd,viewport,t,snapshot if self.live else None)
            if self.auto.message.startswith('F8 ·') and monotonic()>self.notice_until:
                self.auto.message=''
            if self.auto.state:
                self.auto.tick(hwnd,viewport,t,snapshot if self.live else None)
            if self.auto.state:
                t.status='АВТО · F8 / Esc стоп · '+t.status
            elif self.auto.message:
                t.status=self.auto.message+' · '+t.status
            elif self.live and (t.view or t.page_hint) and not drag and verified(t,snapshot):
                t.status='Готов к F8 · '+t.status
            if not self.win.winfo_viewable():
                self.win.geometry('%dx%d%+d%+d'%(w,h,x+left,y+top))
                self.win.deiconify()
                self.win.update_idletasks()
                self.apply_style()
            user.SetWindowPos(self.hwnd,-1,x+left,y+top,w,h,0x10|0x40)
            frame=(t,viewport,t.index,t.status,t.visible,t.page_hint,t.view,bool(self.auto.state))
            if frame!=getattr(self,'last_frame',None):
                self.draw_cogs(w/960)
                self.last_frame=frame
        else:
            self.last_frame=None
            self.win.withdraw()
            if self.auto.state:
                self.auto.stop("Авто остановлено · доска не найдена")
            if self.reader:
                self.reader.pause()
                self.viewport=None
                self.live=False
                t.pending=None
            if t:
                t.allowed=False
                t.after=t.stable=0
                t.status='Скрыто · Ctrl + ↑' if not self.visible else 'Открой доску в игре · проверь актуальность плана'
        if t:
            label=f'{t.index}/{len(t.moves)} · {t.status}'
            if self.status.get()!=label:
                self.status.set(label)
        self.timer=self.root.after(85 if found else 240,self.tick)

    def draw_cogs(self,k):
        t,c=self.tracker,self.canvas
        c.delete('all')
        def text(x,y,msg,color):
            item=c.create_text(x*k,y*k,text=msg,fill=color,font=('Segoe UI',-max(10,round(13*k)),'bold'))
            a,b,d,e=c.bbox(item)
            c.tag_lower(c.create_rectangle(a-4,b-2,d+4,e+2,fill='#101626',outline=color),item)
        gold,blue='#ffda47','#48faff'
        label=f'{min(t.index+1,len(t.moves))}/{len(t.moves)}'
        if t.visible:
            label+=f' · стр. {t.visible}'
        text(465,26,label+' · '+t.status,gold)
        if self.auto.state:
            return
        if t.page_hint:
            current,target=t.page_hint
            # In the 960×540 game viewport, arrows sit at x=6 / 116, y=309.
            # Point outward at the button while leaving the page label readable.
            right=target>current
            tip,base,x=(133,113,98) if right else (7,27,42)
            c.create_polygon(tip*k,319*k,base*k,308*k,base*k,330*k,
                             fill=gold,outline='#101626',width=max(1,2*k))
            text(x,319,str(target),gold)
        if t.view:
            a,b=t.view
            if self.live or t.cells[a]==t.cells[b]:
                text(465,51,'1 · '+t.describe(a)+'     →     2 · '+t.describe(b),blue)
            points=[]
            for key in t.view:
                x,y=origin(key)
                points.extend([(x+23)*k,(y+23)*k])
            for color,width in [('#101626',5),(gold,2)]:
                c.create_line(*points,fill=color,width=max(1,width*k),arrow='last')
            for n,(key,color) in enumerate(zip(t.view,(blue,gold)),1):
                x,y=origin(key)
                c.create_rectangle((x+1)*k,(y+1)*k,(x+45)*k,(y+45)*k,outline=color,width=max(2,3*k))
                text(x+6,y+6,str(n),color)


def identify_plan(code):
    code=code.strip()
    if code.startswith('LAB1.'):
        return 'lab',decode_lab(code)
    if code.startswith('COG1.'):
        return 'cogs',CogTracker(code)
    raise ValueError('Скопируй код оверлея из лаборатории или шестерёнок.')


def paste_plan(root):
    # Fully validate the new plan before stopping the current guide.
    try:
        mode,plan=identify_plan(root.clipboard_get())
    except tk.TclError:
        messagebox.showerror(TITLE,'В буфере обмена нет текста.')
        return
    except (ValueError,OSError) as exc:
        messagebox.showerror(TITLE,str(exc))
        return
    switch(root,mode,plan)


def plan_controls(root):
    tk.Button(root,text='Вставить код',command=lambda:paste_plan(root),
              font=('Segoe UI',11,'bold'),bg='#58ead7',fg='#101e31',
              width=24,relief='flat',pady=6).pack(padx=18,pady=8)
    link=tk.Label(root,text='Открыть маршрут из JSON',bg='#101e31',fg='#b2cfe7',
                  cursor='hand2',font=('Segoe UI',9,'underline'))
    link.pack(pady=(0,12))
    link.bind('<Button-1>',lambda event:switch(root,choose()))


def switch(root,mode,plan=None):
    if not mode:
        return
    if mode not in ('menu','lab','cogs'):
        try:
            plan=load(mode)
            mode='lab'
        except (ValueError,OSError,RecursionError) as exc:
            messagebox.showerror(TITLE,str(exc))
            if not getattr(root,'guide',None):
                switch(root,'menu')
            return
    old=getattr(root,'guide',None)
    if old:
        root.after_cancel(old.timer)
        if isinstance(old,CogGuide):
            old.end_keys.set()
            old.stop_reader()
        old.capture.close()
    for child in root.winfo_children():
        child.destroy()
    root.guide=None
    try:
        if mode=='cogs':
            root.guide=CogGuide(root,plan)
        elif mode=='menu':
            root.title(TITLE)
            root.configure(bg='#101e31')
            tk.Label(root,text=TITLE,bg='#101e31',fg='white',font=('Segoe UI',15,'bold')).pack(padx=24,pady=(18,4))
            tk.Label(root,text='IdleOn miniToolBox',bg='#101e31',fg='#58ead7').pack(pady=(0,8))
            tk.Label(root,text='Скопируй код из лаборатории или шестерёнок.\nРежим определится автоматически.',
                     bg='#101e31',fg='white').pack(padx=22,pady=6)
            plan_controls(root)
        else:
            root.guide=Guide(root,plan or [])
    except Exception as exc:
        if mode=='menu':
            raise
        messagebox.showerror('IdleOn',str(exc))
        switch(root,'menu')


def choose():
    return filedialog.askopenfilename(title='Маршрут из оптимизатора',filetypes=[('Маршрут','*.json')])


if __name__=='__main__':
    user,kernel=ct.windll.user32,ct.windll.kernel32
    kernel.OpenProcess.restype=wt.HANDLE
    kernel.QueryFullProcessImageNameW.argtypes=[wt.HANDLE,wt.DWORD,wt.LPWSTR,ct.POINTER(wt.DWORD)]
    kernel.CloseHandle.argtypes=[wt.HANDLE]
    try:
        ct.windll.shcore.SetProcessDpiAwareness(2)
    except OSError:
        user.SetProcessDPIAware()
    root=tk.Tk()
    root.bind('<Control-v>',lambda event:paste_plan(root))
    root.withdraw()
    mode=sys.argv[1] if len(sys.argv)>1 else 'menu'
    switch(root,mode)
    root.deiconify()
    try:
        root.mainloop()
    finally:
        if isinstance(root.guide,CogGuide):
            root.guide.end_keys.set()
            root.guide.stop_reader()
