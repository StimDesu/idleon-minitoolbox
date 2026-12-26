"""Exercise the drag state machine with a fake mouse only."""
import base64
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from auto_cogs import AutoCogs, verified
from cog_tracker import CogTracker


class AutoTest(unittest.TestCase):
    def setUp(self):
        cells=[1]*228
        cells[0]=-1
        data=[['','Average_Nooby'],cells,[[0,123],[0,108]],
              {'0':[7,0,0],'123':[44,4,0],'108':[30,0,6]}]
        self.t=CogTracker('COG1.'+base64.b64encode(json.dumps(data).encode()).decode())
        self.mouse=Mock()
        self.a=AutoCogs(self.mouse)
        self.rect=(0,0,960,540)
        self.ids={0:-7,123:73,108:61}
        self.values={i:tuple(self.t.stats[i]) for i in self.ids}
        self.time=0
        self.sync(1)
        with patch('auto_cogs.monotonic',return_value=0):
            self.a.start(77,self.rect,self.t,self.snapshot)

    def sync(self,page):
        self.snapshot=(self.ids.copy(),self.values.copy(),page)
        for _ in range(2):
            self.assertTrue(self.t.observe_live(self.snapshot,0,False))

    def advance(self,n=1,window=77):
        for _ in range(n):
            self.time+=.4
            if self.a.state:
                self.a.step(window,self.rect,self.t,self.snapshot,self.time)

    def swap(self,a,b,page):
        self.ids[a],self.ids[b]=self.ids[b],self.ids[a]
        self.values[a],self.values[b]=self.values[b],self.values[a]
        self.sync(page)

    def test_move_player_then_cog(self):
        self.advance(3)
        self.assertEqual(self.a.state,'wait')
        self.mouse.position.assert_called_with(77,124,319)
        self.sync(2)
        self.advance(5)
        self.mouse.position.assert_called_with(77,23,97)
        self.assertEqual(self.a.state,'wait')
        self.swap(0,123,2)
        self.advance(4)
        self.mouse.position.assert_called_with(77,15,319)
        self.sync(1)
        self.advance(5)
        self.swap(0,108,1)
        self.advance()
        self.assertIsNone(self.a.state)
        self.assertEqual(self.t.index,2)
        self.assertEqual(self.mouse.press.call_count,4)

    def test_no_blind_retry(self):
        self.advance(15)
        self.assertIsNone(self.a.state)
        self.assertEqual(self.mouse.press.call_count,1)

    def test_focus_loss_releases_mouse(self):
        self.advance(2)
        self.advance(window=78)
        self.mouse.release.assert_called_once()
        self.assertIsNone(self.a.state)

    def test_missing_page_and_wrong_character_block(self):
        self.assertFalse(verified(self.t,(self.ids,self.values,0)))
        self.values[0]=(-2,0,0)
        self.sync(1)
        self.advance()
        self.assertIsNone(self.a.state)
        self.mouse.press.assert_not_called()


if __name__=='__main__':
    unittest.main()
