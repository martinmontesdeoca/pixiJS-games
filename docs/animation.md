# Animaciones propias y publicación sin licencia de pago

La condición del proyecto es publicar una demo para una entrevista sin comprar licencias de animación. Se retiraron el runtime Spine, sus tres paquetes del lockfile, esqueletos y adaptadores de evaluación. No se conserva una integración opcional oculta ni se anuncia compatibilidad Spine. La oferta pide experiencia con ese runtime, pero esta versión no la demuestra.

La licencia oficial distingue evaluación y distribución; no se encontró una exención explícita que permita asumir la publicación abierta de una demo jugable de entrevista sin licencia. Referencia consultada: [Spine Runtimes License Agreement](https://esotericsoftware.com/spine-runtimes-license), vigente al revisar el 27/11/2026. No se contrató ni compró ningún servicio.

## Presentación actual

### Orquestación de premios

`winTiming.ts` define una sola cronología para símbolos, entrada, conteo, lectura, salida y separación. `WinDirector` la avanza con el ticker existente; conserva el excedente de tiempo al pasar de cue y limpia partículas/resaltados entre combinaciones. El sonido de premio comienza al revelar el anuncio total o del bono. El contador del total sigue compartiendo sus importes enteros con los créditos generales.

| Presentación | Símbolos/pausa inicial | Entrada | Conteo | Lectura | Salida | Separación | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cada línea | 1500 ms | 140 ms | 360 ms | 320 ms | 180 ms | 140 ms | 2640 ms |
| Total normal | 240 ms | 220 ms | 900 ms | 680 ms | 260 ms | 160 ms | 2460 ms |
| Big Win | 240 ms | 260 ms | 1600 ms | 1000 ms | 300 ms | 160 ms | 3560 ms |
| Mega Win | 240 ms | 300 ms | 2400 ms | 1200 ms | 340 ms | 160 ms | 4640 ms |
| Entrada al bono | 1500 ms | 300 ms | — | 2940 ms | 320 ms | 140 ms | 5200 ms |

El resumen posterior al bono usa 1500 ms iniciales para sus símbolos. En juego manual se ofrece **Saltar al conteo** durante las combinaciones y la introducción del total: omite los cues de líneas restantes y entra directamente al conteo, sin disparar otra celebración ni otra petición económica. Se oculta al empezar el conteo y no permite reiniciarlo ni retroceder créditos. Un bono pendiente se anuncia después del pago base; nunca se omiten sus selecciones. En AUTO el atajo sigue bloqueado. Movimiento reducido conserva los tiempos de inspección y usa un importe estático con 650 ms de lectura y 100 ms de separación.

`RevealCadence` reserva 1000 ms después de cada selección confirmada (750 ms de apertura y 250 ms de lectura), coherentes con AUTO. Durante ese intervalo no se habilita otra selección manual ni Continuar. La salida del diálogo espera también esa pausa y luego su transición de 360 ms antes del resumen. Recuperar selecciones existentes no repite la apertura ni la pausa; destruir la vista libera las esperas.

### Fondo y controles

`controlPolicy` centraliza permisos por fase, cambio de tema y modo automático. En juego manual Girar cambia a **Detener** durante solicitud/giro, con icono de parada; una vez solicitado se deshabilita y muestra Deteniendo/Pagando hasta finalizar la presentación. `stopRequested` pertenece únicamente a los estados de solicitud/giro. Si falta la respuesta del servidor, se conserva la petición y la parada se aplica al confirmarse. El comando `hurrySpin` usa la matriz confirmada, elimina anticipación e impulso de arranque y frena solo los reels todavía en movimiento; no repite los aterrizajes ya completados. Cada frenado conserva posición y velocidad de entrada, reduce la velocidad continuamente hasta cero y termina en una vuelta alineada. La parada rápida elige la siguiente alineación y adapta la duración mínima solicitada (100–200 ms) a la distancia y velocidad reales, sin acelerar para completar vueltas adicionales. Si ya queda menos tiempo que el solicitado, conserva la parada en curso. Se mantiene el rebote habitual; con movimiento reducido la tira permanece quieta hasta su parada breve. Detener permanece visible durante el giro, sin ocultarlo un segundo antes. El botón no autoriza otra apuesta ni adelanta créditos.

Los demás botones, enlace de inicio y herramientas permanecen bloqueados; durante premios manuales solo se permite Saltar al conteo mientras corresponda. Con AUTO activo, incluso entre giros y en el bono, solo se permite Detener Auto (desde el botón de Auto o el diálogo). Tras detener AUTO puede solicitarse la parada visual manual de la ronda en curso; nunca se cancela la apuesta aceptada. En bono manual se conservan las selecciones, recuperación y Continuar en las fases correspondientes; tras un error se permiten recuperación y nueva sesión. Las ventanas de información se cierran al bloquearse para no tapar la opción de detener.

El fondo mantiene la cámara de zoom general de 1,02× a 1,18× durante 18 segundos con vuelta alternada y margen del 5%. Dentro se separa el arte del tema en tres planos independientes: anillos lejanos (28 s, ±8/5 px y ±3°), estructuras intermedias (19 s, ±12/7 px en dirección opuesta) y silueta cercana (13 s, ±18/9 px). Cada plano tiene su propia escala y fase, creando profundidad sin animar la posición/tamaño del background ni reconstruir SVG por frame. Las dos capas decorativas anteriores se retiraron para evitar acumular efectos. Solo se anima transform, sin filtros, partículas, nuevos canvas ni loops JS. Todas las capas se pausan al ocultar la página y quedan estáticas con movimiento reducido. El manifiesto declara los tres assets; omitir backgroundLayers conserva el modo de fondo plano. Las dimensiones están acotadas y se reducen en móvil; el coste real de composición en hardware objetivo sigue pendiente de medición.

Girar es un dial circular centrado, con Apuesta a la izquierda y Auto a la derecha en la misma fila; saldo y último premio ocupan una franja superior. Al empezar `requesting`, el botón completo realiza una única inclinación de 0° a 15° y vuelve a 0° en 480 ms, sin rotación continua del aro ni la flecha. Mide 176 px en escritorio, 124 px en móvil y 108 px en pantallas estrechas. Auto es un botón circular independiente de 72/62 px con contador separado y estado Parar. Los controles de apuesta son discos y las acciones secundarias combinan iconos circulares con texto. Todos toman colores del tema, conservan semántica, teclado y foco visible, pausan el movimiento al ocultarse y eliminan la inclinación con movimiento reducido. No usan imágenes nuevas ni otra librería de animación.

- `BonusEmblem`: figura Pixi con símbolo del tema, alas y halo, expansión amortiguada y movimiento periódico. Espera los 1500 ms de símbolos ganadores; el anuncio ocupa una franja inferior sin tapar la figura. Tiene vista previa cosmética de siete segundos en desarrollo.
- `ReelImpulse`: transformación temporal del grupo de reels, compresión/expansión, marco y compuertas de energía. Termina en 720 ms, restaura la transformación neutra y conserva los símbolos y posiciones locales de cada reel.
- `ChestAnimator`: estados de entrada, reposo, foco y apertura, interpolados con funciones temporales propias. Pinta cuerpo y tapa de los SVG originales del tema en los botones accesibles. La apertura parte de índices confirmados por el servidor, nunca de un click pendiente. Las selecciones recuperadas aparecen abiertas sin repetir operaciones.

No se leen esqueletos Spine ni se implementa un intérprete de su formato. No hay nuevas dependencias de animación. Los tres colaboradores usan el ticker central, tiempos en milisegundos y curvas propias; respetan pausa, cancelación, movimiento reducido y propiedad de recursos compartidos. No modifican resultados, matemática, transporte ni saldo.

`CreditCounter` mantiene exclusivamente valores transitorios de presentación. Al llegar la respuesta del giro (fase `animating`) muestra de inmediato el saldo confirmado menos el premio base, reflejando la apuesta aceptada sin esperar a que los reels se detengan. Conserva ese importe incluso con movimiento reducido y snapshots repetidos. Una petición todavía sin confirmar no adelanta un descuento. Después de detenerse los reels, el conteo del cartel total comparte el mismo importe interpolado con el saldo general y «Último premio», hasta llegar exactamente al snapshot del servidor. No se acredita de nuevo cada línea ni se repiten incrementos en el resumen del bono. Las selecciones de bono confirmadas usan un tween de 650 ms en el ticker existente; callbacks duplicados o de otra ronda no reabren el conteo. Al recuperar o interrumpir se fija el importe confirmado; después de detenerse los reels, movimiento reducido también evita el conteo. El controlador y el backend no dependen de estos valores visuales.

Las animaciones se incluyen en todos los builds, sin `?spine=1` ni un modo de activación. Las URLs antiguas con ese parámetro se comportan como la página normal. El servidor de producción mantiene deshabilitados los escenarios que fuerzan resultados; la vista previa cosmética de desarrollo tampoco crea apuestas.

## Licencias

PixiJS se distribuye bajo MIT; las animaciones y SVG de esta demo son originales del proyecto. Se incluyen avisos de PixiJS y Zod en `public/third-party-notices.txt`, que Vite copia al build público. Esto no implica una licencia ni autorización sobre recursos externos que se incorporen en el futuro. Los requisitos y costes de hosting se configuran por separado; no se contrató un plan de alojamiento.

## Validación

Pruebas del intervalo de símbolos, duración/cancelación del emblema, transformaciones de reels, apertura confirmada, snapshots repetidos, recuperación y movimiento reducido. TypeScript se comprueba independientemente del bundler. El build conserva una comprobación que rechaza la inclusión accidental del runtime retirado.


## Conteo de créditos compartido

`CreditBalance` es el componente de presentación común de Neon Vault, Solar Temple, Penales, Orbital y Royal Raceway. Solo recibe saldos y premios ya confirmados por el servidor. Comparte retención del premio, progreso monotónico en unidades menores enteras, curva de interpolación, conciliación y cancelación de callbacks antiguos. No envía comandos económicos ni modifica snapshots.

Los slots y Penales alimentan el progreso del mismo conteo visual de su premio; los bonos conservan su tween de 650ms. Carreras retiene el premio hasta la celebración y Orbital cuenta al confirmar el retiro; sus tweens usan 850ms en el ticker de cada escena. Los débitos confirmados son inmediatos. Snapshots repetidos y cambios de idioma conservan el importe parcial; un saldo distinto cancela el objetivo anterior. Carga inicial y recuperación histórica muestran el saldo confirmado sin volver a presentar pagos; movimiento reducido termina el conteo al comenzar el pago. Los controles de nueva apuesta en Orbital/Carreras esperan a que termine.

El botón de sonido compartido usa `aria-pressed` como única fuente de estado visual: altavoz sin línea cuando está habilitado, altavoz con línea diagonal cuando está silenciado. No hay un booleano independiente para el dibujo.

## Navegación sin destellos de controles

`index.html` carga `src/app.css` como hoja de estilos del documento, antes del primer pintado. Este archivo conserva el orden de los estilos compartidos y de cada juego; no se inyectan desde JavaScript. Así los SVG de ajustes y controles no aparecen temporalmente con su relleno negro predeterminado al entrar o salir de un juego. El contenido comienza oculto y `main.ts` lo muestra después de seleccionar la ruta y sus secciones. La pantalla de carga conserva su espera de sesión y conexión confirmadas.

## Guía gráfica de líneas

En Info de ambos slots, el desplegable de líneas muestra una grilla de 5 × 3 por línea. `PaylineGuide` consume directamente `shared/paylines.ts`, conservando el orden e identificadores del servidor; el recorrido pasa por el centro de las cinco celdas resaltadas. Se explican los premios de 3, 4 o 5 símbolos desde la izquierda y se conserva la tabla de pagos. Los diagramas son SVG estáticos, sin ticker, filtros ni recursos de tema adicionales. Heredan los colores del tema y ofrecen descripciones de filas en español e inglés, navegación por teclado y dos columnas en pantallas pequeñas. La guía no evalúa premios ni cambia su presentación durante una ronda.
