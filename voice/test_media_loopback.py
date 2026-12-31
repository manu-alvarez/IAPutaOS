"""Real aiortc RTP/DTLS smoke on loopback only; no TURN, model, provider or user audio."""
from __future__ import annotations
import asyncio,unittest
from unittest.mock import patch
import aioice.ice
from aiortc import RTCPeerConnection,RTCConfiguration
from server import Output,Session
class Engines:
    async def stt(self,data):raise AssertionError("silence must not invoke STT")
    async def ask(self,text):raise AssertionError("no inference")
    async def tts(self,text):raise AssertionError("no TTS")
class MediaLoopback(unittest.IsolatedAsyncioTestCase):
    async def test_real_bidirectional_synthetic_rtp(self):
        with patch.object(aioice.ice,"get_host_addresses",return_value=["127.0.0.1"]):
            client=RTCPeerConnection(RTCConfiguration(iceServers=[]));server=RTCPeerConnection(RTCConfiguration(iceServers=[]))
            source=Output();s=Session("fixture",Engines(),{});s.pc=server;received=asyncio.Event();frames=[]
            async def consume(track):
                while True:
                    f=await track.recv();frames.append(f.samples)
                    if len(frames)>=3:received.set()
            task=None
            @client.on("track")
            def incoming_client(track):
                nonlocal task
                task=asyncio.create_task(consume(track))
            @server.on("track")
            def incoming_server(track):s.receive_task=asyncio.create_task(s.read_audio(track))
            try:
                client.addTrack(source);client.createDataChannel("iaprod-state")
                await client.setLocalDescription(await client.createOffer())
                self.assertIn("127.0.0.1",client.localDescription.sdp)
                await server.setRemoteDescription(client.localDescription);server.addTrack(s.output)
                await server.setLocalDescription(await server.createAnswer());self.assertIn("127.0.0.1",server.localDescription.sdp)
                await client.setRemoteDescription(server.localDescription)
                await asyncio.wait_for(received.wait(),timeout=8)
                await asyncio.sleep(.2)
                for pc in (client,server):
                    self.assertEqual(pc.connectionState,"connected")
                    stats=await pc.getStats()
                    self.assertTrue(any(x.type=="inbound-rtp" and x.packetsReceived>0 for x in stats.values()))
                    self.assertTrue(any(x.type=="outbound-rtp" and x.packetsSent>0 for x in stats.values()))
            finally:
                if task:task.cancel();await asyncio.gather(task,return_exceptions=True)
                source.stop();await client.close();await s.shutdown()
if __name__=="__main__":unittest.main()
