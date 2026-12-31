import {useEffect,useRef,useState} from 'react';
import {VoiceRTC,voiceApi,readyVoice} from '../lib/voice-rtc.mjs';
const labels={idle:'Listo',connecting:'Conectando…',listening:'Escuchando',transcribing:'Interpretando voz',thinking:'Consultando IA',synthesizing:'Preparando respuesta',speaking:'Hablando · puedes interrumpir',error:'Conexión no disponible',ended:'Conversación finalizada'};
export default function VoiceConversation(){
 const audio=useRef(null),controller=useRef(null),mounted=useRef(false);
 const [available,setAvailable]=useState(false),[checked,setChecked]=useState(false),[consent,setConsent]=useState(false),[state,setState]=useState('idle'),[mute,setMute]=useState(false),[manual,setManual]=useState(false),[message,setMessage]=useState('');
 const active=!['idle','error','ended'].includes(state);
 useEffect(()=>{mounted.current=true;const c=new VoiceRTC({state:s=>{if(mounted.current)setState(s);},remote:stream=>{if(audio.current){audio.current.srcObject=stream;if(stream)audio.current.play().catch(()=>{if(mounted.current)setManual(true);});}if(!stream&&mounted.current)setManual(false);}});controller.current=c;
 const ready=!!(window.RTCPeerConnection&&navigator.mediaDevices?.getUserMedia);
 if(ready)voiceApi('status').then(s=>{if(mounted.current){setAvailable(readyVoice(s));setChecked(true);}}).catch(()=>{if(mounted.current)setChecked(true);});else setChecked(true);
 const stop=()=>void c.stop();window.addEventListener('pagehide',stop);
 return()=>{mounted.current=false;window.removeEventListener('pagehide',stop);void c.stop();};
 },[]);
 async function start(){setMessage('');setMute(false);try{await controller.current.start(consent);}catch(e){if(mounted.current)setMessage(e.message);}}
 return <section className="voice-conversation" aria-label="Conversación de voz WebRTC">
  <h3>Conversación en directo</h3>
  <p>{!checked?'Verificando el servicio de voz…':available?'WebRTC personal · audio en el servidor propio.':'Voz WebRTC aún no disponible. Puedes usar el dictado existente y lectura por voz.'}</p>
  {available&&<><label className="voice-permission"><input type="checkbox" checked={consent} disabled={active} onChange={e=>setConsent(e.target.checked)}/> Activar micrófono continuo; el audio se procesa en el servidor propio sin guardar grabaciones ni historial. El texto de cada turno se envía al Gateway personal. Puedes interrumpir y finalizar en cualquier momento.</label><div className="voice-controls"><button type="button" disabled={!consent||active} onClick={start}>Iniciar conversación</button><button type="button" disabled={!active} onClick={()=>{controller.current.mute(!mute);setMute(!mute);}}>{mute?'Activar micrófono':'Silenciar'}</button><button type="button" disabled={!active} onClick={()=>void controller.current.stop()}>Finalizar</button>{manual&&<button type="button" onClick={()=>audio.current?.play().then(()=>setManual(false)).catch(()=>setMessage('Activa sonido en el navegador.'))}>Activar sonido</button>}</div></>}
  <audio ref={audio} autoPlay playsInline aria-label="Respuesta de voz remota"/><p role="status" aria-live="polite">{labels[state]}{message?' · '+message:''}</p>
 </section>;
}
