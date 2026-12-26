import base64
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import decode_lab, parse_route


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

    def test_invalid(self):
        for code in ('COG1.aaaa','LAB1.!!!',encode([]),encode({'format':'idleon-lab-route-v1',
                     'steps':[{'slot':1,'name':'ABC','end':[9999,100]}]})):
            with self.assertRaises(ValueError):
                decode_lab(code)


if __name__=='__main__':
    unittest.main()
