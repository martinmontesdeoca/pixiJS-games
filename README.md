# VAULT GAMES

La pantalla de inicio muestra cinco tarjetas: **Neon Vault**, **Solar Temple**, **Penales**, **Orbital** y **Royal Raceway**. Los dos primeros usan el mismo motor de slot con diferentes temas; fútbol, Orbital y carreras tienen su propio arranque, escena y controles. La Home consulta la sesión por REST para mostrar el saldo compartido, sin inicializar un juego ni abrir WebSocket. [Navegación, catálogo y carga](docs/home.md).

**Royal Raceway** agrega carreras virtuales de seis caballos: selección previa a la salida, cuotas fijas con RTP exacto del 96% por opción, resultado autoritativo, recuperación e historial. Usa animaciones CC0 de Quaternius renderizadas con Blender/RTX 5080 a un atlas WebP. [Jugar en la demo](https://pixijs-games-demo.netlify.app/?game=racing). [Modelo, contrato y licencias](docs/racing.md).

**Penales instantáneos — Penalty Arena** es el segundo motor de juego en PixiJS, con identidad deportiva propia, puntería libre mediante clic/toque dentro del arco, saldo compartido, animaciones de remate/arquero y RTP teórico 96%. Su manifiesto visual y musical es independiente de Neon Vault y Solar Temple. Acceso directo: `http://127.0.0.1:5173/?game=penalties`. [Reglas, arquitectura y recuperación](docs/penalties.md).

Demo publicada: [VAULT GAMES](https://pixijs-games-demo.netlify.app/). El frontend y backend usan [Netlify y WebSocket](docs/netlify.md), con [persistencia Firestore en Firebase Spark](docs/firebase.md); PostgreSQL queda como adaptador alternativo. El cliente combina comandos REST y eventos WebSocket autenticados, conservando la autoridad del servidor. La demo usa un proyecto Firebase dedicado.

El build público aplica minificación y ofuscación conservadora al JavaScript del cliente, sin source maps públicos ni cambios en la CSP. El código fuente permanece legible para revisión. [Perfil, límites y validación de publicación](docs/client-publication.md).

La apertura solapa sesión, recursos y código, y negocia el ticket de conexión en la respuesta inicial para evitar una consulta adicional. Conserva una sincronización final antes de habilitar el juego. [Medición, compatibilidad y límites](docs/startup-performance.md).

Home y los cinco juegos comparten una pantalla de carga animada. Home muestra **Loading Home / Cargando inicio** hasta confirmar catálogo, idioma y saldo REST. Los juegos muestran **Loading game / Cargando juego** hasta cargar recursos, recuperar la sesión autoritativa, autenticar WebSocket y sincronizar el estado final. La primera visita usa inglés; una preferencia guardada se aplica antes de mostrar el loader. Ante fallo o una espera de 30 segundos se puede reintentar o volver al inicio. La animación respeta movimiento reducido y no muestra porcentajes simulados. Las reconexiones posteriores usan los estados del juego sin repetir la pantalla inicial.

Demo de slot en **TypeScript y PixiJS 8**, con servidor autoritativo de demostración, bono de selección y temas gráficos intercambiables. Solo créditos ficticios: no acepta depósitos ni entrega premios canjeables. El modelo `nv96-v3` tiene **50 líneas y RTP teórico exacto del 96%**, incluyendo el bono, con cálculo racional y simulación reproducible. Frecuencia teórica: 42% de giros con pago, de los que 32 puntos porcentuales son ganancias netas y 10 devoluciones de apuesta. No tiene certificación independiente.

Para revisar el proyecto: [guía técnica de lectura](docs/reviewer-guide.md), con recorrido de código, decisiones, comandos de validación y límites de esta demo. Las convenciones de comentarios están en [documentación TS/JS](docs/code-documentation.md). Esta publicación excluye tests, informes de resultados y diagnósticos locales; el build no depende de ellos.

Los [casos de implementación de funcionalidades](docs/features/README.md) explican el bono de selección, la recuperación de rondas y la carga con idioma inmediato: problema, criterios de aceptación, decisiones, contratos, código y validación. El [flujo de desarrollo](docs/feature-development.md) y la plantilla de PR mantienen esa evidencia para cambios posteriores. Son estudios retrospectivos; no se presentan como especificaciones escritas antes de implementar.

## Ejecutar

Requiere **Node 24 LTS**. Las versiones y sus dependencias quedan fijadas en `package-lock.json`. Node 18 no está soportado por las herramientas actuales.

```sh
npm ci
npm run dev
```

Abrir **http://127.0.0.1:5173** y elegir una tarjeta. Enlaces directos: `/?game=slot&theme=neon-vault`, `/?game=slot&theme=solar-temple`, `/?game=penalties`, `/?game=orbital` y `/?game=racing`. El cliente usa Vite y el servidor escucha en `127.0.0.1:3001`. Usar ese host exacto: las mutaciones validan el origen. `npm run dev` inicia ambos procesos; Ctrl+C los detiene.

En este workspace se preparó Node 24 localmente bajo `.runtime/node/`, sin modificar Node global. En PowerShell, `./scripts/dev.ps1` lo utiliza automáticamente. Esa carpeta no se versiona; en otra máquina se requiere instalar Node 24. En desarrollo también se admite el origen exacto `http://localhost:5173`, con sesión independiente de `127.0.0.1`.

```sh
npm run check
npm run math:verify
npm run build
npm start
```

`npm start` sirve `dist/` y la API en **http://127.0.0.1:3001** con cabeceras de seguridad y sin el endpoint que fuerza un bono. Ejecutar el build antes. Un despliegue HTTPS debe definir `APP_ORIGIN` al origen público exacto; la cookie será `Secure`. No exponer este servidor demo directamente como servicio de apuestas.

## Jugar

- Cinco rodillos, tres filas y 50 líneas siempre activas. Las reglas permiten consultar sus 50 recorridos; cada línea puede ganar en el juego normal.
- Tres o más símbolos iguales consecutivos desde el primer rodillo pagan según la tabla visible en información. Cada línea multiplica la apuesta total; se suman los premios de líneas distintas.
- Tres o más BONUS en cualquier posición abren una selección de tres entre nueve reliquias. Cada selección paga de 1× a 20× la apuesta. El servidor guarda y acredita cada selección confirmada.
- Giro por botón o Espacio; apuesta ajustable; sonido opcional activado por interacción.
- Audio propio por tema: ambiente, giro, paradas, misterio, líneas ganadoras, Big/Mega Win, bono/cofres y conteo. Activar con ♫. Neon Vault usa arpegios electrónicos; Solar Temple, percusión tonal y campanas. Toda la partitura y mezcla se configura en el `theme.json` correspondiente, sin cambiar el motor.
- Música de fondo con composiciones base/bono diferentes en cada tema y transición gradual al entrar/salir. Cada símbolo tiene un motivo de win propio. El panel de mezcla junto a ♫ ajusta por separado música y efectos, conserva niveles al cambiar tema y permite silenciar cada canal con volumen 0.
- El menú junto a ♫ incluye **Idioma: Español / English**. Sonido activado/silenciado, ambos volúmenes e idioma se guardan al cambiarlos y se restauran al recargar. Si el sonido estaba activado, se reanuda al primer toque o pulsación. Más idiomas: agregar un diccionario JSON y una entrada al catálogo, sin modificar TypeScript; ver [idiomas y preferencias](docs/localization.md).
- La apuesta se descuenta visualmente apenas el servidor confirma el giro, mientras los reels siguen girando. El premio permanece reservado para su animación de win; una solicitud sin confirmar no inventa un descuento ni un reembolso.
- **Probar bono · demo** es una herramienta de desarrollo: realiza una apuesta normal por el importe seleccionado y fuerza el disparador. No está disponible al ejecutar `npm start`.
- **Recuperar ronda** aparece ante un error que requiere sincronizar el estado con el servidor. Se oculta en reposo, durante el juego normal y en un bono disponible para continuar. Al abrir o recargar la página, la recuperación es automática, incluidos los cofres ya seleccionados; no vuelve a acreditar premios confirmados.
- Historial de las últimas veinte rondas. Neon Vault y Solar Temple se eligen desde sus tarjetas en Home; dentro del slot solo está el enlace de regreso a Todos los juegos.
- Cada combinación ganadora se presenta por separado, sin dibujar líneas. Sus símbolos se animan y el resto se atenúa; un contador muestra el premio de esa combinación, seguido por el total.
- Big Win desde 15× y Mega Win desde 50× la apuesta total. Las categorías son presentación y nunca cambian el premio del servidor.
- El saldo general y «Último premio» cuentan junto al importe del cartel final, con brillo durante el incremento. Las selecciones de bono confirmadas cuentan en 650 ms; el resumen del bono no las suma otra vez. Recuperación, interrupción y movimiento reducido muestran el valor confirmado directamente.
- **AUTO** realiza hasta 25 giros con la apuesta fijada. En el bono espera 10 segundos, selecciona la primera opción disponible y continúa en orden con 1 segundo entre picks, conservando selecciones ya confirmadas. Mientras está activo solo se habilita Detener Auto, también entre giros y dentro del bono. Tras detenerlo, la ronda aceptada termina y el bono pendiente puede seguirse manualmente. Se detiene al ocultar la página o ante un error.
- **Detener**: en juego manual Girar cambia a Detener mientras se mueven los reels. Acorta su presentación con el resultado confirmado; si la respuesta está pendiente, espera su confirmación. Después queda bloqueado hasta finalizar el premio. **Saltar al conteo** permite omitir las animaciones previas al total y conserva el conteo de créditos, sin duplicar apuestas ni pagos.
- Los escenarios Big Win y Mega Win están agrupados en herramientas de desarrollo y se excluyen de la matemática normal. Todos los endpoints de escenarios están ausentes en modo de build.

## Arquitectura

```text
src/main.ts                     Selección de página y carga diferida
src/bootstrap/home.ts           Catálogo, idioma y tarjetas sin iniciar juegos
src/bootstrap/slot.ts           Composición y ciclo de vida del slot
src/bootstrap/penalties.ts      Composición y ciclo de vida del fútbol
src/application/                Estados y coordinación; sin DOM, Pixi ni fetch
src/infrastructure/             Adaptador HTTP, validación y retry idempotente
src/presentation/pixi/          Reels, partículas acotadas y shader GLSL local
src/presentation/ui/            Controles HTML accesibles y bono de selección
src/presentation/audio/         Síntesis de audio y liberación de recursos
src/presentation/wins/          Secuencia, contadores y carteles de premios
src/themes/                     Esquemas y carga segura de manifiestos/assets
shared/                         Protocolo versionado y validadores runtime
server/game/                    Resolución autoritativa y selección de premios
server/storage.ts               Transacciones serializadas y persistencia demo
public/themes/                  Dos temas de slot y un tema independiente de fútbol
```

La aplicación recibe un `GamePort` y una `SlotPresentation`; no calcula premios. El renderer solo interpola el resultado confirmado. El servidor contiene la aleatoriedad y los premios no revelados del bono. Los identificadores de símbolos y el protocolo son estables entre temas.

Flujo principal: `loading → recovering → ready → requesting → animating → celebrating → ready | bonus`. Una selección recorre `bonus → picking → bonus | bonusComplete`. Continuar después del bono pasa por `celebrating → ready`. Un error incierto bloquea nuevas apuestas hasta pasar por `error → recovering`. La animación se puede detener sin cambiar la resolución económica. La automatización es un colaborador separado con scheduler inyectado; no decide resultados.

## Sustituir gráficos sin cambiar el motor

Ver [contrato de temas](docs/themes.md). Los temas se descubren en `public/themes/index.json`; cada entrada apunta a un `theme.json` validado. No hay condiciones por nombre de tema en el motor.

Los SVG del proyecto son originales y editables. `node scripts/generate-assets.mjs` regenera las dos colecciones iniciales; **no ejecutarlo después de editar esos SVG a mano**, porque sobrescribe esos assets. No es un paso del build ni un requisito para añadir un tema.

## Persistencia, fallos y seguridad

- Cookie de sesión `HttpOnly`, `SameSite=Strict`, duración de 24 horas y `Secure` bajo HTTPS. No hay tokens en almacenamiento web ni URLs.
- `POST` exige origen exacto, cabecera propia y JSON; schemas estrictos rechazan campos inesperados. No hay CORS abierto.
- Un comando mantiene su `requestId` al reintentar. El servidor vincula esa clave al payload y a la sesión; débitos, resultado, selecciones e historial se guardan en una misma transacción.
- El cliente hace como máximo un retry automático para fallos transitorios, con espera aleatoria acotada, y reconcilia después con el estado actual. No reintenta errores de validación ni autenticación; tras incertidumbre exige recuperar.
- En modo local, el adaptador JSON guarda el estado privado en `.runtime/demo-state.json`, excluido de Git. Escribe un archivo temporal y lo reemplaza antes de publicar el nuevo snapshot en memoria. No borrar este archivo si se necesita recuperar una sesión.
- Ese adaptador JSON es para **un solo proceso**, sin garantía de durabilidad ante pérdida de energía ni coordinación entre instancias. La demo desplegada usa Firestore transaccional; PostgreSQL es otra implementación disponible. Cada adaptador conserva sus límites y garantías, sin convertir la demo en un RGS certificado.
- El modo de build aplica CSP por cabecera, sin `unsafe-eval` ni `unsafe-inline`. Se carga el adaptador oficial `pixi.js/unsafe-eval`: pese al nombre, reemplaza la generación dinámica de funciones de Pixi por implementaciones sin eval. El desarrollo de Vite usa su propia política para HMR. Las páginas directas prohíben embebido; solo `/embedded/` permite un contenedor del mismo origen. El puente `postMessage` valida origen, ventana emisora y contrato, sin aceptar operaciones económicas.
- Un límite de frecuencia en memoria y un payload máximo acotan el servidor demo; no sustituyen protección de infraestructura.
- Antes de operar con dinero real deben acordarse identidad, autorización e integración RGS, observabilidad, retención, capacidad y revisión de seguridad. Tener Firestore transaccional desplegado no acredita esos requisitos por sí solo.

## Integración y presentación técnica

Configuración permite alternar entre el juego directo y un [contenedor iframe con postMessage](docs/host-integration.md). El contenedor usa el mismo origen y conserva sesión y recuperación; no demuestra aislamiento de código hostil ni autenticación cross-site. Ver [guía de entrevista](docs/interview-guide.md) y [lista de pruebas móviles](docs/mobile-checklist.md).

## Rendimiento y verificación

Ver la [revisión de requisitos de la vacante](docs/job-requirements.md) para capacidades demostradas, evidencia de código y pendientes reales.

Ver [presupuestos y matriz de QA](docs/performance.md). Un ticker gobierna animaciones; los símbolos y partículas se reutilizan; el delta se acota; la resolución está limitada; el render se pausa con la página oculta. Los premios no dependen del frame rate.

`GameViewportLayout` comparte el presupuesto de altura entre las cinco experiencias: mide encabezados, controles y pie al redimensionar, conserva las proporciones de la escena y libera su observer al salir. En escritorio, Royal Raceway coloca la selección junto a la pista; los slots usan controles compactos en ventanas bajas. No se oculta el desbordamiento de la página para esconder controles o errores, y los diálogos largos conservan su scroll accesible. El formato de celular depende del viewport, no del ancho reducido de una escena en PC.

Las pruebas cubren idempotencia concurrente, conflicto de payload, aislamiento de sesiones, tres picks únicos, persistencia/reinicio, validación de temas y transiciones de aplicación. La comprobación de arquitectura revisa clases de hasta 300 líneas y límites de dependencias definidos.

Ver [matemática y RTP](docs/math.md) para probabilidades, contribución del bono y límites de la simulación. Los registros anteriores conservan `demo-v0`/`nv96-v1` (cinco líneas) o `nv96-v2` (50 líneas y pesos anteriores), junto con sus premios confirmados. Los bonos pendientes se completan sin recalcular rondas antiguas.

Las animaciones de entrada del bono, impulso de rodillos y apertura de cofres están implementadas con **PixiJS y TypeScript propios**, sin runtime de pago. Se incluyen en desarrollo y en el build público sin parámetros de activación. Spine se retiró por la condición de publicar esta demo sin comprar licencias; esta versión no demuestra integración Spine. Ver [animaciones y licencias](docs/animation.md).

Pendiente para futuras iteraciones: integración cross-site acordada con un operador externo, CI de regresión visual y registro de la prueba en el Motorola a cargo del autor. El contenedor actual demuestra la integración en el mismo origen. La demo publicada ya usa REST y WebSocket autenticado con Firestore en Netlify; el adaptador PostgreSQL queda como alternativa que requiere su propia configuración. No se anuncia soporte WebGPU.

## Dirección de arte

**Neon Vault** mezcla reliquias orbitales, superficies luminosas y color intenso. **Solar Temple** reutiliza el juego con símbolos de templo, fuego y oro. La decisión toma como referencia el énfasis sensorial y lúdico del [informe de tendencias 2026 de Adobe](https://www.adobe.com/express/learn/blog/design-trends-2026); no presupone métricas de popularidad ni rendimiento comercial de esa temática.

## Desarrollo asistido por IA

La IA se utiliza para proponer arquitectura, escribir código y preparar pruebas; cada cambio requiere revisión y ejecución de validaciones. Ver `AGENTS.md`. Las decisiones y limitaciones de esta versión están documentadas aquí; no se presenta una demo como experiencia comercial publicada.

## Orbital

Individual crash game with server-authoritative deadlines, manual/automatic withdrawal and interrupted-flight recovery. Reuses the existing free-tier deployment and shared client infrastructure. See [architecture, protocol and hosting constraints](docs/orbital.md).
