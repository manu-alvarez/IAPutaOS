"""Local speech models, local-only files; strict textual Gateway only."""
from __future__ import annotations
import asyncio,io,json,re,uuid
from pathlib import Path
import httpx
from turns import FRAME,MAX_FRAMES
STRICT_BASE="http://100.100.1.10:18080/v1/msb/iaprod"
class LocalEngines:
    def __init__(self,whisper_model:Path,piper_model:Path,gateway_token:str):
        import numpy as np
        import av
        from faster_whisper import WhisperModel
        from piper_tts import PiperVoice
        self.np,self.av=np,av;self.token=gateway_token
        if not whisper_model.is_dir() or not piper_model.is_file():raise RuntimeError("local model missing")
        self.whisper=WhisperModel(str(whisper_model),device="cpu",compute_type="int8",cpu_threads=3,num_workers=1,local_files_only=True)
        self.piper=PiperVoice.load(str(piper_model),use_cuda=False)
    async def stt(self,pcm):
        def run():
            wave=self.np.frombuffer(pcm,dtype="<i2").astype(self.np.float32)/32768
            segments,_=self.whisper.transcribe(wave,language="es",beam_size=1,condition_on_previous_text=False,without_timestamps=True,temperature=0)
            return " ".join(s.text.strip() for s in segments).strip()[:2500]
        return await asyncio.to_thread(run)
    async def ask(self,text):
        prompt="Responde en español, de forma natural, breve y apta para escuchar. No afirmes haber ejecutado operaciones. Consulta: "+text
        def profile(t):return "technical" if re.search(r"\b(c[oó]digo|python|servidor|terminal|api|backend|frontend|script)\b",t,re.I) else "simple" if len(t)<110 else "general"
        async with httpx.AsyncClient(timeout=httpx.Timeout(100,connect=5),trust_env=False,follow_redirects=False) as c:
            if not self._ready(await self._read(c,"GET","/status")):raise RuntimeError("gateway unavailable")
            body={"profile":profile(text),"prompt":prompt,"consent":True,"request_id":str(uuid.uuid4())}
            data=await self._read(c,"POST","/assist",body) # single request; no retry
            if not isinstance(data.get("text"),str) or not data["text"].strip() or not isinstance(data.get("model"),str):raise RuntimeError("bad gateway response")
            return data["text"][:1500],data["model"]
    @staticmethod
    def _ready(status):
        return isinstance(status,dict) and status.get("available") is True and status.get("profiles")==["general","technical","simple"] and all(status.get(k)==v for k,v in {"free_only":True,"no_ambiguous_retry":True,"cloud_first":True,"contract":"iaprod.strict.v1"}.items())
    async def ready(self):
        try:
            async with httpx.AsyncClient(timeout=5,trust_env=False,follow_redirects=False) as c:
                return self._ready(await self._read(c,"GET","/status"))
        except (RuntimeError,ValueError,httpx.HTTPError):return False
    async def _read(self,c,method,path,body=None):
        data=bytearray()
        async with c.stream(method,STRICT_BASE+path,json=body,headers={"Authorization":"Bearer "+self.token,"Accept":"application/json"}) as r:
            if r.status_code!=200:raise RuntimeError("gateway unavailable")
            async for chunk in r.aiter_bytes():
                data.extend(chunk)
                if len(data)>65536:raise RuntimeError("oversized response")
        return json.loads(data)
    async def tts(self,text):
        def run():
            out=bytearray()
            for chunk in self.piper.synthesize(text[:1500]):
                audio=chunk.audio_int16_bytes
                f=self.av.AudioFrame.from_ndarray(self.np.frombuffer(audio,dtype="<i2").reshape(1,-1),format="s16",layout="mono")
                f.sample_rate=chunk.sample_rate
                res=self.av.AudioResampler(format="s16",layout="mono",rate=48000)
                frames=res.resample(f)+res.resample(None)
                for frame in frames:
                    out.extend(frame.to_ndarray().astype("<i2",copy=False).tobytes())
                    if len(out)>=48000*2*45:return bytes(out[:48000*2*45])
            return bytes(out)
        return await asyncio.to_thread(run)
