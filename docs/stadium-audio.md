# Audio de penales

El modo `penalties` de `Sound` habilita cinco muestras configuradas en `sound.stadium` del manifiesto propio `penalty-arena/theme.json`: `ambient`, `cheer`, `kick`, `save` y `net`. El esquema común conserva opcionales las dos últimas para compatibilidad; Penalty Arena exige ambas. Cada entrada declara ruta MP3 local, volumen relativo (0–1) y velocidad (0,8–1,2). La música rítmica, motivos y mezcla son propios de fútbol; Neon Vault y Solar Temple no incluyen configuración de estadio. Cambiar muestras compatibles requiere assets y manifiesto, sin editar el reproductor.

## Sincronización y mezcla

- El ambiente es un único `AudioBufferSourceNode` en loop, con entrada suave de 250 ms. Se inicia al desbloquear el audio mediante una interacción y después de preparar las muestras; no habilita sonido por restaurar una preferencia.
- `PenaltyScene` emite `kick` al cruzar el contacto del remate (633 ms en Estadio). El evento inicia el golpe inmediatamente, sin esperar una descarga ni usar un timer separado.
- El grito se dispara una vez al llegar la pelota al arco en un gol confirmado, en el mismo tick que el festejo visual. `PenaltyVisual.celebrationDurationMs` proporciona la duración: 2800 ms en el Estadio actual. El audio termina con una salida de 300 ms. Saltar antes del impacto no inicia un festejo de público sin animación; no se modifica ningún resultado económico.
- `save` empieza al contacto del balón con las manos; `net` comienza en el mismo tick que la deformación de la red de un gol confirmado, junto al grito. Los impactos omitidos al saltar antes del contacto no se reproducen. Las atajadas con muestra disponible sustituyen la señal sintetizada anterior.
- Todas las muestras se conectan al bus de **efectos** de `AudioSynth`, antes del volumen maestro y el limitador. Música y efectos conservan controles independientes y persistencia existente. Efectos en cero, mute, ocultar página, cambio de tema y destrucción detienen las fuentes. Al volver se recupera solo el ambiente, sin reproducir golpes o gritos perdidos.

`StadiumAudio` mantiene como máximo tres fuentes activas y cinco buffers para la configuración vigente. Ambiente y grito tienen canales de reproducción propios; patada, guantes y red comparten un único canal de impacto, reemplazándose sin acumular voces. No tiene loops JavaScript ni timers de reproducción. La red usa timeout de 8 s y cancelación al destruir, con límite de 128.000 bytes por muestra y validación de hasta 8 s / dos canales decodificados. Las descargas son locales y se comparten entre temas por ruta. Un fallo se informa en consola y conserva los sonidos sintetizados del tema para los eventos; no bloquea una apuesta ni reproduce el efecto tarde al finalizar la descarga.

## Recursos y reproducción

Grabaciones: [Free Crowd Cheering Sounds — Gregor Quendel](https://opengameart.org/content/free-crowd-cheering-sounds), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se utilizan fragmentos de `10 - Ambience` y `04 - Strong cheering - II - Short`, con mezcla y compresión modificadas. La atribución, origen, licencia y modificaciones están visibles en ES/EN y en `public/themes/football-audio/LICENSE.txt`. Patada, guantes y red son efectos originales generados mediante ruido, golpes graves, ataques cortos y vibración de cuerdas.

El ZIP fuente permanece en `.runtime/penalty-resources/crowd-audio/source.zip`, fuera del build. SHA-256: `4438762aceadab7bf8c89acaa5009611eefbfcdb2adda78e9c1ee0b2eaffc874`.

Con las fuentes extraídas y FFmpeg disponible, ejecutar `python art/prepare_stadium_audio.py`. Exportación mono a 32 kHz, MP3 a 64 kbps (48 kbps para guantes y red):

| Archivo | Bytes |
| --- | ---: |
| crowd-ambient.mp3 | 48.717 |
| crowd-goal.mp3 | 23.085 |
| ball-kick.mp3 | 2.637 |
| glove-save.mp3 | 1.989 |
| net-impact.mp3 | 3.069 |
| Total de muestras | 79.497 |

Presupuesto de muestras: 80.000 bytes para fútbol, adicional al presupuesto visual de 4 MB. La memoria PCM depende de la frecuencia de decodificación del navegador: aproximadamente 1,8 MiB a 48 kHz mono para estas cinco muestras, excluyendo nodos y buffers internos. Falta medir latencia y memoria en Android/iOS físicos.

`tests/stadium-audio.test.ts` comprueba assets, límites, rutas, preparación sin autoplay, no reproducir eventos atrasados, bus de efectos, mute/volumen cero, visibilidad, duración del grito, reemplazo de tema, máximo de fuentes y limpieza. No sustituye una revisión auditiva en dispositivos reales.
