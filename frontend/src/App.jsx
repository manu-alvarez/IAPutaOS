import { useState, useRef, useEffect } from 'react';
import NeuralOrb from './components/NeuralOrb.jsx';
import Orb3D from './components/Orb3D.jsx';
import OrbBoundary from './components/OrbBoundary.jsx';
import './index.css';
import EnhancedTools from './components/EnhancedTools.jsx';
import {safeOwnerBase,fitImage,imageFromFile,localVoice,modeSwitchAllowed} from './lib/local-media.mjs';
import {statusFor} from './lib/public-assist.mjs';
import {getCoreCapabilities} from './lib/core-status.mjs';
import {ownerStatus,ownerTool,localVoiceAction} from './lib/owner-core.mjs';
import {voiceApi,readyVoice} from './lib/voice-rtc.mjs';

// API Configuration from environment variables
const OWNER_AVAILABLE = import.meta.env.VITE_OWNER_API_AVAILABLE === 'true';
const API_BASE_URL = safeOwnerBase(import.meta.env.VITE_API_BASE_URL || '/api');

import { 
  IconEye, IconCamera, IconMonitor, IconGlobe, 
  IconCalendar, IconMail, IconSend, IconTerminal, 
  IconMic, IconMicOff, IconTrash2, IconSmartphone 
} from './components/Icons.jsx';


import { CORE_PLUGINS, TOOLS } from './config/plugins.js';
import CorePlugins from './components/CorePlugins.jsx';
import SidePanel from './components/SidePanel.jsx';
import MobileDrawer from './components/MobileDrawer.jsx';
import ControlFooter from './components/ControlFooter.jsx';

function App() {
  const [orbState, setOrbState] = useState('ready');
  const [volume, setVolume] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Advanced State
  const [transcript, setTranscript] = useState(null);
  const [visionImage, setVisionImage] = useState(null);
  const [userInput, setUserInput] = useState('');
  const [showTools, setShowTools] = useState(false);
  const [useOrb3D, setUseOrb3D] = useState(false);
  const [accessMode, setAccessMode] = useState('public');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsTab, setToolsTab] = useState('text');
  const [publicCore,setPublicCore]=useState({state:'checking',models:[]});
  const [coreRefresh,setCoreRefresh]=useState(0);
  const [ownerCore,setOwnerCore]=useState({available:false});
  const [rtcReady,setRtcReady]=useState(false);
  const [lastReply, setLastReply] = useState('');
  const [publicPicture, setPublicPicture] = useState(null);
  const [replyModel, setReplyModel] = useState('');
  const [historyEpoch,setHistoryEpoch] = useState(0);
  const recognitionRef = useRef(null);
  const frameRef = useRef(null);
  const streamRef = useRef(null);
  const ownerMode = accessMode === 'owner' && OWNER_AVAILABLE;
  useEffect(()=>{let active=true;setPublicCore({state:'checking',models:[]});statusFor('iaprod-os').then(s=>{if(active)setPublicCore({state:'ready',models:Array.isArray(s.models)?s.models.filter(x=>typeof x==='string'):[]});}).catch(()=>{if(active)setPublicCore({state:'unavailable',models:[]});});return()=>{active=false;};},[coreRefresh]);
  useEffect(()=>{let active=true;ownerStatus().then(s=>{if(active)setOwnerCore(s)});return()=>{active=false;};},[coreRefresh]);
  useEffect(()=>{let active=true;voiceApi('status').then(s=>{if(active)setRtcReady(readyVoice(s));}).catch(()=>{if(active)setRtcReady(false);});return()=>{active=false;};},[coreRefresh]);
  const core=getCoreCapabilities(CORE_PLUGINS,{publicCore,ownerCore,ownerMode,rtcReady,dictation:!!(window.SpeechRecognition||window.webkitSpeechRecognition),speech:!!window.speechSynthesis,camera:!!navigator.mediaDevices?.getUserMedia,screen:!!navigator.mediaDevices?.getDisplayMedia});
  const resetMode = next => {
    setAccessMode(next);setUserInput('');setTranscript(null);setLastReply('');setReplyModel('');setVisionImage(null);setPublicPicture(null);setToolsOpen(false);setShowTools(false);setHistoryEpoch(v=>v+1);
  };
  const openTools = tab => {
    if(ownerMode){
      if(!modeSwitchAllowed(orbState))return;
      if(!window.confirm('Cambiar al modo público separado. El texto personal, capturas y respuesta actual no se copiarán. ¿Continuar?'))return;
      resetMode('public');
    }
    setToolsTab(tab);setToolsOpen(true);
  };
  const appendReply = (text,model='',ready=true) => {setLastReply(text);setReplyModel(model);setTranscript({type:'bot',text});if(ready)setOrbState('ready');};
  const readReply = () => {
    if(!ownerMode){openTools('voice');return;}
    if(!lastReply||!modeSwitchAllowed(orbState)||!window.speechSynthesis)return;
    const voice=localVoice(speechSynthesis.getVoices());
    if(!voice){setTranscript({type:'system',text:'No hay una voz local disponible; la respuesta personal no se enviará a otro servicio.'});return;}
    const u=new SpeechSynthesisUtterance(lastReply);u.voice=voice;u.lang=voice.lang;u.onend=()=>setOrbState('ready');u.onerror=()=>setOrbState('ready');
    setOrbState('speaking');speechSynthesis.cancel();speechSynthesis.speak(u);
  };
  useEffect(()=>()=>{if(recognitionRef.current){recognitionRef.current.onresult=null;recognitionRef.current.abort();}if(mediaRecorderRef.current){mediaRecorderRef.current.onstop=null;mediaRecorderRef.current.ondataavailable=null;if(mediaRecorderRef.current.state!=='inactive')mediaRecorderRef.current.stop();}streamRef.current?.getTracks().forEach(t=>t.stop());if(frameRef.current!==null)cancelAnimationFrame(frameRef.current);audioContextRef.current?.close();},[]);


  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = (date) => {
    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    return date.toLocaleDateString('es-ES', options);
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  };

  const initAudio = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const handleAudioPlayback = async (url) => {
    if (!url) { setOrbState('ready'); return; }
    try {
      initAudio();
      const target = new URL(url,window.location.origin);
      if(target.origin!==window.location.origin)throw Error('Audio externo no autorizado.');
      const res = await fetch(target,{credentials:'same-origin',cache:'no-store',redirect:'error'});
      if (!res.ok) throw new Error("Audio fetch failed");
      const buffer = await audioContextRef.current.decodeAudioData(await res.arrayBuffer());
      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);
      analyserRef.current.connect(audioContextRef.current.destination);
      dataArrayRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
      setOrbState('speaking');
      source.start(0);
      
      const updateVolume = () => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArrayRef.current);
          const vol = dataArrayRef.current.reduce((a, b) => a + b) / dataArrayRef.current.length;
          setVolume(vol / 255); // Normalize 0-1
          frameRef.current=requestAnimationFrame(updateVolume);
        }
      };
      updateVolume();
      source.onended = () => { if(frameRef.current!==null)cancelAnimationFrame(frameRef.current);frameRef.current=null;analyserRef.current=null;setOrbState('ready'); setVolume(0); };
    } catch (err) {
      console.error("Audio err:", err);
      setOrbState('ready');
    }
  };

  const sendCommand = async (endpoint, payload, isJson = true) => {
    if(!ownerMode){setTranscript({type:'system',text:'Backend original disponible solo en una instalación autenticada.'});return;}
    initAudio();
    setOrbState('processing');
    setVisionImage(null);
    try {
      const options = { 
        method: 'POST', credentials:'same-origin', cache:'no-store', redirect:'error',
        headers: {}, 
        body: payload 
      };
      if (isJson) options.headers['Content-Type'] = 'application/json';
      const fullUrl = `${API_BASE_URL}${endpoint}`;
      const res = await fetch(fullUrl, options);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      
      if (data.vision_url) {const u=new URL(data.vision_url,location.origin);if(u.origin===location.origin)setVisionImage(u.href);}

      const responseText = data.response || data.error || data.transcript || '';
      
      // Intercept __VISION_REQUEST__ markers from the backend
      if (responseText.startsWith('__VISION_REQUEST__:')) {
        if(!window.confirm('El asistente solicita una captura. ¿Quieres abrir el selector de cámara o pantalla?')){setOrbState('ready');return;}
        const visionType = responseText.split(':')[1];
        setTranscript({ type: 'system', text: visionType === 'webcam' ? '◈ ACTIVANDO WEBCAM...' : '◈ CAPTURANDO PANTALLA...' });
        if (visionType === 'webcam') {
          await captureWebcam();
        } else {
          await captureScreenshot();
        }
        return;
      }

      appendReply(responseText,'Backend personal',false);
      handleAudioPlayback(data.audio_url);
    } catch (err) {
      setOrbState('error');
      setTranscript({ type: 'error', text: `Error: ${err.message}` });
    }
  };

  // ═══ VISION: Capture screenshot via getDisplayMedia (Fallback to Gallery on Mobile) ═══
  const captureScreenshot = async () => {
    let stream=null;
    try {
      setOrbState('processing');
      
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      const isSupported = navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia;

      // Pantallas móviles no soportan getDisplayMedia nativo, usamos un selector de archivos como fallback
      if (isMobile || !isSupported) {
        setTranscript({ type: 'system', text: '◈ SELECCIONA UNA CAPTURA DE TU GALERÍA...' });
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.oncancel = () => {setOrbState('ready');setTranscript({type:'system',text:'◈ OPERACIÓN CANCELADA.'});};
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) {
            setOrbState('ready');
            setTranscript({ type: 'system', text: '◈ OPERACIÓN CANCELADA.' });
            return;
          }
          try{await sendVisionToBackend(await imageFromFile(file),'screenshot')}catch(e){setOrbState('error');setTranscript({type:'error',text:e.message});}
        };
        input.click();
        return;
      }

      setTranscript({ type: 'system', text: '◈ SELECCIONA LA PANTALLA A CAPTURAR...' });
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { mediaSource: 'screen' } });
      const track = stream.getVideoTracks()[0];
      const video=document.createElement('video');video.srcObject=stream;video.muted=true;video.playsInline=true;await new Promise((ok,fail)=>{video.onloadedmetadata=()=>video.play().then(ok,fail);video.onerror=fail;});
      const canvas=document.createElement('canvas');[canvas.width,canvas.height]=fitImage(video.videoWidth,video.videoHeight);
      canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
      track.stop();
      const base64 = canvas.toDataURL('image/jpeg', 0.8);

      setTranscript({ type: 'system', text: '◈ ANALIZANDO PANTALLA...' });
      await sendVisionToBackend(base64, 'screenshot');
    } catch (err) {
      console.error('Screenshot error:', err);
      setOrbState('error');
      setTranscript({ type: 'error', text: `Error captura pantalla: ${err.message}` });
    } finally {stream?.getTracks().forEach(t=>t.stop());}
  };

  // ═══ VISION: Capture webcam photo via getUserMedia ═══
  const captureWebcam = async () => {
    let stream = null;
    try {
      setOrbState('processing');
      setTranscript({ type: 'system', text: '◈ ACTIVANDO CÁMARA...' });
      
      const constraints = { 
        video: { 
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      };
      
      stream = await navigator.mediaDevices.getUserMedia(constraints);

      const video = document.createElement('video');
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      video.muted = true;
      
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = () => {
          video.play().then(resolve).catch(reject);
        };
        video.onerror = reject;
      });

      // Wait for focus/lighting stabilization
      await new Promise(r => setTimeout(r, 800));

      const canvas = document.createElement('canvas');
      [canvas.width,canvas.height]=fitImage(video.videoWidth,video.videoHeight);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0,canvas.width,canvas.height);
      const base64 = canvas.toDataURL('image/jpeg', 0.85);

      setTranscript({ type: 'system', text: '◈ ANALIZANDO IMAGEN...' });
      stream.getTracks().forEach(t=>t.stop());
      await sendVisionToBackend(base64, 'webcam');
    } catch (err) {
      console.error('Webcam error:', err);
      setOrbState('error');
      setTranscript({ type: 'error', text: `Error cámara: ${err.name === 'NotAllowedError' ? 'Permiso denegado' : err.message}` });
    } finally {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    }
  };

  // ═══ Send captured image to backend for AI analysis ═══
  const sendVisionToBackend = async (base64Image, source) => {
    if(!ownerMode){setPublicPicture(base64Image);openTools('vision');setOrbState('ready');setTranscript({type:'system',text:'Imagen preparada localmente. Autoriza el envío en Visión.'});return;}
    if(!window.confirm('¿Enviar la captura seleccionada al backend personal autenticado?')){setOrbState('ready');return;}
    try {
      const res = await fetch(`${API_BASE_URL}/vision-analyze`, {
        method: 'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image, source })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if(data.vision_url){const u=new URL(data.vision_url,location.origin);if(u.origin===location.origin)setVisionImage(u.href);}
      appendReply(data.response,'Backend personal · visión',false);
      handleAudioPlayback(data.audio_url);
    } catch (err) {
      setOrbState('error');
      setTranscript({ type: 'error', text: `Error análisis: ${err.message}` });
    }
  };

  const handleToolAction = (tool) => {
    if(!modeSwitchAllowed(orbState))return;
    if (tool.action === 'screenshot') {
      captureScreenshot();
    } else if (tool.action === 'webcam') {
      captureWebcam();
    } else if (tool.cmd) {
      if(!ownerMode){setTranscript({type:'system',text:'Esta herramienta original requiere una sesión personal autenticada. No se ha leído ni enviado ningún dato.'});return;}
      handleTextInput(tool.cmd);
    }
  };

  const directDiagnostic = async (action,read=false) => {
    const tool={'diag-system':'system.status','diag-core':'core.health','diag-gateway':'gateway.health'}[action];
    if(!tool||!ownerCore?.capabilities?.diagnostics){setTranscript({type:'system',text:'Diagnóstico personal no autorizado. No se ha ejecutado ningún comando.'});return;}
    setOrbState('processing');
    try{const r=await ownerTool({tool,consent:true});let text;
      if(tool==='system.status')text=`Mac: ${r.logicalCPUs} CPU lógicas, carga 1 min ${r.load1m}, disco libre ${(r.diskFreeBytes/1073741824).toFixed(1)} GiB de ${(r.diskTotalBytes/1073741824).toFixed(1)} GiB.`;
      else if(tool==='core.health')text=r.legacyCoreOnline?'Motor original en línea, aislado.':'Motor original no disponible.';
      else text=r.gatewayAvailable?'Gateway VPS disponible, solo Free y cloud primero.':'Gateway VPS no disponible.';
      appendReply(text,'Diagnóstico directo');
      if(read&&window.speechSynthesis){const voice=localVoice(speechSynthesis.getVoices());if(voice){const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang;speechSynthesis.speak(u);}}
    }catch{setOrbState('error');setTranscript({type:'error',text:'Diagnóstico no disponible. No se ha ejecutado un comando.'});}
  };
  const handleTextInput = (text) => {
    if (!text.trim()||!modeSwitchAllowed(orbState)) return;
    const action=localVoiceAction(text);if(!ownerMode&&action==='browse'){openTools('dive');return;}if(!ownerMode&&action?.startsWith('diag-')){void directDiagnostic(action);return;}
    if(!ownerMode){setUserInput(text);openTools('text');setShowTools(false);return;}
    setTranscript({ type: 'user', text });
    setUserInput('');
    setShowTools(false);
    void sendCommand('/text-command', JSON.stringify({ text }));
  };

  const clearMemory = async () => {
    if(!modeSwitchAllowed(orbState))return;
    if(!ownerMode){setUserInput('');setTranscript(null);setLastReply('');setPublicPicture(null);setHistoryEpoch(v=>v+1);setOrbState('ready');return;}
    if(!window.confirm('¿Eliminar la memoria de la sesión personal activa? Esta acción no se puede deshacer.'))return;
    setOrbState('processing');
    try {
      const result=await fetch(`${API_BASE_URL}/clear-memory`, {
        method: 'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers: {}
      });
      if(!result.ok)throw Error('No se pudo limpiar la memoria.');
      setLastReply('');setReplyModel('');setVisionImage(null);setTranscript({ type: 'system', text: '◈ MEMORIA PURGADA.' });
    } catch (err) {
      setTranscript({type:'error',text:'No se pudo limpiar la memoria.'});
    } finally {setOrbState('ready');}
  };

  const toggleMic = async () => {
    if(orbState==='processing'||orbState==='speaking')return;
    if(!ownerMode){
      if(recognitionRef.current){recognitionRef.current.stop();return;}
      const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(!Speech){setTranscript({type:'error',text:'Dictado no disponible en este navegador. Escribe la consulta.'});return;}
      if(!window.confirm('El dictado puede usar el proveedor de reconocimiento de voz de tu navegador. ¿Activarlo? El texto no se enviará automáticamente a la IA.'))return;
      const rec=new Speech();recognitionRef.current=rec;rec.lang='es-ES';rec.continuous=false;rec.interimResults=false;
      rec.onresult=e=>{const text=Array.from(e.results).map(r=>r[0].transcript).join(' ');const action=localVoiceAction(text);if(action){if(action.startsWith('diag-')){void directDiagnostic(action,true);return;}if(action==='browse'){openTools('dive');return;}if(action==='core')setCoreRefresh(v=>v+1);setToolsTab(action);setToolsOpen(true);setTranscript({type:'system',text:'Herramienta abierta por voz. No se ha enviado texto.'});return;}setUserInput(prev=>prev?prev+' '+text:text);setTranscript({type:'system',text:'Dictado listo para editar. No se ha enviado.'});};
      rec.onend=()=>{recognitionRef.current=null;setOrbState('ready');};
      rec.onerror=()=>{recognitionRef.current=null;setOrbState('error');setTranscript({type:'error',text:'No se pudo reconocer la voz.'});};
      try{rec.start();setOrbState('listening');}catch(e){recognitionRef.current=null;setOrbState('error');setTranscript({type:'error',text:e.message});}
      return;
    }
    initAudio();
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
      try {
        if(!window.confirm('Se grabará audio para el backend personal autenticado. ¿Iniciar?'))return;
        setOrbState('processing');
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current=stream;
        mediaRecorderRef.current = new MediaRecorder(stream);
        chunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        mediaRecorderRef.current.onstop = async () => {
          setOrbState('processing');
          setTranscript({ type: 'system', text: '◈ PROCESANDO AUDIO...' });
          setVisionImage(null);
          
          const type = mediaRecorderRef.current?.mimeType || chunksRef.current[0]?.type || 'audio/webm';
          const audioBlob = new Blob(chunksRef.current, { type });
          const formData = new FormData();
          formData.append('audio_file',audioBlob,'recording.'+(type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm')); // Backend expects 'audio_file' due to routes.py
          stream.getTracks().forEach(track => track.stop());streamRef.current=null;
          await sendCommand('/voice-command', formData, false);
        };

        mediaRecorderRef.current.start();
        setOrbState('listening');
        setTranscript({ type: 'system', text: '◈ ESCUCHANDO...' });
      } catch (err) {
        streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;
        console.error("Mic error:", err);
        setOrbState('error');
        setTranscript({ type: 'error', text: `Mic: ${err.message}` });
      }
    } else {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="premium-container">
      {/* Background Ambient Particles */}
      <div className="ambient-background" />
      
      {/* Top Contextual Info & Tools Button (Mobile) */}
      <div className="top-info-bar flex justify-between items-center w-full px-4">
        <span>Hoy es {formatDate(currentTime)}. Son las {formatTime(currentTime)}.</span>
        <div className="iaprod-top-tools"><button type="button" disabled={ownerMode&&!modeSwitchAllowed(orbState)} onClick={()=>openTools('text')}>IA Free{!ownerMode&&publicCore.state==='ready'?' · Activa':''}</button><button type="button" disabled={ownerMode&&!modeSwitchAllowed(orbState)} onClick={()=>openTools('repo')}>Repositorios</button><button type="button" disabled={ownerMode&&!modeSwitchAllowed(orbState)} onClick={()=>openTools('voice')}>Voz{rtcReady?' · RTC':''}</button><button type="button" disabled={ownerMode&&!modeSwitchAllowed(orbState)} onClick={()=>openTools('resources')}>Conectar recursos</button><button type="button" disabled={ownerMode&&!modeSwitchAllowed(orbState)} onClick={()=>openTools('dive')}>OpenDive</button><button type="button" onClick={()=>openTools('core')}>Core</button>{OWNER_AVAILABLE&&<button type="button" disabled={!modeSwitchAllowed(orbState)} onClick={()=>{if(modeSwitchAllowed(orbState))resetMode(ownerMode?'public':'owner');}}>Modo {ownerMode?'personal':'público'}</button>}</div>
        <button 
          onClick={() => setShowTools(!showTools)}
          className="md:hidden w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/50"
        >
          <IconSmartphone className="w-4 h-4" />
        </button>
      </div>

      <main className="main-interface">
        {/* Left Panel (Tools - Desktop) */}
        <SidePanel tools={TOOLS.map(t=>({...t,sub:!ownerMode&&t.cmd?'Solo conexión personal':t.sub}))} onAction={handleToolAction} />

        {/* Center Panel (Orb, Neural Title & Transcript) */}
        <div className="center-panel relative w-full h-full">
          <div className="orb-wrapper w-full h-full flex flex-col items-center justify-center">
            
            {/* The Animated Orb — Switch between NeuralOrb (CSS) and Orb3D (THREE.js) */}
            {useOrb3D ? (
              <OrbBoundary fallback={<><NeuralOrb audioLevel={volume} orbState={orbState}/><p className="text-xs text-white/60">WebGL no disponible. Orbe neural activo.</p></>}><Orb3D audioLevel={volume} orbState={orbState} /></OrbBoundary>
            ) : (
              <NeuralOrb audioLevel={volume} orbState={orbState} />
            )}
            
            <div className="text-center mt-8">
              <div 
                className="neural-title-v7 cursor-pointer select-none" 
                onClick={() => setUseOrb3D(!useOrb3D)}
                title={`Orbe: ${useOrb3D ? '3D Plasma' : 'Neural CSS'} — Click para cambiar`}
              >
                IAProd OS:
              </div>
              <div className="text-white/50 text-sm tracking-[0.3em] mt-2 uppercase font-mono">Welcome to the Next Level</div>
              <div 
                className="text-[9px] text-white/20 mt-1 font-mono tracking-widest cursor-pointer hover:text-white/40 transition-colors"
                onClick={() => setUseOrb3D(!useOrb3D)}
              >
                [{useOrb3D ? '3D PLASMA' : 'NEURAL CSS'}] ↻
              </div>
            </div>

            {/* Original transcript overlay, now also displays real assistant text. */}
            {transcript && (transcript.type === 'system' || transcript.type === 'error' || transcript.type === 'user' || transcript.type === 'bot' || visionImage) && (
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-full max-w-lg z-20 pointer-events-none px-4">
                <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-2xl pointer-events-auto">
                  {visionImage && (
                    <div className="mb-3 w-32 h-auto rounded-lg overflow-hidden border border-white/10 shadow-lg">
                      <img src={visionImage} alt="Vision" className="w-full h-full object-cover" />
                    </div>
                  )}
                  {transcript.type === 'user' ? (
                    <div>
                      <span className="text-[10px] text-white/30 tracking-wider font-mono">TÚ</span>
                      <p className="text-sm text-white/70 mt-1">{transcript.text}</p>
                      <span className="text-[10px] text-purple-400 animate-pulse mt-2 block font-mono">◈ PROCESANDO...</span>
                    </div>
                  ) : transcript.type === 'bot' ? (
                    <div><span className="text-[10px] text-purple-300 font-mono">{replyModel||'IA'}</span><p className="text-sm text-white/80 mt-1 max-h-40 overflow-auto whitespace-pre-wrap">{transcript.text}</p><button type="button" onClick={readReply} disabled={ownerMode&&!modeSwitchAllowed(orbState)} className="text-xs text-purple-300">Leer respuesta</button></div>
                  ) : transcript.type === 'system' ? (
                    <span className={`text-sm font-bold tracking-wider animate-pulse font-mono ${orbState === 'listening' ? 'text-red-400' : 'text-purple-400'}`}>
                      {transcript.text}
                    </span>
                  ) : transcript.type === 'error' ? (
                    <span className="text-sm text-red-400 font-bold">{transcript.text}</span>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel (Core Plugins) */}
        <CorePlugins plugins={core} onOpen={openTools} />
      </main>

      {/* ── MOBILE TOOLS DRAWER ── */}
      <MobileDrawer 
        tools={TOOLS.map(t=>({...t,sub:!ownerMode&&t.cmd?'Solo conexión personal':t.sub}))}
        showTools={showTools}
        setShowTools={setShowTools}
        onAction={handleToolAction}
      />

      {/* Bottom Interface (Mic, Input, Memory) */}
      {!ownerMode&&<EnhancedTools key={historyEpoch} open={toolsOpen} onClose={()=>setToolsOpen(false)} tab={toolsTab} setTab={setToolsTab} prompt={userInput} setPrompt={setUserInput} picture={publicPicture} setPicture={setPublicPicture} onReply={appendReply} onBusy={v=>setOrbState(v?'processing':'ready')} lastReply={lastReply} core={core} publicCore={publicCore} ownerCore={ownerCore} onRefreshCore={()=>setCoreRefresh(v=>v+1)}/>}
      <ControlFooter 
        orbState={orbState}
        userInput={userInput}
        setUserInput={setUserInput}
        onTextInput={handleTextInput}
        onToggleMic={toggleMic}
        onClearMemory={clearMemory}
      />
    </div>
  );
}

export default App;
