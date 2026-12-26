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

    def test_invalid(self):
        for move in ([96,0],[1,228],[108,124],[0,0]):
            self.plan[2]=[move]
            with self.assertRaises(ValueError):
                self.tracker()


if __name__=='__main__':
    unittest.main()
