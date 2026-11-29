# Presupuestos iniciales y QA

Estos valores son **objetivos de diseño**, no mediciones ya obtenidas. Revisarlos después de perfilar en hardware objetivo.

| Indicador | Objetivo inicial | Método |
| --- | --- | --- |
| Descarga inicial comprimida | ≤ 1 MB de JS/CSS + assets del primer tema | Build y Network con caché fría |
| Primer giro disponible | ≤ 4 s en dispositivo/red de referencia acordados | Navigation Timing y marca de interacción |
| Fluidez normal | 60 FPS donde el hardware lo permita; sin caídas sostenidas bajo 30 FPS en gama baja | Frame times p50/p95/p99 y capturas de CPU/GPU |
| Frame time p95 | ≤ 33 ms en dispositivo Android de referencia | Registro durante 60 s de giros y bono |
| Texturas y buffers estimados | ≤ 96 MiB | Tamaños de texturas/render targets; distinguir estimación de medición |
| DPR | Máximo 1,75 | Configuración de Application |
| Partículas | Pool máximo 180, ráfaga por tema ≤ 180 | Inspección y profiling de peor escenario |
| Postprocesado | Una pasada local sobre overlays de reels | Inspector GPU, no filtro de pantalla completa |

Los destellos, anillos y confeti comparten un pool máximo de 180 partículas y texturas procedurales pequeñas. Las emisiones continuas durante premios están acotadas por duración del cue; los contadores DOM se actualizan desde el ticker central, limitados aproximadamente a 25 Hz.

Audio: un solo AudioContext, hasta 24 osciladores activos o programados (cada uno con ganancia y filtro local), una ganancia maestra y un compresor compartido. El tema puede reducir el límite hasta 8. Los slots usan síntesis sin archivos de sonido; fútbol agrega cinco muestras y hasta tres fuentes de reproducción, descritas en [audio de estadio](stadium-audio.md). Las notas se liberan al terminar; cambios de tema, silencio y visibilidad cancelan también notas futuras. Ritmos desde el ticker central, sin timers extra ni ráfagas de recuperación. Contador limitado por tema a un efecto cada 60–250 ms. Son límites de implementación, no mediciones de CPU/audio en móviles.

La música tiene una reserva de hasta 8 voces dentro de ese total; en los temas incluidos quedan 16 para efectos, incluso durante el crossfade. El mezclador agrega cuatro ganancias (música, efectos, pista base y pista bono). Se programan solo eventos dentro de los siguientes 120 ms usando currentTime, con partituras validadas de hasta 128 eventos por pista; no se agenda todo el tema a la vez. Los sliders modifican ganancias sin reconstruir el grafo. Con volumen de música 0 se cancelan las notas y se suspende su programación hasta reactivarla. Los motivos de win se emiten una vez por animación de combinación, no una vez por cada sprite.

El fondo tiene una cámara CSS del tamaño del viewport con 5% de margen (zoom 1,02×–1,18×) y tres planos independientes de arte. Se retiraron los dos pseudo-elementos animados anteriores. Solo se anima transform, sin filtros, blend modes, RAF extra ni texturas Pixi. No se fuerza `will-change` sobre toda la pantalla. Las capas se pausan al ocultar la página y quedan estáticas con movimiento reducido.

Límites de superficie lógica antes de zoom: anillos ≤720×720 px; estructuras ≤1280×430 px; silueta ≤1600×250 px. En móvil: anillos ≤520×520, estructuras de alto ≤300 y silueta ≤170, con ancho limitado por el viewport. Los tres SVG adicionales suman 1166 bytes sin comprimir por tema; el cielo separado conserva las estrellas del asset original. El navegador gestiona su caché; no se construyen imágenes por frame ni se animan background-size/position.

Estas superficies implican composición y memoria de rasterización dependientes del navegador/DPR; no se afirma coste cero, FPS medidos ni mejora sobre la versión anterior. Comparar fondo estático y parallax durante carga, giros y bono en hardware objetivo; registrar frame time p95/p99, CPU/GPU y memoria disponible.

No inferir la memoria total de GPU a partir del heap JS. Safari y Android exponen herramientas distintas; documentar la fuente y límites de cada lectura.

## Matriz de validación manual

- Escritorio: cargar, girar por botón/Espacio, cambiar apuesta, silenciar y abrir reglas/historial.
- Volver a Home y alternar las tarjetas Neon Vault / Solar Temple: mismos símbolos semánticos y saldo, diferentes gráficos; no hay selector dentro del slot. Comprobar la liberación de cada página al salir.
- Bono: forzar en desarrollo, seleccionar tres opciones, rechazar duplicadas, comprobar total y continuar.
- Recargar tras una selección: conservar la opción revelada y su acreditación; finalizar sin duplicar premios.
- Desconectar la red durante la apuesta: bloquear nuevas apuestas y recuperar al reconectar.
- Visibilidad: ocultar durante un giro y volver; mantener resultado y no multiplicar loops.
- Accesibilidad: teclado, lector de pantalla, foco del diálogo y movimiento reducido.
- Viewports: 360×800, 390×844, 768×1024 y escritorio; comprobar orientación y safe areas.
- Servir build con `npm start`: revisar consola, shader WebGL, CSP y ausencia de herramienta de bono forzado.
- Hardware real pendiente: Android gama baja e iPhone/Safari, indicando modelo, SO, navegador, build y condiciones térmicas/red.

## Límites actuales

No hay métricas certificadas en móviles, detector automático de calidad ni adaptación a presión térmica. El shader depende de WebGL; si no puede inicializarse, la interfaz muestra un error de carga. Aún no hay recuperación personalizada de context loss ni baseline automatizado de screenshots.
