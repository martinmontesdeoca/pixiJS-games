# Recursos gratuitos para la nueva dirección visual de penales

Revisión: 28 de noviembre de 2026. La referencia es `D:\Laburo\game`: cámara cercana al pateador, materiales realistas, portero animado por dirección y fútbol prerenderizado. No se copiaron recursos de esa carpeta al juego.

El primer experimento de modelos procedurales fue rechazado por su calidad visual. Los renders experimentales están en `.runtime/penalty-bake/`; no están integrados ni forman parte del juego publicado. La prioridad es reemplazar esa base visual, no aumentar muestras de render sobre modelos inadecuados.

## Selección verificada

| Recurso | Uso | Licencia y condiciones | Estado real |
| --- | --- | --- | --- |
| [Low Poly Soccer Player — PropShop](https://sketchfab.com/3d-models/low-poly-soccer-player-45270d99f19d45fab208a70d1929469f) | Futbolista prerenderizado con uniformes configurables | CC BY 4.0; atribución visible, enlace de licencia e indicación de modificaciones en el juego | Original FBX descargado por el usuario: `Cri.fbx`, 13.333 vértices, 23.330 triángulos, una malla y textura color de 1254². **Sin rig ni animaciones originales**. Se transfirieron pesos del esqueleto de referencia Mixamo y se cocinaron las secuencias; no se presenta el material original como un paquete PBR completo |
| [Human Base Meshes v1.4.1 — Blender Studio](https://www.blender.org/download/demo-files/) | Base anatómica alternativa para jugadores personalizados | CC0, confirmado en el [registro oficial de Blender](https://projects.blender.org/blender/blender/commit/4c4293010c2e21122b54681cd22556b727efbb11) | Bundle oficial descargado e inspeccionado. `GEO-body_male_realistic`: 10.582 vértices base y Multires; **sin grupos de pesos ni rig**. Requiere ropa, materiales y rigging |
| [Mixamo — Adobe](https://helpx.adobe.com/id_en/creative-cloud/faq/mixamo-faq.html) | Rig automático y biblioteca de movimiento humano | Gratuito con Adobe ID; Adobe permite uso en juegos personales y comerciales. No es CC0; conservar fuentes fuera del build y del repositorio público | Soccer Game Pack descargado desde la sesión autenticada de Chrome: 54 animaciones y X Bot de referencia. Blender importó y comprobó 13 clips de penal/arquero; aún sin aplicar al modelo de PropShop |
| [Stadium 01 — Sergej Majboroda / Poly Haven](https://polyhaven.com/a/stadium_01) | Iluminación y fondo fotográfico HDRI de estadio | [CC0](https://polyhaven.com/license); permite modificar y usar en trabajos comerciales | HDRI 2K descargado; para Blender, no para cargar HDRI directamente en Pixi |
| [Orlando Stadium — Dimitrios Savva y Greg Zaal / Poly Haven](https://polyhaven.com/a/orlando_stadium) | Fondo fotográfico e iluminación del estilo Estadio | [CC0](https://polyhaven.com/license) | HDRI 4K descargado desde la API oficial; reducido a 2K para la iluminación del bake. La web recibe solamente el fondo WebP renderizado |
| [Grass 004 — ambientCG](https://ambientcg.com/view?id=Grass004) | Césped corto con mapas de color, normal y relieve; escala publicada 1,4 × 1,4 m | [CC0](https://docs.ambientcg.com/license/); redistribución y uso comercial permitidos | Paquete PBR JPG 2K descargado y extraído |
| [Fabric 018 — ambientCG](https://ambientcg.com/view?id=Fabric018) | Trama textil para materiales de uniformes | [CC0](https://docs.ambientcg.com/license/) | Paquete PBR JPG 2K descargado y extraído. Es tejido de trama visible: ajustar escala y comprobar si sirve para camiseta o medias, sin asumir que simula poliéster deportivo |

La etiqueta «low poly» indica cantidad de geometría, no garantiza un estilo caricaturesco ni un acabado realista. La vista previa del candidato de PropShop muestra mejor detalle de uniforme y proporciones que el experimento rechazado; hay que revisar el archivo 3D antes de considerarlo listo para producción.

## Archivos descargados (solo trabajo local)

Los recursos fuente están fuera de `public/`, bajo `.runtime/`, excluidos de Git y del build web:

- `.runtime/human-base-meshes-v1.4.1/`: bundle oficial de Blender, no integrado.
- `.runtime/penalty-resources/stadium_01_2k.hdr`
- `.runtime/penalty-resources/Grass004_2K-JPG/`
- `.runtime/penalty-resources/Fabric018_2K-JPG/`
- `.runtime/soccer-player-preview.jpg`: vista previa del candidato, sin usar como asset del juego.
- `.runtime/penalty-resources/mixamo/Soccer Game Pack.zip` y `soccer/`: fuentes de animación, no distribuibles como biblioteca pública.
- `.runtime/penalty-resources/mixamo/inspection.json`: informe reproducible de huesos, tiempos y posiciones en Blender.
- `.runtime/penalty-resources/propshop/`: ZIP original, FBX, textura e informe de inspección. Los fuentes no se copian a `public/`.
- `.runtime/penalty-resources/orlando_stadium_4k.hdr`
- `.runtime/propshop-bake/`: imágenes intermedias y metadatos por clip. La composición `integration-preview.png` es una revisión offline, no una captura de navegador.

SHA-256 de descargas:

```text
stadium_01_2k.hdr      8eb77f77748062c843e9a5245940dc6f72685bf4906b3b229593a8fc53cd1cb1
Grass004_2K-JPG.zip    d7d3f08e8bb1e59aed0c3dbb85ea0b46d5308481f89b6a3fd62c0ec9e862245b
Fabric018_2K-JPG.zip   d242845ad532151644e7dfb5593d8ac4b92b93f3d3b67ed4f2c853a5dcbcf19
Soccer Game Pack.zip  781f0092ec2481b1f65350734ff164b27f04c34b552e74e009d9141389625546
low-poly-soccer-player.zip 66d8f2e82067264e85eb770853992090ce6088680473a25c2d1cb4944f6f9ff2
```

## Criterio de integración

1. Revisar un fotograma vestido y terminado, con piel, tela, botines, césped e iluminación coherentes. No llamar «realista» a una prueba que no alcance la referencia.
2. Confirmar anatomía, rig, manos y pies, deformaciones y separación o máscaras de camiseta/pantalón/medias. La ropa del pateador y arquero debe poder configurarse independientemente.
3. Preparar y revisar las secuencias de contacto, vuelo y atajada. El servidor sigue siendo la autoridad del resultado; colisiones o animaciones no deciden premios.
4. Cocinar con Cycles/OptiX en la RTX 5080 y exportar sprites/atlas limitados para PixiJS. Los fuentes 3D y texturas 2K/4K no se cargan en el navegador.
5. Registrar fuente, licencia y modificaciones de cada recurso efectivamente integrado. Para CC BY publicar créditos visibles y conservar el aviso; no atribuir como propio el modelo de terceros.

## Avance de integración

Audio de público integrado desde [Free Crowd Cheering Sounds — Gregor Quendel](https://opengameart.org/content/free-crowd-cheering-sounds), CC BY 4.0. Se distribuyen fragmentos modificados, con atribución visible y licencia junto a los MP3; el golpe de pelota es original. Recursos, presupuesto y sincronización: [audio de penales](stadium-audio.md).

- Controles de uniformes integrados: camiseta, pantalón y medias independientes para pateador y arquero; presets de datos en `public/themes/football-kits.json`, colores personalizados, persistencia validada en `penalties.appearance`, ES/EN y bloqueo durante disparos. Probados en la escena vectorial actual; aún no constituyen la integración del modelo de PropShop.
- Escenario CC0 preparado en `art/source/penalty-stadium-cc0.blend`, con HDRI Stadium01 y césped PBR Grass004 empaquetados. Fuente reproducible: `art/blender/render_resource_stadium.py`. Preview y metadatos en `.runtime/penalty-stage/`; Cycles, OptiX, NVIDIA GeForce RTX 5080, 64 muestras y 1360×640. Último render: 1,493 s. Es una medición del escenario vacío; no representa rendimiento móvil ni tiempos del personaje.
- Se descargó Soccer Game Pack desde la interfaz de Mixamo en Chrome después del inicio de sesión realizado por el usuario. FBX Binary, 30 fps, pose T y sin reducción de claves. Archivo ZIP de 7.313.615 bytes; 54 clips de esqueleto sin malla más X Bot de referencia.
- `art/blender/inspect_mixamo.py` importó 13 clips en Blender 5.2.2 LTS, comprobó un armature y una acción activa por clip, y verificó los seis huesos de referencia. Todos tienen 65 huesos y 30 fps. Patada: fotogramas 1–46 (1,5 s); esperas: 1–140 y 1–101; atajadas laterales: 1–96 y 1–97. Las dos atajadas desplazan la cadera en direcciones opuestas; hay que ajustar cámara, contacto y escala al personaje real antes de exportar sprites. Las posiciones muestreadas están en el informe local; aún no se validaron deformaciones del futbolista.
- PropShop ya está integrado. Se adaptó el modelo al esqueleto Mixamo con transferencia de pesos de superficie desde X Bot, sin usar sus gráficos en el juego. Se separaron regiones de uniforme mediante UV y altura en pose de reposo; el shader local admite camiseta, pantalón y medias independientes. Se añadieron guantes al arquero. El material fuente es una textura color única; conserva sus limitaciones de detalle.
- Se cocinaron seis clips: espera, atajada lateral alta/baja, atajada central alta/baja y remate. Los laterales opuestos usan reflejo de sprites, sin escalas negativas sobre el rig. Los marcadores y el contacto del balón se exportan desde los huesos de las manos y el pie; no deciden resultados.
- `public/themes/football-stadium/` contiene 267 frames recortados en dos atlas WebP de 2048², fondo, red, atlas de público, postes fijos y manifiesto validado. Descarga conjunta: 3.903.283 bytes tras mejorar el césped; atlas de jugadores RGBA decodificados: 32 MiB, más público/fondo/red/postes y buffers. Perfil de recursos, no medición en Android/iOS. Incluye pose erguida desde `offensive idle`, transición esquelética de cuatro frames y 16 vistas de giro de un balón original de paneles. El nuevo fondo conserva Grass004 CC0 con color modificado, franjas y briznas originales horneadas; no añade recursos de terceros.
- Las atajadas exportan posiciones de las palmas por frame, sincronizadas con los sprites: las centrales sostienen la pelota y las laterales la desvían tras el contacto. Los seis targets corresponden a las manos en el frame real de contacto; no se altera la autoridad del servidor.
- Las tribunas incorporan 4.560 espectadores derivados del mismo modelo acreditado, con variantes de pose y ocho colores de camiseta. El bake actual separa espera y festejo con brazos elevados (fuente Mixamo `throw in`), fondo y postes fijos. Cycles/OptiX en RTX 5080, 32 muestras: 50,377 s para preparar y renderizar las cuatro capas. El público se presenta con 16 sectores de sprites y un atlas compartido de 920×310, sin personajes 3D en runtime. Se mueve suavemente en espera y salta durante 2,8 s tras un gol confirmado. La red conserva su malla local de 377 vértices.
- Estadio es la única presentación disponible de Penales. Se retiraron el Clásico vectorial y su implementación; el selector de estilo se oculta al haber una sola entrada. Se conservan uniformes, idioma, preferencias de audio y estado del servidor. El motor consume `PenaltyVisual`; los clips y assets se sustituyen mediante el manifiesto. La UI, fondo SVG, paleta, música y mezcla pertenecen al manifiesto propio Penalty Arena; los temas Neon Vault y Solar Temple ya no contienen configuración de fútbol. El nuevo SVG y los motivos sintetizados son originales.
- Los renders finales se ejecutaron con Blender 5.2.2 LTS, Cycles/OptiX, RTX 5080 y 32 muestras. Hubo fallos reales por agotamiento de memoria comprometida de Windows; se completó el trabajo por clip, liberando el proceso entre secuencias, después de disponer de más memoria. No se usó render CPU como sustituto silencioso.
- Reproducción y contrato de exportación: [pipeline de arte](penalty-art-pipeline.md). La demo sigue usando créditos ficticios y resultados decididos por el servidor.
