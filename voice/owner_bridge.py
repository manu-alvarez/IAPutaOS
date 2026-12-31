"""Add optional exact endpoints to the existing owner gateway. Stage only."""
from __future__ import annotations
import json,re
import httpx
from starlette.routing import Route
from starlette.responses import Response
from central_owner import allowed_request,reply,cookie_value,content_is,bounded,cors,cookie,digest
from shared_agents import secret

def add_voice_routes(app,store,token_path,port=18120,client_factory=httpx.AsyncClient):
    if not isinstance(port,int) or not 1024<=port<=65535:raise ValueError("invalid private port")
    base=f"http://100.100.1.10:{port}/voice/"
    async def handler(request):
        if not allowed_request(request):return reply(403,{"error":"origin_denied"},allowed=False)
        path=request.path_params["action"];method="GET" if path=="status" else "POST" if path in {"bootstrap","offer","keepalive","close"} else None
        if not method:return reply(404,{"error":"not_found"})
        if request.method=="OPTIONS":
            h=request.headers.getlist("access-control-request-headers")
            if request.headers.getlist("access-control-request-method")!=[method] or len(h)>1 or (h and not {x.strip().lower() for x in h[0].split(",")}<={"content-type"}):return reply(403,{"error":"preflight_denied"})
            return Response(status_code=204,headers=cors({"Access-Control-Allow-Methods":method,"Access-Control-Allow-Headers":"Content-Type"}))
        if request.method!=method:return reply(405,{"error":"method_denied"})
        token=cookie_value(request);valid,renew=store.check(token)
        if not valid:return reply(401,{"error":"session_expired"})
        if not {"read","assist"}<=store.permissions("iaprod"):return reply(403,{"error":"permission_denied"})
        extra={"Set-Cookie":cookie(token,renew)} if renew else None
        data=None
        if method=="POST":
            if not content_is(request,"application/json"):return reply(400,{"error":"invalid_json"},extra)
            try:data=json.loads(await bounded(request,36000))
            except (TypeError,ValueError):return reply(400,{"error":"invalid_json"},extra)
            if not isinstance(data,dict):return reply(400,{"error":"invalid_request"},extra)
            if path=="bootstrap" and data!={"consent":True}:return reply(400,{"error":"consent_required"},extra)
            if path!="bootstrap":
                sid=data.get("session")
                if not isinstance(sid,str) or not re.fullmatch(r"[A-Za-z0-9_-]{43}",sid):return reply(400,{"error":"invalid_session"},extra)
                if path in {"close","keepalive"} and set(data)!={"session"}:return reply(400,{"error":"invalid_request"},extra)
                if path=="offer" and (set(data)!={"session","sdp","type"} or data.get("type")!="offer" or not isinstance(data.get("sdp"),str) or len(data["sdp"].encode())>32768):return reply(400,{"error":"invalid_offer"},extra)
        try:
            async with client_factory(timeout=httpx.Timeout(25,connect=3),trust_env=False,follow_redirects=False) as client:
                body=bytearray()
                async with client.stream(method,base+path,headers={"Authorization":"Bearer "+secret(token_path),"X-Voice-Owner":digest(token),"Accept":"application/json"},json=data) as upstream:
                    async for part in upstream.aiter_bytes():
                        body.extend(part)
                        if len(body)>36000:raise ValueError("response too large")
                    code=upstream.status_code;out=json.loads(body)
            if not isinstance(out,dict):raise ValueError("bad response")
            if code!=200:return reply(code if code in {400,403,404,409,429,503} else 502,{"error":"voice_unavailable"},extra)
            return reply(200,out,extra)
        except (OSError,ValueError,TypeError,httpx.HTTPError):
            return reply(503,{"available":False,"error":"voice_unavailable"},extra)
    app.routes.insert(0,Route("/msb-owner/v1/iaprod/voice/{action}",handler,methods=["GET","POST","OPTIONS"]))
