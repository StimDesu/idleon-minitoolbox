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

    def test_invalid(self):
        for move in ([96,0],[1,228],[108,124],[0,0]):
            self.plan[2]=[move]
            with self.assertRaises(ValueError):
                self.tracker()


if __name__=='__main__':
    unittest.main()
