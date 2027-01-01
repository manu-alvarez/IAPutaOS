# IAProd OS — centro de herramientas

La portada conserva el orbe original y un único chat. El botón Herramientas abre un solo panel con búsqueda web directa, OpenDive nativo, visión, GitHub público, adjuntos/recursos y estado real. Voz y dictado permanecen junto al chat. Las operaciones de consulta mantienen el control Free y la autorización por operación; no se añade una pantalla de login.

La búsqueda consulta el estado de Tavily Free del servicio público con ámbito `iaprod-os`. Solo se envía la consulta pública explícitamente autorizada con Turnstile; no adjuntos, historial ni claves. Las fuentes se incorporan al borrador editable, no se envían automáticamente al modelo. El mismo contrato se reutiliza en OpenDive.

Los botones de conexión de Correo, Office, Agenda, Terminal y Control remoto abren una configuración individual. Gmail/Drive/Calendar y Microsoft Graph requieren registro OAuth de la aplicación con retorno verificado, credencial de servidor privada y consentimiento del titular; no se presenta la documentación oficial como autenticación completada. Terminal y control remoto requieren agente y permisos específicos del dispositivo. El diagnóstico de solo lectura y visión local existentes no se presentan como terminal ni control remoto. No se crean cuentas ni se modifica el backend en este cambio.

Validación: `npm run build`, `node --test src/lib/*.test.mjs`. Prueba de diseño simulada con navegador: 390px visitante y sesión autorizada, 1280px sesión autorizada; se comprueba un único chat, navegación directa, accesos individuales y voz sin enviar POST ni consumir cuota.
