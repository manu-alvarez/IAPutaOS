"""Bounded in-memory voice turns with immediate barge-in; no I/O or model imports."""
from __future__ import annotations
import asyncio
from collections import deque
from typing import Awaitable, Callable

FRAME=640  # 20ms signed little-endian 16kHz mono
MAX_FRAMES=1000
class TurnDetector:
    def __init__(self, is_speech:Callable[[bytes],bool], barge:Callable[[],None], finished:Callable[[bytes],None]):
        self.is_speech,self.barge,self.finished=is_speech,barge,finished
        self.pre=deque(maxlen=10);self.record=[];self.consecutive=0;self.silence=0;self.active=False
    def push(self,frame:bytes):
        if len(frame)!=FRAME: raise ValueError("20ms PCM required")
        voiced=self.is_speech(frame)
        if not self.active:
            self.pre.append(frame);self.consecutive=self.consecutive+1 if voiced else 0
            if self.consecutive>=3:
                self.active=True;self.record=list(self.pre);self.pre.clear();self.silence=0;self.barge()
            return
        self.record.append(frame);self.silence=0 if voiced else self.silence+1
        if self.silence>=20 or len(self.record)>=MAX_FRAMES:
            data=b"".join(self.record[:-max(0,self.silence-5)] if self.silence>5 else self.record)
            self.reset()
            if len(data)>=FRAME*10:self.finished(data)
    def reset(self):
        self.pre.clear();self.record.clear();self.active=False;self.consecutive=self.silence=0

class TurnPipeline:
    """One inference at a time; discarded stale results never replay or retry."""
    def __init__(self,stt:Callable[[bytes],Awaitable[str]],ask:Callable[[str],Awaitable[tuple[str,str]]],tts:Callable[[str],Awaitable[bytes]],emit:Callable[[bytes],None],clear:Callable[[],None],status:Callable[[str],None]):
        self.stt,self.ask,self.tts,self.emit,self.clear,self.status=stt,ask,tts,emit,clear,status
        self.epoch=0;self.closed=False;self.pending=None;self.task=None;self.history=deque(maxlen=4)
    def interrupt(self):
        if self.closed:return
        self.epoch+=1;self.pending=None;self.clear();self.status("listening")
    def submit(self,data:bytes):
        if self.closed or not 0<len(data)<=FRAME*MAX_FRAMES:return
        self.pending=(self.epoch,data)
        if not self.task or self.task.done():self.task=asyncio.create_task(self._run())
    def current(self,epoch):return not self.closed and epoch==self.epoch
    async def _run(self):
        while self.pending is not None and not self.closed:
            epoch,data=self.pending;self.pending=None
            try:
                self.status("transcribing")
                text=(await self.stt(data)).strip()
                del data
                if not self.current(epoch):continue
                if not text:self.status("listening");continue
                self.status("thinking")
                context="\n".join(f"Tú: {u}\nIA: {a}" for u,a in self.history).encode()[-5000:].decode(errors="ignore")
                prompt=(f"Contexto reciente temporal:\n{context}\nConsulta actual: {text}" if context else text)
                reply,_model=await self.ask(prompt)
                if not self.current(epoch):continue
                self.status("synthesizing")
                audio=await self.tts(reply)
                if not self.current(epoch):continue
                self.emit(audio);self.history.append((text[:1000],reply[:1000]));self.status("speaking")
            except Exception:
                if self.current(epoch):self.status("error")
        self.task=None
    async def close(self):
        self.closed=True;self.epoch+=1;self.pending=None;self.history.clear();self.clear()
        # Do not cancel an already-dispatched Gateway request or leave a stale worker
        # active behind a fresh voice session; wait before allowing another session.
        active=self.task
        if active:await asyncio.shield(active)
        self.status("ended")
