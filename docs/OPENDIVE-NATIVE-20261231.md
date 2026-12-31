# IAProd OS · OpenDive nativo

Adaptación incremental del patrón original Dive Web de UIEP (`apps/uiep/dive-voice.mjs`, parseOrder y ejecución confirmada). No se enlaza ni incrusta la web UIEP: interfaz original IAProd, pestaña OpenDive, órdenes en español y voz según navegador, plan verificable y resultado de operaciones reales. Preserva recursos y orbe original.

- Orden inspección de repositorio público → GitHub metadata/commit/árbol existentes (sin ejecución ni credenciales), plan de ingeniería determinista descargable, con evidencia de commit. No lee todos los archivos ni afirma auditar código entero.
- Adjuntos locales seleccionados por usuario (TXT, MD, CSV, JSON), borrador editable, resumen preparado sin envío automático. Public Free mediante widget existente y confirmación de envío, OpenRouter propio en memoria con consentimiento, Gateway personal solo sesión existente, diagnóstico de solo lectura exacto. No enviar historial, archivo o claves a otro motor; no fallback tras error.
- Dictado por permiso y consentimiento del navegador, orden revisable antes de ejecutar; no automación autónoma ilimitada, no ejecutar comandos arbitrarios ni instrucciones de sitios externos.
- Chromium remoto original sigue aislado: GET /config HTTP200 sin ACAO desde msbross.me; OPTIONS POST /session HTTP403. No se crea sesión, no se gasta cuota, no se modifica CORS ni se sustituye por iframe. Para integrar la captura/navegación real dentro de IAProd, adaptar el backend original con origen exacto, Turnstile, token efímero por sesión y allowlist sin ampliar Free; no acceso OS. Pendientes búsqueda web específica IAProd, correo y conexiones propias oficiales, agentes remotos autorizados y control de dispositivos propios. No disponible por este release.
- 23/23 pruebas unitarias, compilación Vite, navegador canónico sintético móvil 390x844: recursos (clave ficticia y adjunto), OpenDive analiza repo fixture y prepara plan descargable, consulta pública prepara borrador, sin link al piloto externo, cero POST externas, sin overflow. No prueba de inferencia real ni micrófono.

Rama de integración conserva WebRTC staging f8a50c1 sin habilitar servicio remoto.
