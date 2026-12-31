"""Dedicated private signaling listener and audio peer. Never expose this HTTP API publicly."""
from __future__ import annotations
import asyncio,collections,hmac,ipaddress,json,os,re,secrets,stat,time
from fractions import Fraction
from pathlib import Path
from contextlib import asynccontextmanager
import av,numpy as np,webrtcvad
from aiortc import MediaStreamTrack,RTCPeerConnection,RTCConfiguration,RTCIceServer,RTCSessionDescription
from aiortc.rtcconfiguration import RTCIceTransportPolicy,RTCBundlePolicy
from fastapi import FastAPI,Request
from fastapi.responses import JSONResponse
from turns import TurnDetector,TurnPipeline,FRAME
from policy import SID_RE,credential,offer_valid,relay_answer
from engines import LocalEngines

def private(path):
    p=Path(path);s=p.lstat()
    if not p.is_absolute() or not stat.S_ISREG(s.st_mode) or s.st_uid!=os.getuid() or stat.S_IMODE(s.st_mode)&0o077:raise RuntimeError("private config required")
    return p.read_text()
class Output(MediaStreamTrack):
    kind="audio"
    def __init__(self):
        super().__init__();self.queue=bytearray();self.pts=0;self.started=None;self.on_empty=lambda:None
    def clear(self):self.queue.clear()
    def set_audio(self,pcm):
        self.queue=bytearray(pcm[:48000*2*45]);self.queue= self.queue[:len(self.queue)//2*2]
    async def recv(self):
        now=time.monotonic()
        if self.started is None:self.started=now
        delay=self.started+self.pts/48000-now
        if delay>0:await asyncio.sleep(delay)
        elif delay<-.2:self.started=now-self.pts/48000
        chunk=bytes(self.queue[:1920]);del self.queue[:1920]
        if chunk and not self.queue:self.on_empty()
        if len(chunk)<1920:chunk+=b"\x00"*(1920-len(chunk))
        frame=av.AudioFrame.from_ndarray(np.frombuffer(chunk,dtype="<i2").reshape(1,-1),format="s16",layout="mono")
        frame.sample_rate=48000;frame.pts=self.pts;frame.time_base=Fraction(1,48000);self.pts+=960
        return frame

class Session:
    def __init__(self,owner,engines,ice):
        self.id=secrets.token_urlsafe(32);self.owner=owner;self.start=time.monotonic();self.lease=self.start+45
        self.ice=ice;self.pc=None;self.output=Output();self.closed=False;self.closing=False;self.channel=None;self.receive_task=None;self.output.on_empty=lambda:self.state("listening")
        self.pipeline=TurnPipeline(engines.stt,engines.ask,engines.tts,self.output.set_audio,self.output.clear,self.state)
        vad=webrtcvad.Vad(2);self.detector=TurnDetector(lambda frame:vad.is_speech(frame,16000),self.pipeline.interrupt,self.pipeline.submit)
    def state(self,status):
        if self.channel and self.channel.readyState=="open":
            try:self.channel.send(json.dumps({"state":status}))
            except Exception:pass
    async def read_audio(self,track):
        res=av.AudioResampler(format="s16",layout="mono",rate=16000);buf=bytearray()
        try:
            while not self.closed:
                frame=await track.recv()
                if frame.samples>48000:raise ValueError("oversized frame")
                for f in res.resample(frame):
                    buf.extend(f.to_ndarray().astype("<i2",copy=False).tobytes())
                    if len(buf)>32000:raise ValueError("oversized buffer")
                    while len(buf)>=FRAME:
                        packet=bytes(buf[:FRAME]);del buf[:FRAME];self.detector.push(packet)
        except asyncio.CancelledError:raise
        except Exception: self.state("error")
        finally:buf.clear();self.detector.reset()
    async def shutdown(self):
        if self.closing:return
        self.closing=True;self.closed=True;self.detector.reset();self.pipeline.interrupt()
        if self.receive_task:self.receive_task.cancel();await asyncio.gather(self.receive_task,return_exceptions=True)
        self.output.clear();self.output.stop()
        if self.pc:await self.pc.close()
        await self.pipeline.close()

def build(cfg):
    # Explicit deployment flag is not an entitlement to expose the service publicly.
    if cfg.get("enabled") is not True:raise RuntimeError("voice stage not enabled")
    bridge=private(cfg["bridge_token_file"]).strip();turn=private(cfg["turn_secret_file"]).strip();gateway=private(cfg["gateway_token_file"]).strip()
    if any(len(x)<32 for x in (bridge,turn,gateway)):raise RuntimeError("missing private tokens")
    ip=str(ipaddress.ip_address(cfg["turn_public_ipv4"]))
    if not ipaddress.ip_address(ip).is_global:raise RuntimeError("TURN must be globally reachable")
    lo,hi=int(cfg["turn_relay_min"]),int(cfg["turn_relay_max"])
    if not 1024<=lo<=hi<=65535 or hi-lo>512:raise RuntimeError("invalid bounded relay range")
    host=cfg["turn_hostname"]
    if host!="turn-iaprod.msbross.me":raise RuntimeError("unapproved TURN hostname")
    urls=[f"turn:{host}:3478?transport=udp",f"turns:{host}:5349?transport=tcp"]
    engines=LocalEngines(Path(cfg["whisper_model"]),Path(cfg["piper_model"]),gateway)
    lock=asyncio.Lock();session=None
    async def close(s):
        nonlocal session
        if s.closing:return
        await s.shutdown()
        async with lock:
            if session is s:session=None
    async def monitor():
        while True:
            await asyncio.sleep(2)
            s=session
            if s and not s.closing and (time.monotonic()>s.lease or time.monotonic()>s.start+600):
                await close(s)
    @asynccontextmanager
    async def lifespan(app):
        task=asyncio.create_task(monitor())
        try:yield
        finally:
            task.cancel();await asyncio.gather(task,return_exceptions=True)
            if session:await close(session)
    app=FastAPI(lifespan=lifespan,docs_url=None,redoc_url=None,openapi_url=None)
    def response(code,body):return JSONResponse(body,status_code=code,headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"})
    async def bounded(req,limit):
        data=bytearray()
        async for part in req.stream():
            data.extend(part)
            if len(data)>limit:raise ValueError("too large")
        result=json.loads(data)
        if not isinstance(result,dict):raise ValueError("bad json")
        return result
    @app.api_route("/voice/{action}",methods=["GET","POST"])
    async def handle(action:str,req:Request):
        nonlocal session
        auth=req.headers.getlist("authorization");owners=req.headers.getlist("x-voice-owner")
        if len(auth)!=1 or not hmac.compare_digest(auth[0],"Bearer "+bridge) or len(owners)!=1 or not re.fullmatch("[a-f0-9]{64}",owners[0]):return response(403,{"error":"denied"})
        owner=owners[0]
        if req.url.query:return response(400,{"error":"query_denied"})
        if action=="status" and req.method=="GET":return response(200,{"available":cfg.get("verified") is True and await engines.ready(),"transport":"webrtc","maxSeconds":600})
        if action not in {"bootstrap","offer","keepalive","close"} or req.method!="POST":return response(404,{"error":"not_found"})
        try:
            if req.headers.get("content-type","").split(";")[0]!="application/json":raise ValueError("bad content")
            d=await bounded(req,36_000)
        except (ValueError,TypeError):return response(400,{"error":"invalid_json"})
        if action=="bootstrap":
            if d!={"consent":True}:return response(400,{"error":"consent_required"})
            if cfg.get("verified") is not True or not await engines.ready():return response(503,{"error":"verification_pending"})
            async with lock:
                if session is not None:return response(409,{"error":"session_busy"})
                username,password=credential(turn)
                ice={"urls":urls,"username":username,"credential":password}
                server_user,server_password=credential(turn)
                session=Session(owner,engines,{"urls":urls,"username":server_user,"credential":server_password})
                return response(200,{"session":session.id,"iceServers":[ice],"maxSeconds":600})
        sid=d.get("session")
        if not isinstance(sid,str) or not SID_RE.fullmatch(sid):return response(400,{"error":"invalid_session"})
        s=session
        if s is None or s.closed or s.owner!=owner or not hmac.compare_digest(s.id,sid):return response(404,{"error":"session_not_found"})
        if action in {"keepalive","close"}:
            if set(d)!={"session"}:return response(400,{"error":"invalid_request"})
            if action=="keepalive":
                s.lease=min(time.monotonic()+45,s.start+600);return response(200,{"ok":True})
            # Close promptly for the client; next session blocked until old work drains.
            asyncio.create_task(close(s));return response(200,{"ok":True})
        if set(d)!={"session","sdp","type"} or d.get("type")!="offer" or not offer_valid(d.get("sdp"),ip,lo,hi):return response(400,{"error":"invalid_relay_offer"})
        async with lock:
            if s.pc or s.closed:return response(409,{"error":"offer_already_used"})
            pc=RTCPeerConnection(RTCConfiguration(iceServers=[RTCIceServer(**s.ice)],iceTransportPolicy=RTCIceTransportPolicy.RELAY,bundlePolicy=RTCBundlePolicy.MAX_BUNDLE));s.pc=pc
        @pc.on("track")
        def track_received(track):
            if track.kind=="audio" and s.receive_task is None:s.receive_task=asyncio.create_task(s.read_audio(track))
            else: track.stop()
        @pc.on("datachannel")
        def channel_received(channel):
            if channel.label!="iaprod-state" or s.channel:channel.close();return
            s.channel=channel
            @channel.on("open")
            def opened():s.state("listening")
        @pc.on("connectionstatechange")
        async def changed():
            if pc.connectionState in {"failed","closed"} and not s.closing:asyncio.create_task(close(s))
        try:
            await pc.setRemoteDescription(RTCSessionDescription(sdp=d["sdp"],type="offer"))
            pc.addTrack(s.output)
            answer=await pc.createAnswer()
            await asyncio.wait_for(pc.setLocalDescription(answer),timeout=15)
            return response(200,{"sdp":relay_answer(pc.localDescription.sdp,ip,lo,hi),"type":"answer"})
        except Exception:
            asyncio.create_task(close(s));return response(503,{"error":"media_negotiation_failed"})
    return app

if __name__=="__main__":
    import argparse,uvicorn
    p=argparse.ArgumentParser();p.add_argument("--config",required=True);a=p.parse_args()
    cfg=json.loads(private(a.config));bind=cfg["private_bind"]
    addr=ipaddress.ip_address(bind)
    if not (addr.is_loopback or addr in ipaddress.ip_network("100.64.0.0/10")):raise RuntimeError("private listener only")
    port=int(cfg["port"])
    if not 1024<=port<=65535:raise RuntimeError("bad port")
    uvicorn.run(build(cfg),host=bind,port=port,workers=1,access_log=False,proxy_headers=False)
