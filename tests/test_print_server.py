"""Loopback service regression checks. No live OpenAI requests or device access."""
import base64
from http.client import HTTPConnection
import importlib.util
from io import BytesIO
import json
from pathlib import Path
import struct
import tempfile
import threading
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("lab", ROOT / "tools" / "print-server.py")
lab = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(lab)
lab.PROFILES = json.loads((ROOT/".cache/print-public/_print/profiles.json").read_text(encoding="utf8"))
OK = dict(device="a1", material="pla", nozzle=.4, layer=.2, temp=220, plate=55,
          support="normal", threshold=45, plateOnly=False, fill=15, walls=3, speed=60, brim=0)


def small_stl():
    v = [(0,0,0),(4,0,0),(0,5,0),(0,0,6)]
    faces = [(0,2,1),(0,1,3),(1,2,3),(0,3,2)]
    data = bytes(80)+struct.pack("<I",4)
    for a,b,c in faces:
        data += struct.pack("<12fH",0,0,0,*v[a],*v[b],*v[c],0)
    return data


class PrintService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = lab.ThreadingHTTPServer(("127.0.0.1",0),lab.Lab)
        cls.port = cls.server.server_port
        cls.thread = threading.Thread(target=cls.server.serve_forever,daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

    def req(self,path,method="GET",body=None,**headers):
        c = HTTPConnection("127.0.0.1",self.port,timeout=6)
        if method == "POST":
            headers = {"X-Local-Print":"1","Origin":f"http://127.0.0.1:{self.port}",
                       "Content-Type":"application/octet-stream","X-Lab-Options":json.dumps(OK),**headers}
        c.request(method,path,body,headers)
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status,data

    @patch.object(lab, "WEB", (ROOT/".cache/print-public").resolve())
    def test_chapter_media(self):
        path = '/course/walkthrough.mp4'
        data = (lab.WEB / path[1:]).read_bytes()
        self.assertEqual(self.req(path, 'HEAD'), (200, b''))
        for req, expected in [('0-1',data[:2]),('43-78',data[43:79]),('-84',data[-84:]),
                              (str(len(data)-833)+'-',data[-833:]),
                              (str(len(data)-5)+'-99999999',data[-5:])]:
            self.assertEqual(self.req(path, Range='bytes='+req),(206,expected))
        for req in ['10-6','-0','-','1-2,4-5','999999999999999999999-','bad']:
            self.assertEqual(self.req(path, Range='bytes='+req),(416,b''))
        self.assertEqual(self.req(path, Range='bytes=0-12',Host='unknown')[0],403)

    def test_options(self):
        self.assertEqual(lab.verify_options(OK),([256,256,256],1.26))
        for change in [dict(device="x"),dict(material="abs"),dict(nozzle=.1),
                       dict(nozzle=.2,layer=.1,material="tpu"),dict(support="other"),
                       dict(layer=.219),dict(fill="15"),dict(walls=False),dict(temp=302),
                       dict(device="mini",plate=85),dict(plateOnly=1),dict(speed=float("nan"))]:
            with self.subTest(**change), self.assertRaises(ValueError):
                lab.verify_options({**OK,**change})

    def test_bounds(self):
        data = small_stl()
        lab.validate_mesh(data,[4,5,6],0)
        for invalid in [data[1:], b"", data[:96]+struct.pack("<f",float("nan"))+data[100:]]:
            with self.assertRaises(ValueError):
                lab.validate_mesh(invalid,[180]*3,0)
        with self.assertRaises(ValueError):
            lab.validate_mesh(data,[4,5,6],2)

    def test_defaults_and_origin(self):
        code,res = self.req("/_print/capabilities.json")
        self.assertEqual((code,json.loads(res)),(200,{"ai":False,"slice":False}))
        self.assertEqual(self.req("/_print/capabilities.json",Host="elsewhere")[0],403)
        self.assertNotEqual(self.req("/_print/")[0],200)
        for head in [{"Origin":"http://example.org"},{"Sec-Fetch-Site":"cross-site"},{"X-Local-Print":""}]:
            self.assertEqual(self.req("/_print/slice","POST",small_stl(),**head)[0],403)
        self.assertEqual(self.req("/_print/slice","POST",small_stl(),**{"Content-Type":"text/plain"})[0],415)
        self.assertEqual(self.req("/_print/slice","POST",small_stl(),**{"X-Lab-Options":"["})[0],400)
        self.assertEqual(self.req("/_print/review","POST",b"{}",**{"Content-Type":"application/json"})[0],422)
        self.assertEqual(self.req("/_print/slice","POST",small_stl())[0],422)

    def test_lock_and_release(self):
        with lab.SLICING:
            self.assertEqual(self.req("/_print/slice","POST",small_stl())[0],409)
        with patch.object(lab,"slice_preview",return_value=b"G1 X20 E.5\n"):
            self.assertEqual(self.req("/_print/slice","POST",small_stl()),(200,b"G1 X20 E.5\n"))

    def test_path_whitelist(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/"part.gcode"
            path.write_bytes(b"M104 S220\n; config = private\nG28\n;TYPE:Support material\nG1 X5 E1 ; private\nM84\n")
            self.assertEqual(lab.preview_lines(path),b";TYPE:Support material\nG1 X5 E1\n")
            for style,expected in [("normal","grid"),("tree","organic"),("off",None)]:
                cmds = lab.build_args({**OK,"support":style,"plateOnly":True},[256]*3,1.26,Path(folder))
                if expected:
                    self.assertIn(expected,cmds)
                    self.assertIn("--support-material-buildplate-only",cmds)
                else:
                    self.assertNotIn("--support-material",cmds)
                self.assertIn("128.0,128.0",cmds)
                self.assertNotIn("--load",cmds)

    def test_review_opt_in_and_stubbed_response(self):
        with self.assertRaises(ValueError):
            lab.ai_review({})
        msg = {"status":"completed","output":[{"type":"message","content":[{"type":"output_text","text":"测试回复"}]}]}
        item = {"prompt":"test","image":"data:image/jpeg;base64,"+base64.b64encode(b"\xff\xd8\xff\xff\xd9").decode()}
        with patch.object(lab,"ENABLE_AI",True), patch.dict(lab.os.environ,{"OPENAI_API_KEY":"test-only"}), \
                patch.object(lab.urllib.request,"urlopen",return_value=BytesIO(json.dumps(msg).encode())) as call:
            self.assertEqual(lab.ai_review(item),"测试回复")
            req = call.call_args.args[0]
            self.assertEqual(req.full_url,"https://api.openai.com/v1/responses")
            payload = json.loads(req.data)
            self.assertFalse(payload["store"])
            self.assertEqual(payload["reasoning"]["effort"],"xhigh")
            self.assertEqual(payload["model"],"gpt-6.3-astra")
            with self.assertRaises(ValueError):
                lab.ai_review({**item,"image":"file://no"})
            self.assertEqual(call.call_count,1)


if __name__ == "__main__":
    unittest.main()
