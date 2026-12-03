# Pruebas móviles del portfolio

El autor realizará las pruebas en su Motorola. Windows lo identifica como **moto g(60)s**; eso no confirma la versión de Android/Chrome ni resultados de rendimiento. La conexión ADB no llegó a establecerse durante la preparación y no se registraron métricas del dispositivo. No extrapolar al segmento de gama baja ni a Safari a partir del modelo o de un viewport de escritorio.

## Registrar antes de probar

Modelo, versión de Android/iOS, versión de Chrome/Safari, URL y commit/build, orientación, DPR, conexión, caché fría o caliente, ahorro de batería, nivel de batería y si el equipo está cargando/caliente. Mantener condiciones comparables antes y después de una optimización. No incluir números de serie, cookies, tickets ni datos personales en capturas o trazas compartidas.

## Recorrido funcional

| Experiencia | Qué comprobar |
| --- | --- |
| Todos | Carga completa y controles visibles, rotación, tacto, salir/volver, sonido tras un toque, silencio, volúmenes e idioma persistentes. |
| Neon Vault y Solar Temple | Apuesta y detenciones, premios y créditos sincronizados, botón detener, auto/parar auto, cambio de tamaño y diálogo gráfico de líneas. |
| Bono | Tres selecciones únicas, auto selección tras 10 s, recargar después de un pick y conservarlo; sin acreditar dos veces. No forzar premios en el servicio publicado. |
| Penales | Apuntar en extremos/centro del arco, kick/atajada/gol, balón/manos/red, créditos, uniformes y audio sincronizado. |
| Orbital | Reposo flotante, selección de nave, despegue, retiro manual/automático, colapso y recuperación del vuelo. |
| Royal Raceway | Selección y pista, señal 3–2–1, largada, seguimiento, photo finish, ganador, reset y sonidos. |
| Integración | Desde Configuración abrir modo integración; verificar juego, silencio, idioma/ACK, regreso directo y Home. Probar ambos modos en vertical/horizontal. |
| Recuperación | Alternar modo o recargar durante una ronda/bono; reconectar después de una interrupción de red. No reiniciar la demo ni borrar datos para simular recuperación. |

## Medir rendimiento

1. Abrir Chrome DevTools remoto con el teléfono conectado y autorizado; en iOS, Web Inspector de Safari desde un Mac. El screencast puede añadir carga: desactivarlo durante la captura.
2. Registrar carga fría y la disponibilidad real del botón de jugar en Network/Performance. Separar descarga, descodificación, compilación, renderer y espera de servidor.
3. Grabar 60 segundos de juego representativo y una captura de peor caso: giros repetidos, premio con efectos y bono cuando aparezcan. También medir una sesión prolongada. Registrar fallos y condiciones, no solo el mejor resultado.
4. Analizar frames y tareas largas. Registrar frame time p50/p95/p99 cuando la herramienta/datos permitan calcularlos, además de FPS. Separar CPU de GPU; si no se puede medir GPU, declararlo.
5. Registrar heap JS con la herramienta disponible y estimar texturas/buffers por separado. El heap no representa toda la memoria GPU ni la memoria del navegador.
6. Exportar trazas localmente dentro de `.runtime/` y comparar antes/después con el mismo escenario. Las trazas/resultados no se publican en Git por la preferencia del autor.

Objetivos iniciales en [performance.md](performance.md). Un recorrido manual fluido no demuestra por sí solo un presupuesto de percentiles, memoria o carga cumplido.

Referencias: [Chrome remoto Android](https://developer.chrome.com/docs/devtools/remote-debugging), [Performance de Chrome](https://developer.chrome.com/docs/devtools/performance), [Safari Web Inspector](https://webkit.org/web-inspector/).
