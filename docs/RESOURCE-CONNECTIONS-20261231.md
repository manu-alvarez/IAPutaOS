# IAProd OS · conexiones de cada persona

Base real de producción `738061a`, archivo JS SHA256 `f02c75fdf4ca33b6c40195b51344a9b34a602272dccf883db9f0a4453c793eb2`; canónica https://msbross.me/app/iaprod-os/, respaldo https://manuelalvarez.dev/iaprod-os/. Los recursos se integran incrementalmente sobre la rama de voz 4f345fe; no está desplegada. La disponibilidad RTC depende del estado real y de la sesión, nunca se presume.

## Lo que funciona y lo que no

| Recurso | Estado y límites |
| --- | --- |
| IA textual pública | Worker Free con estado real, consentimiento, Turnstile al envío, hasta 6000 bytes, modelo informado por respuesta. No cuenta IAProd. |
| OpenRouter propio | Clave en memoria de la página, texto Free seleccionado por el proveedor, visión únicamente modelos de catálogo sin coste; valida clave al enviar, no se declara autenticada por formato. No persistencia ni Gateway privado. |
| Cámara/pantalla/imagen | Captura y previsualización local, envío puntual por OpenRouter propio consentido. No streaming de visión ni control remoto. |
| Adjuntos | TXT/MD/CSV/JSON UTF-8 local, máximo 6000 bytes incluido el borrador, lectura y revisión manual, sin subida de archivo. No PDF, DOCX ni audio transcrito. |
| Voz | Dictado/lectura según navegador; cliente WebRTC original de staging preservado, con estado real owner-only, sin afirmar disponibilidad pública o despliegue. |
| Repositorios | GitHub público lectura, metadata y ZIP fijado a commit, plan; no permisos de escritura ni ejecución. |
| OpenDive | Enlace real al piloto navegador aislado, HTTP 200; no controla el Mac ni otra cuenta. |
| Gateway/diagnósticos | Sesión titular previa, capacidades exactas de lectura, estado anónimo 401. No compartidos con visitantes. |
| Búsqueda/agentes | No API desde runtime actualmente; no se afirma integración. |
| Email/Drive/Calendar/WhatsApp | Sin OAuth ni sesión propia integrados; etiquetas históricas no son capacidades. |
| Terminal/servidor/control | No canal de control remoto para usuarios. Diagnósticos tipados NO son shell. |

## Siguiente implementación

1. Crear sesión de recurso efímera (ID aleatorio HttpOnly Secure/SameSite, credenciales en memoria, consentimiento) sin cuenta de acceso IAProd. Cada propietario autoriza cada recurso de forma independiente, revocación y separación de datos. No convertir la sesión del titular actual en una sesión pública.
2. Para proveedores de modelos, añadir adaptadores oficiales verificados Free, CORS/directo si soportado, o proxy de alcance exacto con credenciales en memoria y no logs. Mantener clasificación coste cero (#free explícito, sin fallback pagado). No reenviar credencial al Gateway privado. No añadir proveedores no certificados. OpenRouter es el primer adaptador real existente.
3. Búsqueda: capability pública separada de IAProd, broker compartido Tavily Free, verificación/alocación propia y misma cuota real de cuenta, sin reutilizar otra app. Fuentes/enlaces reales antes de síntesis. No activar hasta verificación vigente y permiso exactos.
4. Correo/Drive/Calendar: apps OAuth registradas bajo titular legítimo, `state`/PKCE, redirección exacta, read-only mínimo, consent/revoke por cada persona; no pedir contraseña ni copiar cookies. WhatsApp: integración oficial disponible solo si cuenta/términos/plan compatibles, no afirmar conectada. Sin callbacks hasta registrar credenciales y verificar.
5. Agente remoto o terminal: agente instalado/ejecutado por su propio usuario, pairing y autorización explícita, herramientas tipadas/aisladas. Entorno no compartido, nunca terminal anónima del Mac/VPS titular. OpenDive piloto permanece separado.
6. WebRTC debe integrar la rama de voz del equipo, certificar flujo bidireccional y sesiones aisladas antes de declarar disponible a cada usuario. PDF/DOCX puede reutilizar patrones locales verificados de JartosDTo con dependencia/resumen/licencia y revisión de texto, no sincronizar adjuntos sin autorización.

Pruebas: 19/19 Node test, build Vite, navegador Chrome 390×844 con URL canónica interceptada, clave ficticia configurada/eliminada, adjunto de texto ficticio a borrador editable, cero POST externas, sin overflow. Sin llamadas reales IA, no secretos, no cambios de servicios.
