"""Steam x64 CogMap reader. No hooks, process writes, memory dumps or network."""
import ctypes as ct
from ctypes import wintypes as wt
import math
import struct
import subprocess
from threading import Event, Thread
from time import monotonic

# IdleOn stores each cog as a Haxe StringMap. Its base values a/c/d are
# separate from the workbench's recalculated display values in _GenINFO[8].
COUNT = 252
HEADER = struct.pack('<I', COUNT*2)


def near(expected, actual):
    return actual is not None and all(math.isclose(x,y,abs_tol=.001,rel_tol=.00001)
                                      for x,y in zip(expected,actual))


class CogMap:
    """Compressed V8 references in the Steam renderer. Fail closed on layout changes."""
    def __init__(self,read,address):
        self.read=read
        self.address=address
        self.base=address & ~0xffffffff

    def obj(self,ref,size):
        if ref%4!=1:
            return b''
        return self.read(self.base+ref-1,size)

    def refs(self,unique=True):
        head=self.read(self.address,16)
        if not head:
            return
        elements,count=struct.unpack_from('<II',head,8)
        if count!=COUNT*2:
            return
        raw=self.obj(elements,8+4*COUNT)
        if not raw:
            return
        capacity=struct.unpack_from('<I',raw,4)[0]
        if not COUNT*2<=capacity<=2048:
            return
        refs=struct.unpack_from('<228I',raw,8)
        if any(r%4!=1 for r in refs) or (unique and len(set(refs))<200):
            return
        return refs

    def find_order(self,prop):
        # CogOrder is another key of the gameAttributes Haxe dictionary.
        for offset in range(-1024,1025):
            item=self.read(prop+12*offset-4,8)
            if not item:
                continue
            key,ref=struct.unpack('<II',item)
            name=self.obj(key,28)
            if (name and struct.unpack_from('<I',name,8)[0]==8 and
                    (name[12:20]==b'CogOrder' or name[12:28]=='CogOrder'.encode('utf-16le'))):
                order=CogMap(self.read,self.base+ref-1)
                if order.refs(unique=False):
                    return order

    def players(self):
        # Only the relative order of player labels is used. Do not retain names.
        refs=self.refs(unique=False)
        if not refs:
            return {}
        if getattr(self,'last_order',None)==refs:
            return self.ranks
        labels={}
        for i,ref in enumerate(refs):
            head=self.obj(ref,28)
            if not head:
                continue
            n=struct.unpack_from('<I',head,8)[0]
            if not 7<n<=80:
                continue
            if head[12:19]==b'Player_':
                size,encoding=n,'latin-1'
            elif head[12:26]=='Player_'.encode('utf-16le'):
                size,encoding=2*n,'utf-16le'
            else:
                continue
            raw=self.obj(ref,12+size)
            if raw:
                labels[i]=raw[12:].decode(encoding,errors='replace').encode('utf-16be')
        if self.refs(unique=False)!=refs:
            return {}
        self.last_order=refs
        self.ranks={k:i+1 for i,k in enumerate(sorted(labels,key=labels.get))}
        return self.ranks

    def stats(self,ref):
        wrapper=self.obj(ref,16)
        if not wrapper:
            return
        h=self.obj(struct.unpack_from('<I',wrapper,12)[0],12)
        if not h:
            return
        props=struct.unpack_from('<I',h,4)[0]
        head=self.obj(props,20)
        if not head:
            return
        length,count,_,capacity=struct.unpack_from('<4I',head,4)
        # NameDictionary includes a short header and three words per bucket.
        offset=length//2-3*(capacity//2)
        if capacity not in (8,16,32,64,128) or not 5<=offset<=10 or count>32:
            return
        raw=self.obj(props,8+2*length)
        if not raw:
            return
        found={}
        for i in range(capacity//2):
            key,value=struct.unpack_from('<II',raw,8+4*offset+12*i)
            name=self.obj(key,16)
            if not name or struct.unpack_from('<I',name,8)[0]!=1 or name[12] not in b'acd':
                continue
            if value&1:
                number=self.obj(value,12)
                if not number:
                    return
                v=struct.unpack_from('<d',number,4)[0]
            else:
                v=value//2
            if not 0<=v<=1e100:
                return
            found[name[12]]=v
        return tuple(found.get(k,0) for k in b'acd')

    def matches(self,expected):
        refs=self.refs()
        if not refs:
            return False
        sample=expected[:16]
        hits=0
        for key,stats in sample:
            if near(stats,self.stats(refs[key])):
                hits+=1
        return hits>=max(2,len(sample)*.25)


class SteamBoard:
    """Only attach to the renderer of the foreground IdleOn client checked by app.py."""
    def __init__(self,parent):
        query="""Get-CimInstance Win32_Process -Filter "name='LegendsOfIdleon.exe'" |
        Where-Object { $_.CommandLine -match '--type=renderer ' -and $_.ParentProcessId -eq %d } |
        Select-Object -ExpandProperty ProcessId""" % int(parent)
        ids=subprocess.check_output(['powershell.exe','-NoProfile','-Command',query],
                                    creationflags=subprocess.CREATE_NO_WINDOW,timeout=6).split()
        if len(ids)!=1 or ct.sizeof(ct.c_void_p)!=8:
            raise OSError('Steam renderer unavailable')
        k=self.k=ct.WinDLL('kernel32',use_last_error=True)
        ptr=ct.c_void_p
        k.OpenProcess.argtypes=[wt.DWORD,wt.BOOL,wt.DWORD]
        k.OpenProcess.restype=ptr
        k.VirtualQueryEx.argtypes=[ptr,ptr,ptr,ct.c_size_t]
        k.VirtualQueryEx.restype=ct.c_size_t
        k.ReadProcessMemory.argtypes=[ptr,ptr,ptr,ct.c_size_t,ptr]
        k.CloseHandle.argtypes=[ptr]
        self.handle=k.OpenProcess(0x410,False,int(ids[0]))  # QUERY_INFORMATION | VM_READ
        if not self.handle:
            raise OSError('Steam renderer unavailable')

    def close(self):
        self.k.CloseHandle(self.handle)

    def read(self,addr,size):
        buf=ct.create_string_buffer(size)
        if self.k.ReadProcessMemory(self.handle,addr,buf,size,None):
            return buf.raw
        return b''

    def blocks(self,stop,bases=None):
        info=ct.create_string_buffer(48)
        addr=0
        chunks=0
        while not stop.is_set() and self.k.VirtualQueryEx(self.handle,addr,info,48):
            base,size,state,protect,kind=struct.unpack_from('<Q16xQIII',info)
            addr=base+size
            if state!=0x1000 or protect!=4 or kind!=0x20000:
                continue
            # Compressed references cannot cross the renderer's 4 GiB cage.
            if bases is not None and not any(base<b+2**32 and addr>b for b in bases):
                continue
            for pos in range(base,addr,1024*1024):
                if stop.is_set():
                    return
                chunks+=1
                if chunks%8==0 and stop.wait(.002):
                    return
                yield pos,self.read(pos,min(1024*1024+16,addr-pos))

    def find(self,expected,stop):
        # Both the true CogMap and _GenINFO[8] have 252 entries. Only a
        # named CogMap property can establish identity. The other is for page info.
        candidates={}
        panels={}
        length=struct.pack('<I',280)
        for pos,data in self.blocks(stop):
            # The display array is replaced on a swap. Locate its owner in
            # one pass instead of searching later for a now stale pointer.
            idx=data.find(length)
            while idx>=0:
                if idx>=4 and idx%4==0 and idx+192<=len(data) and data[idx-4]%4==1 and data[idx+36]%4==1:
                    words=struct.unpack_from('<49I',data,idx-4)
                    display=CogMap(self.read,((pos+idx)&~0xffffffff)+words[10]-1)
                    tag=data[idx+36:idx+40]
                    if panel_page(display,words,tag) and display.refs():
                        panels[pos+idx+36]=(display,tag)
                idx=data.find(length,idx+1)
            idx=data.find(HEADER)
            while idx>=0:
                if idx%4==0 and idx>=12 and data[idx-12]%4==1 and data[idx-8]%4==1 and data[idx-4]%4==1:
                    board=CogMap(self.read,pos+idx-12)
                    if board.matches(expected):
                        candidates[board.address]=board
                idx=data.find(HEADER,idx+1)
        if not candidates or len(candidates)>24:
            return {},{}
        boards={}
        for pos,data in self.blocks(stop,{b.base for b in candidates.values()}):
            for board in candidates.values():
                if board.base!=pos & ~0xffffffff:
                    continue
                tag=struct.pack('<I',board.address-board.base+1)
                idx=data.find(tag)
                while idx>=0:
                    if idx%4==0:
                        address=pos+idx
                        raw=self.read(address-40,196)
                        if raw:
                            words=struct.unpack('<49I',raw)
                            key=board.obj(words[9],24)
                            if (key and struct.unpack_from('<I',key,8)[0]==6 and
                                    (key[12:18]==b'CogMap' or key[12:24]=='CogMap'.encode('utf-16le'))):
                                boards[address]=(board,tag)
                            elif words[1]==280 and panel_page(board,words,tag):
                                panels[address]=(board,tag)
                    idx=data.find(tag,idx+1)
        return boards,panels


def panel_page(board,words,tag):
    # FixedArray header followed by ActorEvents_481._GenINFO. Index 3 is
    # the workbench tab, index 6 the zero-based shelf page, index 45 the display.
    if words[1]!=280 or words[10]%4!=1:
        return 0
    if words[10]!=int.from_bytes(tag,'little'):
        # The tab container survives even when the displayed cog list changes.
        display=CogMap(board.read,board.base+words[10]-1)
        if not display.refs():
            return 0
    def number(v):
        if not v&1:
            return v//2
        raw=board.obj(v,12)
        return struct.unpack_from('<d',raw,4)[0] if raw else None
    n=number(words[8])
    if number(words[5])==1 and number(words[47]) in range(4) and n in range(8):
        return int(n)+1
    return 0


def read_page(process,panels):
    pages=set()
    for ptr,(board,tag) in panels.items():
        raw=process.read(ptr-40,196)
        if raw:
            n=panel_page(board,struct.unpack('<49I',raw),tag)
            if n:
                pages.add(n)
    return pages.pop() if len(pages)==1 else 0


class ScanGate(Event):
    """Suspend a search between chunks without discarding its progress."""
    def __init__(self):
        super().__init__()
        self.paused=Event()

    def is_set(self):
        while self.paused.is_set() and not super().is_set():
            self.wait(.1)
        return super().is_set()


class LiveBoard:
    """Poll a small slot array off the UI thread, re-locating it after V8 compaction."""
    def __init__(self,parent,stats,moves):
        self.parent=parent
        self.snapshot=None
        self.stop=ScanGate()
        self.slots=sorted({key for pair in moves for key in pair})
        self.expected=[(i,v) for i,v in enumerate(stats) if v and v[0]>=0 and any(v)]
        anchors=[pair for pair in self.expected if pair[0] not in self.slots]
        if len(anchors)>=3:
            self.expected=anchors
        self.searching=len(self.expected)>=3
        if self.searching:
            Thread(target=self.poll,daemon=True).start()

    def close(self):
        self.stop.set()

    def pause(self):
        self.stop.paused.set()
        self.snapshot=None

    def resume(self):
        if self.stop.paused.is_set():
            self.snapshot=None
            self.stop.paused.clear()

    def current(self):
        snap=self.snapshot
        if not self.stop.paused.is_set() and snap and monotonic()-snap[0]<.65:
            return snap[1:]

    def poll(self):
        try:
            process=SteamBoard(self.parent)
        except (OSError,subprocess.SubprocessError,ValueError):
            self.searching=False
            return
        try:
            retry=3
            while not self.stop.is_set():
                self.searching=True
                boards,panels=process.find(self.expected,self.stop)
                if not boards:
                    # The game can relocate the arrays in the middle of a scan.
                    if self.stop.wait(retry):
                        return
                    retry=min(60,retry*2)
                    continue
                retry=3
                self.searching=False
                orders={ptr:b.find_order(ptr) for ptr,(b,_) in boards.items()}
                previous={}
                active=None
                last=None
                values={}
                missing_since=None
                while not self.stop.is_set():
                    now={}
                    for ptr,(board,tag) in boards.items():
                        if process.read(ptr,4)!=tag:
                            continue
                        refs=board.refs()
                        if not refs:
                            continue
                        now[ptr]=tuple(refs[i] for i in self.slots)
                        # Stale copies can survive a GC. Prefer a record set that
                        # actually changed while the guide was running.
                        if ptr in previous and previous[ptr]!=now[ptr]:
                            active=ptr
                    if not now or (active is not None and active not in now):
                        break
                    previous=now
                    ptr=active if active is not None else next(iter(now))
                    raw_ids=now[ptr]
                    order=orders[ptr]
                    ranks=order.players() if order else {}
                    ids=tuple(-ranks[i] if i in ranks else ref for i,ref in zip(self.slots,raw_ids))
                    if last!=ids or None in values.values():
                        board=boards[ptr][0]
                        # Reuse unchanged cells only. Verify both ends of every
                        # swap again, including records that moved after GC.
                        fresh={i:(ref,0,0) if ref<0 else
                               values[i] if last and last[j]==ref and values[i] is not None else board.stats(ref)
                                for j,(i,ref) in enumerate(zip(self.slots,ids))}
                        check=board.refs()
                        if not check or tuple(check[i] for i in self.slots)!=raw_ids:
                            self.stop.wait(.04)
                            continue
                        last,values=ids,fresh
                    page=read_page(process,panels)
                    if page:
                        missing_since=None
                    elif missing_since is None:
                        missing_since=monotonic()
                    elif monotonic()-missing_since>12:
                        break
                    self.snapshot=(monotonic(),dict(zip(self.slots,ids)),values,page)
                    if self.stop.wait(.09):
                        break
                self.snapshot=None
                self.stop.wait(1)
        finally:
            self.searching=False
            process.close()
