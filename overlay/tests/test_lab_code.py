import base64
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import decode_lab, parse_route, identify_plan, paste_plan
from unittest.mock import Mock, patch


def encode(data):
    raw=json.dumps(data,ensure_ascii=False).encode()
    return 'LAB1.'+base64.b64encode(raw).decode()


class TestLabCode(unittest.TestCase):
    def test_roundtrip(self):
        plan={'format':'idleon-lab-route-v1','steps':[
            {'slot':1,'name':'Маг ⭐','start':[10,200],'end':[1590,230]},
            {'slot':2,'name':'ABC','start':None,'end':[120,210]}]}
        steps=decode_lab(encode(plan))
        self.assertEqual(steps,parse_route(plan))
        self.assertGreater(len(steps),2)

    def test_auto_mode(self):
        plan={'format':'idleon-lab-route-v1','steps':[{'slot':1,'name':'A','end':[120,150]}]}
        self.assertEqual(identify_plan(' '+encode(plan)+' '),('lab',parse_route(plan)))
        data=[['','Average_Nooby'],[1]*228,[[1,2]],{}]
        mode,tracker=identify_plan('COG1.'+encode(data)[5:])
        self.assertEqual(mode,'cogs')
        self.assertEqual(tracker.moves,[[1,2]])

    def test_bad_paste_keeps_plan(self):
        root=Mock()
        with patch('app.messagebox.showerror') as error, patch('app.switch') as switch:
            for code in ('','unknown','COG1.!!!','LAB1.!!!'):
                root.clipboard_get.return_value=code
                paste_plan(root)
            self.assertEqual(error.call_count,4)
            switch.assert_not_called()

    def test_invalid(self):
        for code in ('COG1.aaaa','LAB1.!!!',encode([]),encode({'format':'idleon-lab-route-v1',
                     'steps':[{'slot':1,'name':'ABC','end':[9999,100]}]})):
            with self.assertRaises(ValueError):
                decode_lab(code)


if __name__=='__main__':
    unittest.main()
