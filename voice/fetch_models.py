"""Download only verified model artifacts into a new local directory. No samples/audio."""
import hashlib,json,sys,urllib.request
from pathlib import Path
dest=Path(sys.argv[1]).resolve();dest.mkdir(mode=0o700,parents=True,exist_ok=True)
mode=sys.argv[2] if len(sys.argv)>2 else "base"
assert mode in {"base","small"}
name="model-manifest-small.json" if mode=="small" else "model-manifest.json"
manifest=json.loads(Path(__file__).with_name(name).read_text())
assert sum(x["bytes"] for x in manifest)<(500_000_000 if mode=="small" else 220_000_000)
for x in manifest:
    assert x["repo"] in {"Systran/faster-whisper-base","Systran/faster-whisper-small","rhasspy/piper-voices"}
    out=dest/x["target"];out.parent.mkdir(mode=0o700,exist_ok=True)
    if dest not in out.resolve().parents:raise RuntimeError("path escape")
    url=f'https://huggingface.co/{x["repo"]}/resolve/{x["revision"]}/{x["file"]}'
    sha=hashlib.sha256();git=hashlib.sha1(f'blob {x["bytes"]}\0'.encode());size=0
    with urllib.request.urlopen(url,timeout=45) as r,out.open("xb") as f:
        if not r.url.startswith("https://"):raise RuntimeError("non-HTTPS model")
        while part:=r.read(1024*1024):
            size+=len(part)
            if size>x["bytes"]:raise RuntimeError("model exceeds limit")
            f.write(part);sha.update(part);git.update(part)
    if size!=x["bytes"] or (x["sha256"] and sha.hexdigest()!=x["sha256"]) or (x["git_blob_sha1"] and git.hexdigest()!=x["git_blob_sha1"]):
        out.unlink();raise RuntimeError("hash mismatch")
    print(x["target"],size,"verified")
