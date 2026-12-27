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
        data=[['','Average_Nooby'],cells,[[1,123],[0,1],[0,108]],
              {'1':[19,0,0],'0':[7,0,0],'123':[44,4,0],'108':[30,0,6]}]
        self.t=CogTracker('COG1.'+base64.b64encode(json.dumps(data).encode()).decode())
        self.mouse=Mock()
        self.a=AutoCogs(self.mouse)
        self.rect=(0,0,960,540)
        self.ids={1:42,0:-7,123:73,108:61}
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
        self.advance(2)
        self.assertEqual(self.a.state,'turn')
        self.mouse.release.assert_called_once()
        self.mouse.position.assert_called_with(77,124,319)
        self.sync(2)
        self.advance(5)
        self.mouse.position.assert_called_with(77,23,97)
        self.assertEqual(self.a.state,'wait')
        self.swap(1,123,2)
        self.advance(5)
        self.swap(0,1,2)
        self.advance(3)
        self.mouse.position.assert_called_with(77,15,319)
        self.sync(1)
        self.advance(5)
        self.swap(0,108,1)
        self.advance()
        self.assertIsNone(self.a.state)
        self.assertEqual(self.t.index,3)
        self.assertEqual(self.mouse.press.call_count,5)

    def test_overshoot_and_late_page_change(self):
        for late in (False,True):
            with self.subTest(late=late):
                self.setUp()
                self.advance(2)
                if late:
                    self.sync(2)
                    self.advance(2)
                    self.assertEqual(self.a.state,'press')
                self.sync(3)
                self.advance(3)
                self.mouse.position.assert_called_with(77,15,319)
                self.assertEqual(self.a.state,'turn')
                self.sync(2)
                self.advance(5)
                self.swap(1,123,2)
                self.advance()
                self.assertEqual(self.t.index,1)
                self.assertEqual(self.a.state,'ready')

    def test_overshoot_left_and_resume_right(self):
        self.sync(3)
        self.a.start(77,self.rect,self.t,self.snapshot)
        self.time=self.a.next_at
        self.advance(2)
        self.mouse.position.assert_called_with(77,15,319)
        self.sync(1)
        self.advance(3)
        self.mouse.position.assert_called_with(77,124,319)
        self.sync(2)
        self.advance(5)
        self.assertEqual(self.a.state,'wait')

    def test_repeated_overshoot_stops(self):
        self.advance(2)
        for page in [3,1,3,1]:
            self.sync(page)
            self.advance(3)
        self.assertIsNone(self.a.state)
        self.assertEqual(self.mouse.press.call_count,4)

    def test_block_old_plan_removing_player(self):
        self.t.moves=[[0,1],[123,1]]
        self.a.start(77,self.rect,self.t,self.snapshot)
        self.assertIsNone(self.a.state)
        self.mouse.press.assert_not_called()

    def test_missing_sample_after_mouse_up_does_not_repeat_input(self):
        self.advance(2)
        self.sync(2)
        self.advance(5)
        self.assertEqual(self.a.state,'wait')
        self.snapshot=None
        self.advance(2)
        self.assertEqual(self.mouse.press.call_count,2)
        self.swap(1,123,2)
        self.advance()
        self.assertEqual(self.a.state,'ready')
        self.assertEqual(self.t.index,1)

    def test_no_blind_retry(self):
        self.advance(15)
        self.assertIsNone(self.a.state)
        self.assertEqual(self.mouse.press.call_count,1)

    def test_focus_loss_releases_mouse(self):
        self.advance(2)
        self.sync(2)
        self.advance(3)
        self.assertEqual(self.a.state,"drag")
        self.mouse.release.reset_mock()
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
