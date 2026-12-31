"""Private signaling ASGI tests; synthetic config and mock speech engines, no network."""
import asyncio,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import httpx
import server
class Engines:
    def __init__(self,*args):pass
    async def ready(self):return True
    async def stt(self,data):raise AssertionError
    async def ask(self,text):raise AssertionError
    async def tts(self,text):raise AssertionError
class ServerTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp=tempfile.TemporaryDirectory();p=Path(self.temp.name)
        for name,value in (("bridge","b"*40),("turn","t"*40),("gateway","g"*40)):
            f=p/name;f.write_text(value);f.chmod(0o600)
        cfg={"enabled":True,"verified":True,"bridge_token_file":str(p/"bridge"),"turn_secret_file":str(p/"turn"),"gateway_token_file":str(p/"gateway"),"turn_public_ipv4":"8.8.8.8","turn_relay_min":49160,"turn_relay_max":49200,"turn_hostname":"turn-iaprod.msbross.me","whisper_model":str(p),"piper_model":str(p/"model")}
        with patch.object(server,"LocalEngines",Engines):self.app=server.build(cfg)
        self.client=httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app),base_url="http://127.0.0.1")
        self.headers={"authorization":"Bearer "+"b"*40,"x-voice-owner":"a"*64}
    async def asyncTearDown(self):
        await self.client.aclose();self.temp.cleanup()
    async def test_only_one_session_and_fixed_owner(self):
        r=await self.client.get('/voice/status',headers=self.headers);self.assertEqual(r.status_code,200);self.assertTrue(r.json()["available"])
        r=await self.client.post('/voice/bootstrap',headers=self.headers,json={"consent":False});self.assertEqual(r.status_code,400)
        r=await self.client.post('/voice/bootstrap',headers=self.headers,json={"consent":True});self.assertEqual(r.status_code,200);sid=r.json()["session"]
        self.assertEqual(len(r.json()["iceServers"]),1)
        r=await self.client.post('/voice/bootstrap',headers=self.headers,json={"consent":True});self.assertEqual(r.status_code,409)
        other={**self.headers,"x-voice-owner":"c"*64}
        r=await self.client.post('/voice/keepalive',headers=other,json={"session":sid});self.assertEqual(r.status_code,404)
        r=await self.client.post('/voice/offer',headers=self.headers,json={"session":sid,"type":"offer","sdp":"invalid"});self.assertEqual(r.status_code,400)
        r=await self.client.post('/voice/keepalive',headers=self.headers,json={"session":sid});self.assertEqual(r.status_code,200)
        r=await self.client.post('/voice/close',headers=self.headers,json={"session":sid});self.assertEqual(r.status_code,200)
        await asyncio.sleep(.01)
        r=await self.client.post('/voice/keepalive',headers=self.headers,json={"session":sid});self.assertEqual(r.status_code,404)
    async def test_no_auth_and_private_fields(self):
        self.assertEqual((await self.client.get('/voice/status')).status_code,403)
        self.assertEqual((await self.client.get('/voice/status?target=evil',headers=self.headers)).status_code,400)
        self.assertEqual((await self.client.post('/voice/shell',headers=self.headers,json={})).status_code,404)
