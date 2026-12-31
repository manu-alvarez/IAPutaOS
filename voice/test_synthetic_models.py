"""Local speech round-trip only. No Gateway, no user audio, no external inference."""
import asyncio,resource,time,sys,socket,re,unicodedata
from pathlib import Path
from unittest.mock import patch
import av,numpy as np
from engines import LocalEngines

def words(s):
    return re.findall(r"[a-z0-9]+",unicodedata.normalize("NFD",s.casefold()).encode("ascii","ignore").decode())
def wer(expected,actual):
    a,b=words(expected),words(actual)
    dp=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        nextdp=[i]
        for j,y in enumerate(b,1):nextdp.append(min(nextdp[-1]+1,dp[j]+1,dp[j-1]+(x!=y)))
        dp=nextdp
    return dp[-1]/max(1,len(a))
async def main():
    directory=Path(sys.argv[1]);start=time.monotonic();cpu=time.process_time()
    variant=sys.argv[2] if len(sys.argv)>2 else "base"
    assert variant in {"base","small"}
    eng=LocalEngines(directory/("whisper-"+variant),directory/"piper/es_ES-davefx-medium.onnx","synthetic-unused-secret")
    loaded=time.monotonic()
    print(f"LOCAL load={loaded-start:.3f}s")
    passed=True
    for text,keys in [("Hola. Esta es una prueba local de voz.",("prueba","voz")),("Abre el panel de herramientas, por favor.",("panel","herramientas"))]:
        a=time.monotonic();output=await eng.tts(text);b=time.monotonic()
        assert 48000*2<=len(output)<=48000*2*45
        frame=av.AudioFrame.from_ndarray(np.frombuffer(output,dtype="<i2").reshape(1,-1),format="s16",layout="mono");frame.sample_rate=48000
        res=av.AudioResampler(format="s16",layout="mono",rate=16000);pcm=b"".join(f.to_ndarray().astype("<i2",copy=False).tobytes() for f in res.resample(frame)+res.resample(None))
        # Simulate the real turn detector's pre-roll and final silence.
        pcm=bytes(6400)+pcm+bytes(3200)
        transcript=await eng.stt(pcm);c=time.monotonic();error=wer(text,transcript)
        accepted=error<=.25 and all(k in words(transcript) for k in keys);passed=passed and accepted
        print(f"SYNTHETIC {'PASS' if accepted else 'FAIL'} expected={text!r} transcript={transcript!r} WER={error:.3f} tts={b-a:.3f}s stt={c-b:.3f}s audio={len(output)/96000:.2f}s")
    rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    print(f"LOCAL MODELS {'PASS' if passed else 'FAIL'} CPU={time.process_time()-cpu:.3f}s maxRSS_KiB={rss}")
    if not passed:raise AssertionError("synthetic quality acceptance failed")
if __name__=="__main__":
    with patch.object(socket.socket,"connect",side_effect=AssertionError("network forbidden")),patch.object(socket.socket,"connect_ex",side_effect=AssertionError("network forbidden")):
        asyncio.run(main())
