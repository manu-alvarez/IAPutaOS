# IAProd OS · recuperación de voz conversacional real (31-12-2026)

**Resultado de auditoría:** no hay WebRTC operativo en IAProd OS. No se debe cambiar la etiqueta `webRTC:false` hasta probar una conversación bidireccional real con transporte y permisos válidos. El presente documento es un plan técnico, no un despliegue.

## Evidencia del original y del entorno

- Fuente original publicada: IAPutaOS main `738061a9637b26ffd74169443f1b9f23808006d3` (IAProd OS). `frontend/src/App.jsx`: dictado web puntual, MediaRecorder y solicitud HTTP completa según modo; reproducción mediante SpeechSynthesis. `EnhancedTools.jsx`: voz del dispositivo. No cliente LiveKit ni RTCPeerConnection. La vista local de cámara/pantalla es otra función.
- Backend heredado del Mac (loopback 8006): `tts_stt_adapter.py` usa Groq Whisper por archivo o bytes completos y Edge TTS para convertir la respuesta en base64. No transporte continuo, ni interrupción full duplex. No exponer ese backend heredado.
- Adaptador central de propietario `iaprod_owner.py`: una sesión existente, alcance IAProd, `available` de Strict Gateway, diagnóstico tipado y `webRTC:false`, no reconexión automática tras solicitud ambigua. El estado actual textual se conserva.
- El documento original LIVEKIT_ROADMAP se refiere a Nikolina, no certifica una integración de IAProd. Nikolina e IT English Coach son independientes e intocables.
- Entorno legacy Mac: groq 1.6.0, edge-tts 7.2.8, FastAPI 0.140.7, uvicorn 0.51.0. No aiortc/av/faster-whisper/Piper/Silero/LiveKit en el venv verificado. FFmpeg y say están disponibles en Mac; no bastan para WebRTC remoto.
- VPS existente: 11,955 MiB RAM total, 10,948 MiB disponibles, 77 GB disco libre en la comprobación. Python 3 disponible. No se identifican aiortc, AV, Whisper, Piper, Silero, LiveKit, TURN ni FFmpeg en el entorno base/servicios verificados. No se ha instalado nada. La carga simultánea de GPU/CPU no se ha medido.
- No se ha leído audio, transcripciones, logs, bases de datos, credenciales ni historial personal durante esta revisión. No se ha hecho inferencia.

## Elección de arquitectura

Como alternativa de mayor escala, **LiveKit self-host dedicado en el VPS** (Apache-2.0) para transporte RTC y control de sesión, con agente IAProd separado de Nikolina, STT multilingüe local (faster-whisper CPU int8 modelo base o small, VAD WebRTC en el candidato, ajuste tras medición) y Piper es_ES local con modelo cuya tarjeta/licencia se revise. En este diseño el micrófono permanece abierto durante la reproducción y el VAD puede interrumpirla. El motor local de transcripción convierte segmentos/ventanas a texto; no anunciar transcripción streaming verdadera hasta medir parciales. El Gateway IAProd existente devuelve respuesta de texto completa; inicialmente el agente devuelve el audio de cada respuesta, no promete tokens/audio generados por streaming.

Elección de este candidato para un solo usuario: aiortc (BSD-3-Clause) + coturn local en VPS. Menor infraestructura de SFU pero mayor trabajo de implementación (signalling, ICE, audio pacing/jitter, VAD, interrupciones, deadlines, red móvil). LiveKit ofrece mejor SDK iPhone/Safari, Android/Chrome, control de turnos, interoperabilidad y posibilidad de extensión futura; este candidato reduce infraestructura al usar aiortc/coturn y mantiene el control explícito.

La nube Gemini Live puede ser técnicamente apta, pero no se ha certificado su cuota gratuita independiente ni su no-recarga. No reutilizar claves/agentes existentes de Nikolina, ni enviar audio a un tercero por defecto. LiveKit Inference y Cloudflare TURN no son equivalentes a autoalojamiento gratis: Cloudflare documenta coste por GB tras la franquicia. No añadir planes ni métodos de pago. La cuota textual del Strict Gateway existente conserva sus reglas y fallback gratuitos ya aprobados; no abrir una nueva vía hacia proveedores no verificados.

## Contrato de implementación (nueva función, no nueva app)

1. Mantener el dominio/app original y añadir en la pestaña Voz **Iniciar conversación**: explica micrófono activo, audio transportado solo al VPS propio y que la transcripción del turno podrá pasar al Gateway existente. Permiso explícito inicial, sin confirmaciones mecánicas por turno. Controles de mute, detener, conexión y audio remoto. Entrada pública existente queda accesible; función real usa la sesión de propietario existente, sin nuevo usuario ni contraseña.
2. En la aplicación central de propietario, añadir rutas exactas para estado, emisión de token de sala (POST con consentimiento) y cierre. Reusar sesión y permiso de IAProd, verificar origen exacto `https://msbross.me`, limitar a 1 sesión por propietario y 10 minutos inicialmente; token efímero con sala aleatoria, identidad no descriptiva, solo audio publish/subscribe; no grabación ni historial. No enviar credenciales permanentes al navegador. No incrustar control remoto ni terminal en el endpoint RTC.
3. En VPS: servicio dedicado usuario sin privilegios, bind señalización loopback HTTPS mediante proxy y hostname propio de media con certificado válido; ICE/UDP y fallbacks TCP/TURN TLS según puertos libres y firewall. Publicar solo los puertos necesarios de media, nunca la API del host; TURN autenticado con credenciales temporales, no relay abierto. Cloudflare HTTP Tunnel no transporta UDP público browser-to-server. No tocar las rutas/servicios de voz independientes ya existentes.
4. Agente: suscripción al track de audio correcto, resample PCM 16 kHz, VAD, buffers acotados solo en memoria; máximo 20 s de turno, detectar fin de voz; texto (no audio) al endpoint Strict IAProd con request_id único, mismo contrato free_only y no reintentos ambiguos. TTS Piper español sin persistencia, devolver audio por WebRTC; cancelar colas de síntesis/reproducción inmediatamente si vuelve a hablar, no duplicar llamamientos LLM. Conservar respuesta textual accesible y no confundir disponibilidad textual con disponibilidad media.
5. Congelar versiones verificadas de las dependencias y hash de modelos/archivos, revisar licencia/model card. Instalación aislada en VPS, sin cambiar Python sistema/otros entornos. Medir carga y latencia antes del despliegue. Una sola sesión de propietario y límites de memoria/CPU/conexiones; fail closed ante quota/unavailable/ICE error. No generan costes nuevos de proveedor; revisar que el tráfico se ajusta al contrato actual VPS.
6. Registros de auditoría mínimos (inicio/cierre, causa de fallo genérica, contadores), sin SDP, IP, texto, audio o tokens. Por defecto no grabar ni guardar. Si se añadiera grabación más adelante será explícita, separada y con ubicación/retención controlada.

## Pruebas que acreditarán WebRTC

- Peer connection ICE connected/completed; DTLS establecido, RTP audio inbound y outbound con contadores crecientes en ambos extremos. Prueba sintética aislada, no conversación de usuario.
- Sesión/owner inexistente, origen ajeno, token caduco y segunda sala simultánea: rechazo determinista. Token no reutilizable en otra sala. Expiración/revocación detiene transporte.
- Prueba sintética: turno, STT mock, una llamada stub a Gateway, TTS mock, interrupción/barge-in durante audio de salida; no persistencia; mute/cierre detienen captura de mic, pista remota y buffers. En pruebas CPU no se consume cuota de IA.
- Solo tras instalar y validar transporte: benchmark local de STT/TTS con frase sintética española y dos navegadores (Safari iPhone y Chrome Android/macOS), red móvil y WiFi; no punto de control de host. Si la latencia o calidad son insuficientes, mantener función en estado de pruebas, no afirmar producción plena.
- Status de Core reportará webRTC:true únicamente si el servidor de media, STT/TTS local, Strict Gateway y sesión están comprobados; caso contrario explicación breve y dictado existente como respaldo.

## Fuentes oficiales

- LiveKit self-host (Apache-2.0): https://github.com/livekit/livekit
- LiveKit media ports/TURN TLS: https://docs.livekit.io/transport/self-hosting/ports-firewall/ y https://docs.livekit.io/transport/self-hosting/deployment/
- LiveKit pipeline vs speech-to-speech: https://docs.livekit.io/agents/models/pipelines/
- aiortc BSD y ejemplo de transporte: https://github.com/aiortc/aiortc
- Faster Whisper CPU int8/VAD: https://github.com/SYSTRAN/faster-whisper
- Piper local API y voces/licencias: https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md y https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md
- Cloudflare TURN potencialmente facturable: https://developers.cloudflare.com/realtime/turn/
- Cloudflare Tunnel protocolos no HTTP: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/protocols/
