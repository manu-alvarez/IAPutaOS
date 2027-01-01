const BASES={owner:'https://api.msbross.me/msb-owner/v1/iaprod/voice',visitor:'https://api.msbross.me/msb-personal/v1/iaprod/voice'};
const ORIGIN='https://msbross.me';
const sid=/^[A-Za-z0-9_-]{43}$/;
const TURN=/^turns?:turn-iaprod\.msbross\.me:(?:3478|5349)\?transport=(?:udp|tcp)$/;
export async function voiceApi(action,body,request=fetch,origin=location.origin,scope='owner'){
 if(!Object.hasOwn(BASES,scope))throw Error('Ámbito de voz no permitido.');if(origin!==ORIGIN){const e=Error('Usa IAProd en msbross.me para conectar la voz.');e.code='origin';throw e;}if(!['status','bootstrap','offer','keepalive','close'].includes(action))throw Error('Operación de voz no autorizada.');
 const options={credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(action==='offer'?26000:8000)};
 if(action!=='status'){options.method='POST';options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(body);}
 const result=await request(BASES[scope]+'/'+action,options);
 if(!result.ok){const e=Error(result.status===401?'La sesión de voz de este navegador no está vinculada o ha caducado.':result.status===403?'Este navegador no tiene permiso de voz para la sesión actual.':result.status===409?'Hay otra conversación de voz en curso.':result.status===429?'La capacidad gratuita de voz está ocupada.':'El servicio de voz no está disponible ahora.');e.code=result.status;throw e;}
 return result.json();
}
export function readyVisitorVoice(status){return readyVoice(status)&&status.scope==='visitor'&&typeof status.connected==='boolean'&&status.requiresConsent===true&&typeof status.busy==='boolean'&&status.turnLimit==='shared_free_quota';}
export async function voiceReadiness(request=fetch,origin=location.origin){let error;try{const owner=await voiceApi('status',undefined,request,origin,'owner');if(readyVoice(owner))return {scope:'owner',status:owner};}catch(e){error=e;}if(origin!==ORIGIN)throw error||Error('Origen de voz no permitido.');try{const visitor=await voiceApi('status',undefined,request,origin,'visitor');if(readyVisitorVoice(visitor))return {scope:'visitor',status:visitor};}catch(e){if(!error)error=e;}throw error||Error('Voz WebRTC no disponible ahora.');}
export function readyVoice(status){return status?.available===true&&status.transport==='webrtc'&&status.maxSeconds===600;}
const VISITOR_TURN=/^(?:turn:turn-iaprod\.msbross\.me:3479\?transport=udp|turns:turn-iaprod\.msbross\.me:5350\?transport=tcp)$/;
function checkBootstrapFor(data,allowed){return sid.test(data?.session??'')&&data.maxSeconds===600&&Array.isArray(data.iceServers)&&data.iceServers.length===1&&data.iceServers.every(s=>Array.isArray(s.urls)&&s.urls.length>=1&&s.urls.length<=2&&s.urls.every(url=>allowed.test(url))&&typeof s.username==='string'&&s.username.length<=100&&typeof s.credential==='string'&&s.credential.length<=100);}
export function checkBootstrap(data){return checkBootstrapFor(data,TURN);}
export function checkVisitorBootstrap(data){return checkBootstrapFor(data,VISITOR_TURN)&&data.turnLimit==='shared_free_quota';}
export function gathered(pc,timeout=16000){
 if(pc.iceGatheringState==='complete')return Promise.resolve();
 return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',changed);};const changed=()=>{if(pc.iceGatheringState==='complete'){clean();resolve();}};pc.addEventListener('icegatheringstatechange',changed);timer=setTimeout(()=>{clean();reject(Error('No se pudo completar la conexión de voz.'));},timeout);changed();});
}
export class VoiceRTC{
 constructor({api=voiceApi,capture=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false}),peer=config=>new RTCPeerConnection(config),remote=()=>{},state=()=>{},gather=gathered,interval=(fn,ms)=>globalThis.setInterval(fn,ms),clear=id=>globalThis.clearInterval(id),intervalMs=20000,validateBootstrap=checkBootstrap}={}){
  Object.assign(this,{api,capture,peer,remote,state,gather,interval,clear,intervalMs,validateBootstrap});this.epoch=0;this.closed=true;
 }
 async start(consent){
  if(consent!==true||!this.closed)throw Error('Confirma el uso del micrófono.');
  this.closed=false;const epoch=++this.epoch;const current=()=>!this.closed&&epoch===this.epoch;
  this.state('connecting');let created;
  try{
   if(!readyVoice(await this.api('status')))throw Error('Voz WebRTC no disponible.');
   if(!current())return;
   const stream=await this.capture();
   if(!current()){stream.getTracks().forEach(t=>t.stop());return;}
   this.stream=stream;
   if(stream.getAudioTracks().length!==1||stream.getVideoTracks().length)throw Error('Solo se admite el micrófono.');
   created=await this.api('bootstrap',{consent:true});
   if(!this.validateBootstrap(created)){if(sid.test(created?.session??''))void this.api('close',{session:created.session}).catch(()=>{});throw Error('Configuración de voz no válida.');}
   if(!current()){void this.api('close',{session:created.session}).catch(()=>{});return;}
   this.session=created.session;
   const pc=this.peer({iceServers:created.iceServers,iceTransportPolicy:'relay',bundlePolicy:'max-bundle'});this.pc=pc;pc.addTrack(stream.getAudioTracks()[0],stream);
   pc.ontrack=event=>{if(current()&&event.track.kind==='audio')this.remote(event.streams[0]??new MediaStream([event.track]));};
   pc.onconnectionstatechange=()=>{if(!current())return;if(pc.connectionState==='connected')this.state('listening');if(['failed','closed','disconnected'].includes(pc.connectionState))void this.stop('error');};
   this.channel=pc.createDataChannel('iaprod-state');
   this.channel.onmessage=event=>{if(!current())return;try{const data=JSON.parse(event.data);if(data.state==='error'||data.state==='ended')void this.stop(data.state);else if(['listening','transcribing','thinking','synthesizing','speaking'].includes(data.state))this.state(data.state);}catch{}};
   const offer=await pc.createOffer();if(!current())return;await pc.setLocalDescription(offer);await this.gather(pc);
   if(!current())return;
   const answer=await this.api('offer',{session:this.session,sdp:pc.localDescription.sdp,type:'offer'});
   if(!current())return;if(answer?.type!=='answer'||typeof answer.sdp!=='string'||answer.sdp.length>32768)throw Error('Respuesta de voz inválida.');
   await pc.setRemoteDescription(answer);
   if(!current())return;this.timer=this.interval(()=>{if(current()&&!this.keepalivePending){this.keepalivePending=true;this.api('keepalive',{session:this.session}).then(r=>{if(!r?.ok&&current())void this.stop('error');}).catch(()=>{if(current())void this.stop('error');}).finally(()=>{this.keepalivePending=false;});}},this.intervalMs);
  }catch(error){if(current()){await this.stop('error');throw error;}}
 }
 mute(value){this.stream?.getAudioTracks().forEach(t=>{t.enabled=!value;});}
 async stop(state='ended'){
  if(this.closed)return;this.closed=true;this.epoch++;const session=this.session;this.session=null;
  if(this.timer){this.clear(this.timer);this.timer=null;}
  const pc=this.pc;this.pc=null;if(pc){pc.onconnectionstatechange=null;pc.ontrack=null;}
  if(this.channel){this.channel.onmessage=null;this.channel.close();this.channel=null;}
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;if(pc)pc.close();this.remote(null);this.state(state);
  if(session)await this.api('close',{session}).catch(()=>{});
 }
}
