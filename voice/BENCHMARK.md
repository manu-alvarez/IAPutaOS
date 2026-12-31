# Resultados comprobados · IAProd Voice · 31-12-2026

**Candidato funcional en staging loopback; NO publicado/no operativo en internet.** El original 738061a permanece intacto en producción. La rama contiene integración del orbe/UI existente, no una nueva aplicación.

## Pruebas

- Frontend original: build Vite correcto; 20/20 unitarias JavaScript (5 nuevas de WebRTC), navegador Chrome escritorio 1440 y móvil 390 con servicio sintético, botón directo Voz, consentimiento requerido, cero POST y errores JavaScript.
- Python VAD/turnos/política ICE: 7/7. Puente de sesión propietario ASGI 3/3. Adaptador de Strict Gateway mock 3/3 (status exacto, un único POST, sin reintento 429, no dispatch si política no certificada).
- Mac aislado: peer RTC real loopback (DTLS/ICE connected, RTP entrada/salida en ambos, silencio PCM sintético), 1/1; imports aiortc/AV/WebRTC VAD reales en carpeta temporal. Corrigió colisión de método de emisor de eventos detectada en prueba. Sin audio de usuario, grabación, nube o credencial.
- VPS actual: 48 wheels exactas con hashes y `pip check` sin dependencias rotas; modelos Whisper MIT y Piper es_ES-davefx-medium (cadena de entrenamiento CC0) verificados mediante hashes/commit oficial; excluidas muestras de audio. Venv temporal 505M, modelos 666M incluyendo base+small, total ~1.17GB.
- VPS loopback real 1/1: 1.49s ejecución, máx RSS 105764 KiB; RTP entrante/saliente en ambos peers. ASGI señalización privada 2/2 (consentimiento, una sesión, scopes, cierre, sin auth/query arbitrarias). Ningún puerto público solicitado escuchando tras pruebas.

## Local STT/TTS sintético en VPS

CPU acotada a 3 cores, sin importación de datos personales, socket.connect bloqueado durante benchmark de modelos, no se invocó Gateway.

| Modelo | WER frase 1 | WER frase 2 | TTS | STT | RSS máx | Resultado |
|---|---:|---:|---|---|---:|---|
| Whisper base | 12.5% (sustitución de palabra clave) | 0% | 0.093–0.158s | 0.968–1.034s | 464976 KiB | No supera criterio estricto |
| Whisper small | 12.5% (una palabra no clave) | 0% | 0.327–0.332s | 5.034–5.122s | 761160 KiB | Supera ambas pruebas sintéticas |

Frase 1 sintética «Hola. Esta es una prueba local de voz.»: base produjo «... de Boff»; small produjo «Toda, esta es una prueba local de voz.»; frase de acción artificial «Abre el panel de herramientas, por favor.» exacta en ambos. El criterio exige WER ≤25% y conservar términos clave; pequeñas frases artificiales no constituyen una validación de voz humana. No se ejecutó ninguna acción de los textos ni se invocó IA externa.

Small: carga del motor 2.48s; duración de audio 2.30–2.87s; CPU 28.669s acumulado, 212% CPU en prueba de 13.94s; máximo RSS ~744MiB. Base: carga ~1s, CPU 221% en prueba de 3.75s, más rápido pero falla palabra clave. **Recomendación inicial de calidad: small**, medición real en iPhone/Android pendiente; ~5s STT más VAD/LLM/TTS no es respuesta instantánea. El transporte de audio es full duplex y admite interrupción; la respuesta lingüística es por turnos. No anunciar un motor de habla a habla en tiempo real de baja latencia.

## Costes / siguientes pasos

Sin nuevo coste de inferencia, cuenta, recarga ni suscripción. Descargas entrantes oficiales: ~211MB base+Piper y ~486MB small; paquetes en wheel fijadas. Contabo documenta tráfico entrante ilimitado/no medido y uso razonable: https://help.contabo.com/en/support/solutions/articles/103000271195-are-there-any-bandwith-or-traffic-limits-at-contabo- . Voz local no usa proveedores externos de audio.

Pendiente producción: validar reglas del proveedor, implementar firewall incremental exacto (actual INPUT ACCEPT/UFW inactivo, sin tocar otros servicios), DNS A y certificado de TURN propio, instalar coturn aislado y verificar relay-to-relay; usar sesión existente del propietario, gateway privado y token temporal, ninguna cuenta de app nueva. Prueba Safari/Chrome y calidad/latencia antes de habilitar `verified`. No exponemos host, control, email ni comandos remotos. Nikolina e IT English Coach no se han modificado.
