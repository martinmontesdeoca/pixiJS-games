# Netlify: frontend, REST y WebSocket

La demo de portfolio usa el adaptador **Firestore en Firebase Spark** descrito en [firebase.md](firebase.md). La ruta PostgreSQL documentada abajo sigue disponible como alternativa, pero no se ha provisionado una base SQL. Seleccionar `GAME_STORAGE=firestore` para el proyecto `pixijs-games-portfolio`; `GAME_STORAGE=postgres` conserva el despliegue SQL existente.

## Contrato del cliente

- REST: sesión, giros y selecciones con `requestId` idempotente; recuperación e historial mediante snapshot autoritativo.
- WebSocket nativo: autenticación mediante ticket temporal entregado por REST, en el primer mensaje (nunca en URL o almacenamiento web). El ticket dura 30 segundos y solo permite suscripción a cambios de la propia sesión; no autoriza apuestas.
- Los eventos se validan en runtime y contienen una revisión, no decisiones de premio. Duplicados se ignoran; cambios, gaps y reconexiones se resuelven consultando REST. La sincronización se difiere durante animaciones y automático para no interrumpir una ronda.
- El servidor manda heartbeat cada 20 segundos. Tras 45 segundos sin mensajes, el cliente reconecta con backoff y jitter: máximo diez intentos y aproximadamente diez segundos entre intentos. Un error de autenticación HTTP o del protocolo detiene los intentos hasta recargar la sesión.

## Despliegue activo

[VAULT GAMES](https://pixijs-games-demo.netlify.app/) sirve los cinco juegos, REST mediante Functions y WebSocket mediante Netlify Server. Firestore confirma saldo, rondas e idempotencia en transacciones; sus documentos de revisión alimentan las suscripciones del gateway. La Function diaria `cleanup` elimina registros vencidos con un límite por ejecución. Ver configuración y mantenimiento en [firebase.md](firebase.md).

Los secretos de producción están disponibles para el build privado, Functions y runtime de Server con autorización del propietario. No se incluyen en variables `VITE_*` ni en los assets del cliente. Publicar con Node 24 y `netlify deploy --prod --context production`; subir solo `dist/` no despliega el backend.

## Arquitectura alternativa con PostgreSQL

1. Netlify sirve `dist/` y las rutas `/api/*` mediante `netlify/functions/game.mts`.
2. PostgreSQL guarda una fila por sesión. `SELECT ... FOR UPDATE`, resolución, idempotencia y saldo se confirman en una transacción por sesión, sin un lock global de todos los jugadores.
3. Un gateway Node mantiene los WebSockets. PostgreSQL `LISTEN/NOTIFY` informa los commits a todas las instancias del gateway; al perder su conexión DB, el proceso termina para que el host lo reinicie. Cada cliente reconecta y recupera por REST.

El gateway se puede alojar como servicio Node persistente, por ejemplo en una plataforma que soporte WSS. Las Functions clásicas no son ese proceso. El entrypoint `netlify/server/index.ts` reutiliza el gateway en **Netlify Server (Early Access)** cuando la cuenta dispone de esta capacidad. Las Functions atienden `/api/*` y el servidor mantiene `/realtime` en el mismo dominio. El gateway independiente sigue disponible con `npm run start:gateway`.

## Preparación alternativa con PostgreSQL

1. Crear PostgreSQL y obtener su conexión TLS. No pegar credenciales en el repositorio ni en el chat.
2. Configurar `DATABASE_URL` en una terminal segura y ejecutar `npm run db:migrate` con Node 24. La migración crea tablas; no se ejecuta automáticamente durante el build.
3. En el servicio del gateway, instalar con `npm ci` y arrancar con `npm run start:gateway`. Definir:
   - `APP_ORIGIN`: origen HTTPS exacto del sitio Netlify, sin ruta.
   - `DATABASE_URL`: conexión **directa o de pooling por sesión** para soportar LISTEN; no usar pooling por transacción en el gateway.
   - `REALTIME_SECRET`: secreto aleatorio de al menos 32 caracteres, compartido con las Functions.
   - `PORT`: lo proporciona el host; valor local por defecto 8080. El proxy del host debe ofrecer TLS/WSS.
4. Crear/vincular el sitio con la CLI (`netlify sites:create` o `netlify link`), sin requerir integración GitHub. `netlify.toml` define build, `dist/`, Functions y Node 24. Configurar:
   - `DATABASE_URL` (o `NETLIFY_DB_URL`): solo ámbito Functions, nunca `VITE_*`. Puede ser una conexión con pooling para las Functions.
   - `APP_ORIGIN`: ámbito Functions, origen exacto HTTPS del sitio.
   - `REALTIME_SECRET`: solo ámbito Functions; mismo secreto que el gateway.
   - `REALTIME_URL`: ámbitos **Build y Functions**, URL pública `wss://.../realtime`. Es configuración pública. El build añade solo ese origen WSS a la CSP.
5. Desplegar mediante `netlify deploy --prod` (CLI 27 ejecuta el build por defecto) con Functions y Server. Arrastrar únicamente `dist/` al panel no sube el backend. Para el entrypoint integrado, `REALTIME_URL` es `wss://<sitio>.netlify.app/realtime`.
6. Verificar giro, selecciones, recarga de bono, dos pestañas y reconexión de WebSocket. Confirmar que `/api/demo/*` devuelve 404.

El sitio `pixijs-games-demo` está publicado mediante CLI con Firestore. Esta alternativa SQL requiere provisionar su propia base y ejecutar la migración antes de cambiar `GAME_STORAGE`; no forma parte del despliegue activo.

Netlify Database consume créditos de cómputo y transferencia, incluso cuando el almacenamiento no tiene coste. Verificar presupuesto, recargas y suspensión por inactividad antes de provisionar. Netlify Server es gratuito durante Early Access, pero otras métricas del sitio siguen consumiendo créditos. No considerar estos servicios ilimitados ni garantizar que sus precios futuros serán iguales.

Las pruebas del adaptador PostgreSQL usan un driver controlado para comprobar orden transaccional, rollback y liberación de conexión. No reemplazan una prueba real contra PostgreSQL; antes de publicar, ejecutar la migración y comprobar dos comandos concurrentes con la misma clave contra la base del entorno de staging.

## Operación y límites de la alternativa SQL

- El límite de frecuencia de Functions está persistido en SQL por IP y minuto, y restringe creación de sesiones. El gateway limita conexiones y tamaño de frames; delante de un sitio público añadir protección de conexiones por IP en el proveedor.
- Eliminar periódicamente filas con `expires_at < now()` en `slot_sessions` y buckets anteriores al día en `slot_rate_limits`; programarlo en el proveedor PostgreSQL. No borrar sesiones activas.
- Las revisiones se publican dentro de la transacción; una operación revertida no genera notificación. Si se pierde una notificación, el evento siguiente o la reconexión recuperan el estado completo.
- El JSON local sigue disponible para desarrollo. No se utiliza en Functions ni como almacenamiento de despliegue.
- Sigue siendo una demo de créditos ficticios, sin identidad real, dinero real ni certificación RGS. Los historiales e idempotencia están acotados por los límites de la demo.

Referencias oficiales: [Netlify Functions](https://docs.netlify.com/build/functions/api/), [Netlify Server y realtime](https://docs.netlify.com/build/server/real-time/), [transacciones node-postgres](https://node-postgres.com/features/transactions).

## Orbital

Orbital reuses this deployment with durable per-session deadlines, negotiated WebSocket wake-ups and no per-frame database updates. See [orbital.md](orbital.md) for protocol, limits and recovery.

## Simultaneous portfolio tabs

The realtime gateway admits up to eight authenticated sockets per session, enough for the five games and bounded reload/review overlap, while retaining its 200-socket global cap, origin verification, authentication and payload/backpressure limits. A session at capacity receives WebSocket close code 1013 (temporary capacity), so the existing bounded reconnect policy retries and performs REST recovery when admitted. Invalid authentication/messages still close with 1008 and are not automatically retried. Capacity is not an authentication failure and must not strand a new game behind startup merely because three other game tabs are open.
