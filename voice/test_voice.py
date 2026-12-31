import asyncio,unittest
from turns import TurnDetector,TurnPipeline,FRAME
from policy import offer_valid,relay_answer,credential

class TurnTests(unittest.IsolatedAsyncioTestCase):
    async def test_vad_pre_roll_and_final_turn(self):
        calls=[];barge=[]
        vad=TurnDetector(lambda frame:frame[0]==1,lambda:barge.append(True),calls.append)
        for _ in range(5):vad.push(bytes(FRAME))
        for _ in range(12):vad.push(bytes([1])*FRAME)
        for _ in range(20):vad.push(bytes(FRAME))
        self.assertEqual(len(barge),1);self.assertEqual(len(calls),1);self.assertLess(len(calls[0]),FRAME*1000)
    async def test_barge_no_duplicate_or_stale_response(self):
        calls=[];played=[];status=[];pending=asyncio.Event();started=asyncio.Event()
        async def stt(pcm):return pcm.decode()
        async def ask(text):
            calls.append(text)
            if text=="first":started.set();await pending.wait()
            return text,"synthetic"
        async def tts(t):return t.encode()
        p=TurnPipeline(stt,ask,tts,played.append,played.clear,status.append)
        p.interrupt();p.submit(b"first");await started.wait()
        p.interrupt();p.submit(b"second");pending.set();await p.task
        self.assertEqual(calls,["first","second"]);self.assertEqual(played,[b"second"]);await p.close();self.assertEqual(played,[])
    async def test_error_no_retry(self):
        calls=[]
        async def stt(pcm):return "hello"
        async def ask(text):calls.append(text);raise RuntimeError("unavailable")
        async def tts(t):self.fail("never synthesize")
        p=TurnPipeline(stt,ask,tts,lambda t:self.fail("never emit"),lambda:None,lambda s:None)
        p.submit(b"sample");await p.task;self.assertEqual(calls,["hello"])
    async def test_close_releases_after_dispatched_request(self):
        release=asyncio.Event();started=asyncio.Event();played=[]
        async def stt(data):return "hello"
        async def ask(text):started.set();await release.wait();return "ok","fixture"
        async def tts(t):return b"data"
        p=TurnPipeline(stt,ask,tts,played.append,played.clear,lambda s:None)
        p.submit(b"data");await started.wait();close=asyncio.create_task(p.close());await asyncio.sleep(0);self.assertFalse(close.done());release.set();await close;self.assertEqual(played,[])
class PolicyTests(unittest.TestCase):
    def setUp(self):
        self.offer="v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendrecv\r\na=fingerprint:sha-256 fixture\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=candidate:1 1 udp 100 8.8.8.8 49160 typ relay raddr 10.1.1.2 rport 1234\r\n"
    def test_only_exact_relay_range(self):
        self.assertTrue(offer_valid(self.offer,"8.8.8.8",49160,49200))
        for s in (self.offer.replace("typ relay","typ host"),self.offer.replace("8.8.8.8","127.0.0.1"),self.offer.replace("49160","22"),self.offer+"m=video 9 RTP\r\n"):
            self.assertFalse(offer_valid(s,"8.8.8.8",49160,49200))
    def test_answer_strips_related_host(self):
        s=relay_answer(self.offer+'a=candidate:2 1 udp 1 10.1.1.2 34567 typ host\r\n',"8.8.8.8",49160,49200)
        self.assertNotIn("10.1.1.2",s);self.assertIn("typ relay",s)
        with self.assertRaises(ValueError):relay_answer(self.offer.replace("typ relay","typ host"),"8.8.8.8",49160,49200)
    def test_ephemeral_turn_credential(self):
        u,p=credential("x"*40);u2,p2=credential("x"*40)
        self.assertNotEqual(u,u2);self.assertNotEqual(p,p2);self.assertEqual(len(p),28)
if __name__=="__main__":unittest.main()
