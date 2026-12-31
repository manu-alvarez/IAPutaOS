"""Strict Gateway calls mocked at HTTP layer; no credential or network."""
import json,unittest
from unittest.mock import patch
import httpx
import engines
READY={"available":True,"free_only":True,"no_ambiguous_retry":True,"cloud_first":True,"contract":"iaprod.strict.v1","profiles":["general","technical","simple"]}
class GatewayTests(unittest.IsolatedAsyncioTestCase):
    async def run_case(self,status,post_code=200):
        e=engines.LocalEngines.__new__(engines.LocalEngines);e.token="synthetic-unused"
        calls=[]
        def upstream(r):
            calls.append(r)
            self.assertEqual(r.headers["authorization"],"Bearer synthetic-unused")
            if r.method=="GET":return httpx.Response(200,json=status)
            body=json.loads(r.content);self.assertEqual(body["consent"],True);self.assertEqual(body["profile"],"technical");self.assertIn("Python",body["prompt"]);self.assertEqual(len(body["request_id"]),36)
            return httpx.Response(post_code,json={"text":"Respuesta sintética","model":"fixture"})
        real=httpx.AsyncClient
        def factory(**kw):return real(transport=httpx.MockTransport(upstream),**kw)
        with patch.object(engines.httpx,"AsyncClient",factory):
            if status==READY and post_code==200:self.assertEqual(await e.ask("Python"),("Respuesta sintética","fixture"))
            else:
                with self.assertRaises(RuntimeError):await e.ask("Python")
        return [r.method for r in calls]
    async def test_exact_status_then_single_request(self):self.assertEqual(await self.run_case(READY),["GET","POST"])
    async def test_uncertified_no_dispatch(self):self.assertEqual(await self.run_case({**READY,"free_only":False}),["GET"])
    async def test_429_no_retry_or_paid_fallback(self):self.assertEqual(await self.run_case(READY,429),["GET","POST"])
