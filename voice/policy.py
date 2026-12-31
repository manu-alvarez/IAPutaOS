"""Pure signaling checks; all peer candidates must be on the configured TURN host/range."""
from __future__ import annotations
import ipaddress,re,secrets,time,hmac,hashlib,base64
SID_RE=re.compile(r"^[A-Za-z0-9_-]{43}$")
def candidate_allowed(line,ip,lo,hi):
    parts=line.split()
    try:
        index=parts.index("typ")
        return (index==6 and parts[1]=="1" and parts[index+1]=="relay" and str(ipaddress.ip_address(parts[4]))==ip
                and lo<=int(parts[5])<=hi and parts[2].lower() in {"udp","tcp"})
    except (ValueError,IndexError):return False
def offer_valid(sdp,ip,lo,hi):
    if not isinstance(sdp,str) or not 0<len(sdp.encode())<=32768:return False
    lines=sdp.splitlines()
    media=[x for x in lines if x.startswith("m=")]
    if len(media)!=2 or sum(x.startswith("m=audio ") for x in media)!=1 or sum(x.startswith("m=application ") for x in media)!=1:return False
    if not any(x=="a=sendrecv" for x in lines) or not any(x.startswith("a=fingerprint:") for x in lines):return False
    if any(x.startswith(("a=remote-candidates:","a=ice-lite")) for x in lines):return False
    if any(x.startswith("c=") and x not in {f"c=IN IP4 {ip}","c=IN IP4 0.0.0.0"} for x in lines):return False
    candidates=[x for x in lines if x.startswith("a=candidate:")]
    # no host/server-reflexive or unrelated IP targets, non-trickle relay only.
    return bool(candidates) and all(candidate_allowed(x,ip,lo,hi) for x in candidates)
def relay_answer(sdp,ip,lo,hi):
    lines=sdp.splitlines();out=[];count=0
    for line in lines:
        if line.startswith("a=candidate:"):
            if not candidate_allowed(line,ip,lo,hi):continue
            count+=1
            # related addresses may reveal topology; omit them from the answer.
            line=re.sub(r" raddr \S+ rport \d+","",line)
        elif line.startswith("c=IN IP"):line="c=IN IP4 0.0.0.0"
        elif line.startswith("m="):
            parts=line.split()
            parts[1]="9";line=" ".join(parts)
        out.append(line)
    if count==0:raise ValueError("no local relay candidate")
    return "\r\n".join(out)+"\r\n"
def credential(secret,ttl=660):
    user=f"{int(time.time())+ttl}:iaprod-{secrets.token_urlsafe(12)}"
    password=base64.b64encode(hmac.new(secret.encode(),user.encode(),hashlib.sha1).digest()).decode()
    return user,password
