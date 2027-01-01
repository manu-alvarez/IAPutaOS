# IAProd OS · voz y consulta unificadas

- Una sola interfaz pública de entrada. El Gateway Free se selecciona automáticamente cuando está autorizado en esta sesión; en caso contrario se verifica el servicio público Free y, si no está disponible, se puede conectar un recurso propio Free. No se repiten consultas cuyo envío sea incierto.
- Se incorpora conversación WebRTC con permiso explícito de micrófono, sonido de retorno, interrupción, silencio y cierre. El servicio de audio propio se activa solo en la sesión autorizada; el dictado/lectura existentes siguen disponibles. No se almacena la grabación. No se ejecutan comandos ni se da acceso a otros dispositivos por hablar.
- OpenDive conserva el flujo de recursos, adjuntos locales, lectura de repositorios y búsqueda web. Las herramientas de cuentas requieren autorización por recurso.
- El backend de voz y sus credenciales se despliegan separadamente, no se publican en este repositorio. Host control no habilitado. Prueba sintética de transporte bidireccional verificada sin inferencia externa; comprobación final con el micrófono real del dispositivo a cargo del titular.
- Frontend: 33 pruebas de módulos, build de producción y verificación mobile sintética (sesión autorizada/visitante; cero POST real).
