"""User-started Windows mouse actions for verified workbench steps."""
import ctypes as ct
from ctypes import wintypes as wt
from time import monotonic
from cog_tracker import origin
from cog_memory import near


class GameMouse:
    def __init__(self,user):
        self.user=user
        self.last=None
        self.down=False

    def position(self,hwnd,x,y):
        if self.user.GetForegroundWindow()!=hwnd:
            raise OSError
        # Reject unrelated windows covering any target, including popups.
        hit=self.user.WindowFromPoint(wt.POINT(x,y))
        if not hit or self.user.GetAncestor(hit,2)!=hwnd:
            raise OSError
        actual=wt.POINT()
        if self.last:
            if not self.user.GetCursorPos(ct.byref(actual)):
                raise OSError
            if max(abs(x-y) for x,y in zip(self.last,(actual.x,actual.y)))>5:
                raise OSError
        if not self.user.SetCursorPos(x,y):
            raise OSError
        self.last=(x,y)

    def press(self,hwnd):
        if self.user.GetForegroundWindow()!=hwnd or self.user.GetAsyncKeyState(1)&0x8000:
            raise OSError
        self.down=True
        self.user.mouse_event(2,0,0,0,0)

    def release(self):
        if self.down:
            self.user.mouse_event(4,0,0,0,0)
            self.down=False


def center(key):
    x,y=origin(key)
    return x+23,y+23


def verified(t,snapshot):
    if not snapshot or not snapshot[2] or snapshot[0]!=t.live_ids:
        return False
    ids,values,_=snapshot
    for k in ids:
        if t.cells[k]==-1 and (not t.stats[k] or ids[k]>=0):
            return False
        if t.stats[k] is None:
            if t.cells[k]!=0 or values[k]!=(0,0,0):
                return False
        elif not near(t.stats[k],values[k]):
            return False
    return True


class AutoCogs:
    def __init__(self,mouse):
        self.mouse=mouse
        self.state=None
        self.message=''

    def stop(self,message=''):
        self.mouse.release()
        self.mouse.last=None
        self.state=None
        self.message=message

    def start(self,hwnd,rect,t,snapshot):
        if not snapshot:
            return self.stop('F8 · включи сверку по памяти игры')
        if not snapshot[2]:
            return self.stop('F8 · жду номер страницы запаса')
        if not verified(t,snapshot) or not (t.page_hint or t.view):
            return self.stop('F8 · дождись подтверждения доски')
        cells=t.cells.copy()
        for a,b in t.moves[t.index:]:
            if (a<96<=b and cells[a]==-1) or (b<96<=a and cells[b]==-1):
                return self.stop('План убирает персонажа с доски · пересчитай маршрут')
            cells[a],cells[b]=cells[b],cells[a]
        self.turns=0
        self.hwnd,self.rect=hwnd,rect
        self.state='ready'
        self.message=''
        self.next_at=monotonic()+.35
        self.index=t.index
        self.page=snapshot[2]

    def position(self,xy):
        x,y,w,h=self.rect
        self.mouse.position(self.hwnd,x+round(xy[0]*w/960),y+round(xy[1]*h/540))

    def tick(self,hwnd,rect,t,snapshot):
        if not self.state:
            return
        try:
            self.step(hwnd,rect,t,snapshot,monotonic())
        except OSError:
            self.stop('Остановлено · изменилось окно или положение мыши')
        except Exception:
            self.stop('Остановлено · проверь доску')
            raise

    def step(self,hwnd,rect,t,snapshot,now):
        if (hwnd,rect)!=(self.hwnd,self.rect):
            return self.stop('Остановлено · изменилось окно')
        if not snapshot or not snapshot[2]:
            # On release the game can briefly replace its UI records. No
            # further input until the original action is fully confirmed.
            if self.state=='wait' and now<self.deadline:
                return
            if self.state=='turn' and now<self.turn_deadline:
                return
            return self.stop('Остановлено · нет подтверждения страницы')
        # A late second page event may arrive even after the pointer has
        # moved to the next source. Discard its coordinates before pressing.
        if self.turns and self.state in ('turn','ready','press'):
            if t.index!=self.index or not verified(t,snapshot) or not 1<=snapshot[2]<=8:
                return self.stop('Остановлено · изменились ячейки или страница')
            if now>=self.turn_deadline:
                return self.stop('Нет подтверждения страницы · проверь запас')
            if snapshot[2]!=self.page:
                self.page=snapshot[2]
                self.state='ready'
                self.next_at=now+.32
                return
            if self.state=='turn':
                return
        if now<self.next_at:
            return
        if self.state=='wait':
            if now>=self.deadline:
                return self.stop('Нет подтверждения · проверь последний шаг')
            if t.index not in (self.index,self.want_index) or snapshot[2] not in (self.page,self.want_page):
                return self.stop('Неожиданное изменение доски или страницы')
            if t.index!=self.want_index or snapshot[2]!=self.want_page or not verified(t,snapshot):
                return
            if t.index==len(t.moves):
                return self.stop('Готово · все обмены подтверждены')
            self.state='ready'
            self.index,self.page=self.want_index,self.want_page
            self.next_at=now+.28
            return
        if t.index!=self.index or snapshot[2]!=self.page:
            return self.stop('Остановлено · изменился план или страница')
        if self.state=='ready':
            if not verified(t,snapshot):
                return self.stop('Остановлено · доска не совпадает с планом')
            if t.page_hint:
                current,target=t.page_hint
                if current!=self.page or current==target:
                    return self.stop('Проверь страницу')
                if not self.turns:
                    self.limit=abs(target-current)+3
                if self.turns>=self.limit:
                    return self.stop('Не удалось попасть на нужную страницу · проверь запас')
                self.source=(124 if target>current else 15,319)
                self.destination=None
            elif t.view and t.view==tuple(t.moves[self.index]):
                a,b=t.view
                if not t.cells[a] and not t.cells[b]:
                    return self.stop('Не удалось определить обе ячейки')
                if not t.cells[a]:
                    a,b=b,a
                self.source,self.destination=center(a),center(b)
                self.want_index,self.want_page=self.index+1,self.page
            else:
                return self.stop('Остановлено · нет проверенного шага')
            self.position(self.source)
            self.state='press'
        elif self.state=='press':
            if not verified(t,snapshot):
                return self.stop('Остановлено · изменились ячейки')
            self.position(self.source)
            if self.destination is None:
                # Do not hold the page button across a capture or a UI tick.
                try:
                    self.mouse.press(hwnd)
                finally:
                    self.mouse.release()
                self.turns+=1
                self.turn_deadline=now+3
                self.state='turn'
            else:
                self.turns=0
                self.mouse.press(hwnd)
                self.state='drag'
        elif self.state=='drag':
            self.position(self.destination)
            self.state='release'
        elif self.state=='release':
            self.position(self.destination or self.source)
            self.mouse.release()
            self.state='wait'
            self.deadline=now+3.0
        self.next_at=now+.06
