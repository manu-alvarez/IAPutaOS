import unittest
from unittest.mock import patch
import httpx
from starlette.applications import Starlette
import owner_bridge
OWNER='A'*43
class Store:
    def check(self,token):return token==OWNER,None
    def permissions(self,app):return {"read","assist"} if app=="iaprod" else set()
class BridgeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.calls=[]
        def upstream(r):
            self.calls.append((str(r.url),r.method))
            self.assertEqual(r.headers["authorization"],"Bearer synthetic-bridge")
            self.assertNotEqual(r.headers["x-voice-owner"],OWNER)
            self.assertEqual(len(r.headers["x-voice-owner"]),64)
            return httpx.Response(200,json={"available":True,"transport":"webrtc","maxSeconds":600})
        def client_factory(**kw):return httpx.AsyncClient(transport=httpx.MockTransport(upstream),**kw)
        self.app=Starlette();owner_bridge.add_voice_routes(self.app,Store(),"/irrelevant",client_factory=client_factory)
        self.client=httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app),base_url="https://api.msbross.me")
        self.headers={"origin":"https://msbross.me","sec-fetch-site":"same-site","cookie":"__Host-msb-owner="+OWNER}
        self.patch=patch.object(owner_bridge,"secret",return_value="synthetic-bridge");self.patch.start()
    async def asyncTearDown(self):
        await self.client.aclose();self.patch.stop()
    async def test_owner_status_exact_private_target(self):
        r=await self.client.get('/msb-owner/v1/iaprod/voice/status',headers=self.headers)
        self.assertEqual(r.status_code,200);self.assertEqual(self.calls,[("http://100.100.1.10:18120/voice/status","GET")]);self.assertEqual(r.headers["access-control-allow-origin"],"https://msbross.me")
    async def test_reject_no_cookie_origin_and_bootstrap_without_consent(self):
        r=await self.client.get('/msb-owner/v1/iaprod/voice/status',headers={"origin":"https://evil.example"})
        self.assertEqual(r.status_code,403)
        r=await self.client.get('/msb-owner/v1/iaprod/voice/status',headers={"origin":"https://msbross.me"})
        self.assertEqual(r.status_code,401)
        r=await self.client.post('/msb-owner/v1/iaprod/voice/bootstrap',headers=self.headers,json={"consent":False})
        self.assertEqual(r.status_code,400);self.assertEqual(self.calls,[])
    async def test_no_arbitrary_actions_or_query(self):
        r=await self.client.post('/msb-owner/v1/iaprod/voice/shell',headers=self.headers,json={});self.assertEqual(r.status_code,404)
        r=await self.client.get('/msb-owner/v1/iaprod/voice/status?target=evil',headers=self.headers);self.assertEqual(r.status_code,403);self.assertEqual(self.calls,[])
