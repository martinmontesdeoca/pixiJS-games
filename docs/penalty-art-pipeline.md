# Pipeline de futbolista prerenderizado

Fuentes y permisos: [catálogo y licencias](penalty-assets.md). Se distribuyen sprites derivados con créditos; los FBX y el paquete de animaciones permanecen en `.runtime/`, fuera del repositorio público y del build web.

## Reproducir

Requiere Blender 5.2, RTX 5080 con OptiX y Python con Pillow. `common.gpu` verifica el dispositivo y rechaza sustituirlo silenciosamente por CPU. El modelo se espera en `.runtime/penalty-resources/propshop/source/source/Cri.fbx`, y los movimientos en `.runtime/penalty-resources/mixamo/soccer/`. HDRI y césped están registrados en el catálogo.

Desde la raíz, en PowerShell:

```powershell
$clips = @('keeper-idle','keeper-left-high','keeper-left-low','keeper-center-high','keeper-center-low','striker-kick')
foreach ($clip in $clips) {
  & 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --factory-startup --disable-autoexec --python art/blender/bake_propshop.py -- --clip $clip
  if ($LASTEXITCODE -ne 0) { throw "Falló el render: $clip" }
  Start-Sleep -Seconds 3
}
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --factory-startup --disable-autoexec --python art/blender/bake_crowd.py
if ($LASTEXITCODE -ne 0) { throw 'Falló el render del público' }
python art/pack_propshop.py
python art/preview_football.py
python art/preview_keeper_contacts.py
```

Cada proceso libera los recursos de Blender al finalizar. Con poca memoria comprometida disponible en Windows, el render puede fallar aunque haya VRAM libre. Los metadatos se escriben al completar cada clip; no empaquetar un bake incompleto ni mezclar imágenes de otra cámara o configuración. `--metadata-only` sirve para ajustar el instante de contacto sin cambiar la geometría o volver a renderizar. Cambiar cámara, escala, luces, prendas o poses exige cocinar nuevamente todos los clips afectados.

Ejecutar el bake de público después de los clips y antes del empaquetado: `keeper-idle` vuelve a generar el fondo base. `stadium_crowd.py` distribuye 4.560 instancias con variantes de torso y ocho colores, conservando pasillos. El bake produce fondo vacío, público transparente en espera/festejo y postes transparentes fijos. Usa la malla acreditada de PropShop y la pose de brazos elevados de `throw in` de Mixamo; no se envía geometría 3D al navegador.

### Actualizar únicamente el césped

`football_turf.py` conserva el detalle PBR de Grass004, con paleta verde, franjas de corte de 2,4 m, variación de superficie, normales y 85.000 briznas en una malla offline. El resultado se integra en el único fondo existente; no se distribuyen mallas, texturas PBR ni shaders adicionales al navegador.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --factory-startup --disable-autoexec --python art/blender/bake_turf.py
if ($LASTEXITCODE -ne 0) { throw 'Falló el render del césped' }
python art/pack_turf.py
# Revisar .runtime/turf-bake/background.webp antes de sustituir el fondo.
python art/pack_turf.py --publish
```

El exportador exige 1360×640 y limita el WebP a 162.818 bytes (tamaño del fondo anterior) y el conjunto a 4 MB. Selecciona la mejor calidad admitida entre 92 y 62; si no cabe, falla explícitamente. No vuelve a empaquetar actores, público, postes ni red. También actualiza el PNG fuente para conservar la mejora en empaquetados posteriores; `pack_propshop.py` reutiliza el mismo límite. Metadatos y render permanecen en `.runtime/turf-bake/`.

## Contrato de exportación

- Viewport lógico: 1360 × 640. El manifiesto incluye rectángulo del arco, seis puntos históricos de contacto y origen/radio del balón. La UI actual usa puntería libre en el rectángulo; los puntos históricos permiten recuperar rondas anteriores. En atajadas actuales, el contacto se proyecta a 14,5 m de cámara, antes del plano de gol a 16 m, y el clip/palmas se interpolan hacia esa intercepción. Las recepciones centrales usan un frame de manos apropiado de los clips existentes; no hay IK ni un nuevo atlas. Cada imagen se recorta por alfa y conserva su `offset` en el viewport completo; pivote superior izquierdo para atletas y centro para balón.
- Atlas de hasta 2048² con dos píxeles de separación por frame, WebP sin pérdida y alfa. Fondo WebP fotográfico y red transparente separados. El export actual usa dos páginas y 267 frames; las fuentes HDRI/FBX nunca se cargan en Pixi.
- Clips obligatorios: `keeper-idle`, `keeper-left-high`, `keeper-left-low`, `keeper-center-high`, `keeper-center-low`, `striker-kick`. Cada uno declara frames, FPS y repetición. El remate y las atajadas declaran `contactFrame`, índice desde cero en la secuencia exportada. Las dos direcciones laterales se reflejan en presentación, sin modificar resultados.
- Las atajadas pueden declarar `handPositions`, un punto de palma por frame en coordenadas del viewport, y `saveStyle`: `hold` para retener la pelota o `parry` para desviarla. El índice de contacto se redondea al frame exportado real, evitando el desfase entre hueso y sprite. El validador comprueba cantidad de puntos e índice. Las manos pueden salir del viewport durante la caída; la pista admite ese margen acotado. En los centros se promedian ambas palmas; en los laterales se toma la mano que alcanza la zona alta o baja. Los clips antiguos sin pista conservan la trayectoria anterior.
- Espera del arquero a 10 FPS por su movimiento lento, atajadas a 20 FPS y remate a 30 FPS. La espera del pateador usa la pose erguida del primer frame de `offensive idle`, no un frame de carrera. Cuatro frames de mezcla esquelética conectan esa postura con la aproximación y el remate. `striker-idle` es un clip opcional para conservar compatibilidad con otros atlas.
- `ball-roll` es otro clip opcional: 16 orientaciones prerenderizadas de un balón original con 12 pentágonos oscuros y 20 paneles claros. `BakedBall` elige el frame por ángulo de giro, preservando la dirección de luz. No se limita a rotar una imagen plana.
- `crowd` y `foreground` son campos opcionales para estilos con público animado. `crowd` declara imagen, rectángulos de espera/festejo, límites lógicos, sectores (4–20), amplitudes acotadas y duración (1500–4000 ms). Los dos frames deben tener igual tamaño y caber en la textura cargada. La exportación actual usa un atlas de 920×310, dos frames de 918×151, 16 sectores, espera de hasta 0,8 px y saltos de hasta 8 px durante 2800 ms. `foreground` conserva los postes por delante del público. Los estilos anteriores pueden omitir ambas capas.
- El ticker de presentación es único y usa tiempo transcurrido. El momento de atajada se ajusta a la llegada del balón con el índice de contacto; el golpe de pie se emite en el contacto del remate.
- Camiseta en cian, pantalón en magenta y medias en verde son claves cromáticas **del bake**, no los colores finales. El shader local conserva sombreado y mezcla los colores configurados por prenda. Piel, pelo, guantes, botines y detalles que no tienen clave conservan su color. Los materiales de nuevas fuentes deben exportar estas mismas claves; reemplazar un atlas compatible no exige cambiar el motor.
- No colocar pagos, RNG, saldo ni código ejecutable en un manifiesto. `penaltyArtSchema` comprueba versión, rutas locales, frames, clips, rectángulos, contacto y posición de marcadores.

## Presupuesto y verificación

Objetivos para este estilo: máximo 4.000.000 bytes de arte descargado y 64 MiB de atlas RGBA decodificados. Export actual: 267 frames en dos páginas, 3.903.283 bytes en arte y manifiesto; atlas de jugadores 32 MiB, público 1,09 MiB y postes 3,32 MiB, más fondo/red, filtros, canvas y caché del navegador. Fondo con césped mejorado: 85.822 bytes, calidad 92; conserva 1360×640 y 3.481.600 bytes de píxeles RGBA (3,32 MiB). La red usa WebP de calidad 90 con alfa y el público calidad 78; los jugadores conservan compresión sin pérdida. Son límites de assets, no memoria total de la aplicación ni mediciones en móviles reales.

`StadiumCrowd` actualiza únicamente 16 sprites desde `PenaltyVisual.ambient`, llamado por el ticker central tanto en espera como durante el remate. Cada sector tiene fase propia; cambia a festejo una vez por ID de ronda confirmado, con desfase de hasta 135 ms, y vuelve a espera. El festejo continúa tras terminar el conteo, sin timers nuevos. Visibilidad, delta acotado y movimiento reducido dependen del reloj y las opciones de la escena. Las texturas recortadas pertenecen al componente; sus fuentes al loader. No se añaden filtros ni pasos de pantalla completa.

El microbenchmark de desarrollo se conserva solo en el workspace local y no se incluye en esta publicación. El informe `.runtime/crowd-profile.json` mide solo transformaciones CPU, sin renderer, GPU ni decodificación; los percentiles corresponden a medias de lotes de 60 actualizaciones y no son percentiles de frame del juego.

La red usa un recorte del asset original y una malla de 29 × 13 vértices en el batch de sprites. El golpe produce una deformación local y una onda amortiguada durante 1100 ms; los bordes permanecen fijos. Comparte el ticker de la escena, actualiza el buffer existente y respeta movimiento reducido. Al destruir la vista se liberan geometría y recorte, conservando la propiedad de la fuente en el loader.

La trayectoria es una simulación visual analítica, sin un motor físico externo: avance en profundidad y proyección en perspectiva, gravedad de 9,81 m/s², curva lateral, rebotes con restitución y frenado. El servidor ya resolvió el resultado antes de iniciar el movimiento. La posición termina exactamente en el target confirmado y los impactos posteriores solo afectan presentación. Muestrear o saltar frames no cambia el resultado ni acumula error de integración. `ballPhysics` en cada tema configura curva, restitución y giro; el vuelo actual dura 740 ms y la celebración 1250 ms. Con la nueva aproximación, una ronda de este estilo pasa de aproximadamente 3150 a 2623 ms.

El canvas conserva tamaño lógico para las coordenadas, pero su tamaño CSS es 100% del contenedor. Después de `renderer.resize`, se restablece ese tamaño porque `autoDensity` escribe dimensiones de píxeles en el estilo inline. El canvas sale del flujo mediante posición absoluta para respetar el aspecto del contenedor y evitar recortes en pantallas estrechas.

`tests/penalty-art.test.ts` valida el export y la secuencia temporal. `tests/penalty-art-loader.test.ts` comprueba descarga interrumpida y propiedad compartida de texturas. El render y la composición offline permiten inspeccionar el arte, pero no sustituyen pruebas visuales en Pixi/WebGL ni profiling en Android o Safari iOS.
