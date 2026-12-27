import base64
import json
import sys
import unittest
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cog_tracker import CogTracker, ICONS, origin, page


class TestCogs(unittest.TestCase):
    def setUp(self):
        names=['','Cog_Nooby','Average_Ultimate','Adjacent_Decent']
        self.tiles={}
        for i,name in enumerate(names[1:],1):
            with Image.open(ICONS/(name+'.png')) as im:
                self.tiles[i]=im.convert('RGBA')
        self.cells=[1]*96+[0]*12+[2]*15+[3]*15+[0]*90
        self.plan=[names,self.cells,[[1,108],[1,123],[0,2]],{'0':[20,0,1]}]
        self.t=self.tracker()

    def tracker(self):
        return CogTracker('COG1.'+base64.b64encode(json.dumps(self.plan).encode()).decode())

    def show(self,n,frames=3,bind=0):
        im=Image.new('RGB',(960,540),'#563812')
        ImageDraw.Draw(im).text((40,311),'PAGE '+str(n),fill='white')
        for k,i in enumerate(self.cells):
            if i and page(k) in (0,n):
                im.paste(self.tiles[i],origin(k),self.tiles[i])
        self.assertEqual(self.t.locate(im.resize((1440,810),Image.Resampling.NEAREST)),0)
        for _ in range(frames):
            self.t.observe(bind)

    def test_follow(self):
        t=self.t
        self.show(2)
        self.assertEqual(t.visible,2)
        self.assertIsNone(t.view)
        t.move(1)
        self.assertEqual(t.index,0)
        self.show(1)
        self.assertEqual(t.view,(1,108))
        self.cells[1]=3
        self.show(1)
        self.assertIsNone(t.view)
        self.assertEqual(t.index,0)
        self.cells[1],self.cells[108]=2,1
        self.show(1,2)
        self.assertEqual(t.index,0)
        self.show(1,1)
        self.assertEqual(t.index,1)
        self.show(1)
        self.assertIsNone(t.view)
        self.show(2)
        self.assertEqual(t.view,(1,123))
        self.cells[1],self.cells[123]=3,2
        self.show(2)
        self.show(2,8)
        self.assertEqual(t.index,2)
        self.assertEqual(t.view,(0,2))
        t.move(1)
        self.assertEqual(t.index,3)
        self.assertEqual(t.stats[2],[20,0,1])
        t.move(-1)
        self.assertEqual(t.stats[0],[20,0,1])
        self.assertEqual(t.cells,self.cells)

    def test_ambiguous_page(self):
        self.cells[123:138]=self.cells[108:123]
        self.t=self.tracker()
        self.show(1)
        self.assertIsNone(self.t.view)
        self.show(1,bind=1)
        self.assertEqual(self.t.view,(1,108))
        self.show(2)
        self.assertIsNone(self.t.view)
        self.assertIsNone(self.t.locate(Image.new('RGB',(960,540))))

    def test_live_swap_undo_skipped_frame_and_wrong_move(self):
        slots=[1,108,123,0,2]
        self.plan[3]={str(i):[i+10,5,7] for i in slots}
        t=self.tracker()
        ids={k:k+500 for k in slots}
        values={i:t.stats[i] for i in slots}
        def observe(n):
            for _ in range(2):
                self.assertTrue(t.observe_live((ids.copy(),values.copy(),n),0,False))
        def swap(a,b):
            ids[a],ids[b]=ids[b],ids[a]
            values[a],values[b]=values[b],values[a]
        observe(2)
        self.assertIsNone(t.view)
        observe(1)
        self.assertEqual(t.view,(1,108))
        swap(1,123)
        observe(1)
        self.assertEqual(t.index,0)
        self.assertIsNone(t.view)
        swap(1,123)
        swap(1,108)
        swap(1,123)
        observe(2)
        self.assertEqual(t.index,2)
        self.assertEqual(t.view,(0,2))
        swap(1,123)
        observe(2)
        self.assertEqual(t.index,1)
        self.assertEqual(t.view,(1,123))
        ids={i:v+700 for i,v in ids.items()}
        observe(2)
        self.assertEqual(t.index,1)
        swap(1,123)
        swap(0,2)
        observe(2)
        self.assertEqual(t.index,3)

    def test_identical_stats_swap_follows_references(self):
        self.plan[2]=[[0,2]]
        self.plan[3]={'0':[100,30,7],'2':[100,30,7]}
        t=self.tracker()
        values={i:t.stats[i] for i in (0,2)}
        self.assertTrue(t.align(({0:51,2:61},values)))
        self.assertEqual(t.index,0)
        self.assertTrue(t.align(({0:61,2:51},values)))
        self.assertEqual(t.index,1)

    def test_dynamic_digits_do_not_affect_match(self):
        self.show(1)
        before=self.t.error(108,2)
        x,y=origin(108)
        self.t.frame[y+29:y+46,x:x+44]=255
        self.assertEqual(before,self.t.error(108,2))
        self.assertEqual(self.t.detect_page(),1)

    def test_stale_plan_does_not_advance(self):
        self.plan[2]=[[1,108]]
        self.plan[3]={'1':[55,15,12],'108':[11,5,16]}
        t=self.tracker()
        self.assertEqual(t.align(({1:101,108:121},{1:[0,0,2],108:[11,5,16]})),'stale')
        self.assertEqual(t.index,0)

    def test_shelf_sequence_and_page_hints(self):
        # Repeated exchanges and reversals in the first three shelf slots.
        keys=(108,109,110)
        self.plan[2]=[[108,109],[109,110],[1,123]]
        self.plan[3]={str(k):[k,5,20] for k in (*keys,1,123)}
        t=self.tracker()
        ids={k:k+500 for k in (*keys,1,123)}
        values={i:t.stats[i] for i in ids}
        def show(n):
            for _ in range(2):
                self.assertTrue(t.observe_live((ids.copy(),values.copy(),n),0,False))
        for a,b in [(108,109),(108,109),(108,109),(109,110)]:
            show(1)
            ids[a],ids[b]=ids[b],ids[a]
            values[a],values[b]=values[b],values[a]
        for n in (1,2,3,4,3,2,1):
            show(n)
            self.assertEqual(t.index,2)
            self.assertEqual(t.page_hint,(n,2) if n!=2 else None)
            self.assertEqual(t.view,None if n!=2 else (1,123))

    def test_reference_churn_on_stationary_player(self):
        self.plan[2]=[[1,108]]
        self.plan[1][1]=-1
        self.plan[3]={'108':[90,20,1]}
        t=self.tracker()
        for i in range(10):
            t.observe_live(({1:i,108:90},{1:[30,10,0],108:[90,20,1]},1),0,False)
        self.assertEqual(t.index,0)
        self.assertEqual(t.view,(1,108))
        for i in range(10):
            t.observe_live(({1:90,108:i},{1:[90,20,1],108:[30,10,0]},1),0,False)
        self.assertEqual(t.index,1)

    def test_replaced_display_table(self):
        from unittest.mock import Mock,patch
        from cog_memory import panel_page
        board=Mock(base=0)
        words=[0]*49
        words[1],words[5],words[10]=280,2,101
        with patch('cog_memory.CogMap.refs',return_value=(5,)):
            for n in (1,2,3,4,3,2,1):
                words[8]=2*(n-1)
                self.assertEqual(panel_page(board,words,(57).to_bytes(4,'little')),n)
        with patch('cog_memory.CogMap.refs',return_value=None):
            self.assertEqual(panel_page(board,words,(57).to_bytes(4,'little')),0)

    def test_memory_gap_handles_player_chain_without_manual_input(self):
        self.plan[1][2]=self.plan[1][3]=-1
        self.plan[2]=[[1,2],[1,3],[1,4],[1,5]]
        self.plan[3]={'1':[100,0,0],'2':[1,0,0],'3':[2,0,0],'4':[40,0,0],'5':[50,0,0]}
        t=self.tracker()
        ids={1:101,2:-1,3:-2,4:104,5:105}
        values={i:t.stats[i] for i in ids}
        def refresh():
            for _ in range(2):
                self.assertTrue(t.sync_memory((ids.copy(),values.copy(),1),0,False,False))
        refresh()
        self.assertEqual(t.view,(1,2))
        self.assertFalse(t.sync_memory(None,0,False,True))
        self.assertIsNone(t.view)
        self.assertFalse(t.allowed)
        self.assertNotIn('Ctrl',t.status)
        for a,b in t.moves[:3]:
            ids[a],ids[b]=ids[b],ids[a]
            values[a],values[b]=values[b],values[a]
        refresh()
        self.assertEqual(t.index,3)
        self.assertEqual(t.view,(1,5))
        self.assertFalse(t.allowed)
        self.assertEqual(t.stats[4],[-2,0,0])

    def test_reconnect_after_many_swaps_uses_untouched_cells(self):
        self.plan[2]=[[i,108] for i in range(80)]
        self.t=self.tracker()
        self.cells[:80]=[3]*80
        self.show(1)
        self.assertIsNone(self.t.locate(Image.new('RGB',(960,540))))

    def test_stop_while_search_suspended(self):
        from cog_memory import ScanGate
        from threading import Thread
        gate=ScanGate()
        gate.paused.set()
        result=[]
        thread=Thread(target=lambda:result.append(gate.is_set()),daemon=True)
        thread.start()
        thread.join(.03)
        self.assertFalse(result)
        gate.set()
        thread.join(1)
        self.assertEqual(result,[True])

    def test_invalid(self):
        for move in ([96,0],[1,228],[108,124],[0,0]):
            self.plan[2]=[move]
            with self.assertRaises(ValueError):
                self.tracker()


if __name__=='__main__':
    unittest.main()
