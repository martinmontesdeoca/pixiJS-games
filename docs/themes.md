# Contrato de temas v2

Un tema cambia presentación, no reglas. Cada `theme.json` reúne sus gráficos, textos, paleta, animaciones y partitura de audio. El contrato admite imágenes SVG/PNG/WebP bajo `/themes/<id>/`, colores hexadecimales, tamaños relativos de símbolos y parámetros acotados de animación y síntesis. No ejecuta código. La versión 2 exige una configuración de sonido completa; los manifiestos v1 con el antiguo tono único se rechazan explícitamente. Ambos temas incluidos están migrados.

## Añadir un tema

1. Copiar una carpeta de `public/themes/` con un identificador nuevo, por ejemplo `ocean-vault`.
2. Sustituir los seis símbolos, el fondo y la cubierta del bono. Actualizar las rutas en `theme.json`.
3. Mantener los identificadores `gem`, `orb`, `bolt`, `prism`, `crown`, `scatter`. Cambiar sus etiquetas visibles libremente; `scatter` sigue siendo el disparador BONUS.
4. Cambiar título, textos del bono, paleta, escalas, animación y sonido dentro de los límites del schema. Cada símbolo declara `motion: { kind, speed, amplitude }`; los comportamientos admitidos son `float`, `orbit`, `electric`, `prism`, `royal` y `portal`. Mantener `version: 2` y todos los eventos de `sound.cues` y secuencias de `sound.loops`.
5. Añadir una entrada en `public/themes/index.json`. No modificar archivos TypeScript.
6. Ejecutar validación y revisar el tema con las mismas rondas. Los tests recorren todos los temas del catálogo sin exigir cambios al agregar uno.

El loader valida el manifiesto, carga símbolos y comprueba el fondo antes de activarlo. La UI actual elige Neon Vault o Solar Temple desde Home; no ofrece un selector dentro del juego. El contrato interno de sustitución sigue disponible para extensiones y solo permite cambios con el juego disponible. Una carga fallida no activa el manifiesto nuevo. Al sustituir un tema, los assets previos se liberan después de sustituir las referencias; los compartidos con el tema nuevo se conservan.

`backgroundLayers` es opcional y admite exactamente `{ far, mid, near }`, con imágenes locales SVG/PNG/WebP bajo `/themes/<id>/`. Si se declara, las tres rutas son obligatorias y se comprueban junto con `background` antes de activar el tema. Sin este campo se conserva el fondo plano. No admite scripts, URLs externas ni un número arbitrario de capas. Sustituir estos gráficos no requiere editar el motor.

Para profundidad, `background` contiene cielo/estrellas sin duplicar los elementos separados. `far` usa un lienzo transparente cuadrado de referencia 740×740 (anillos), `mid` de 1600×820 (estructuras) y `near` de 1600×320 (silueta). El SVG compuesto original se conserva como referencia. La UI adapta el tamaño proporcional de los dos primeros planos; el cercano admite recorte cover. Evitar texto crítico y preservar margen transparente alrededor de trazos. Las velocidades y amplitudes pertenecen al contrato de presentación, no a probabilidades del juego.

## Especificación de arte

| Asset | Contrato |
| --- | --- |
| Símbolos | Canvas lógico 160×160, fondo transparente, figura centrada, detalles principales dentro de 140×140 |
| Escalado | Ajuste proporcional a 122 px lógicos de lado máximo por `scale` del manifiesto; pivote central |
| Cubierta de bono | 160×160 transparente; la recompensa es texto accesible sobre el asset |
| Cofre opcional | `bonusChest: { base, lid }`: dos SVG/PNG/WebP de 160×160 con el mismo lienzo; cuerpo y tapa alineados en posición cerrada. La tapa usa bisagra CSS 18%/48%; la animación de apertura mueve ese elemento, no el valor del premio. Sin este campo se conserva `bonusCover` |
| Fondo | Referencia 1600×1000, sin texto crítico, composición adaptable con recorte centrado |
| Reels | Cinco columnas, tres filas; celda 176×140, máscara independiente por reel |
| Escena | 1000×500 coordenadas lógicas, escalado proporcional por CSS |

No usar recursos de terceros sin permiso. Para assets raster, exportar tamaños acordes a la resolución objetivo; esta versión no incluye un pipeline de atlas. El uso de seis texturas pequeñas es deliberado para mantener edición sencilla; medir antes de ampliar el catálogo o tamaño de assets.

## Sonido completo por tema

Neon Vault usa arpegios electrónicos en modo menor, barridos y pulsos sintetizados. Solar Temple usa una escala pentatónica, percusión tonal y campanas con parciales. Son composiciones procedurales originales incluidas en JSON, sin grabaciones, descargas de audio ni licencias externas. Para escucharlas, activar ♫; la preferencia se conserva al elegir otra tarjeta desde Home. El audio de fútbol tiene manifiesto independiente y muestras acreditadas.

`sound` contiene los siguientes parámetros obligatorios:

| Campo | Función y límites |
| --- | --- |
| `baseHz` | Afinación base, 100–1000 Hz |
| `masterVolume` | Volumen general, 0–1 |
| `spinningAmbientVolume` | Atenuación relativa del ambiente durante giro, 0–1 |
| `maxVoices` | Límite de osciladores activos/programados, 8–24 |
| `countIntervalMs` | Separación mínima de sonidos del contador, 60–250 ms |
| `cues` | Las 13 recetas obligatorias de eventos indicadas debajo |
| `loops` | Ambiente normal, ambiente del bono, ritmo de giro y misterio |
| `music` | Partituras base/bono, mezcla, transición y voces reservadas para música; extensión opcional v2 |
| `symbolWins` | Receta propia por identificador de los seis símbolos; extensión opcional v2 |

Cada receta es `{ notes: [...] }`, con 1–16 notas. Cada nota declara `atMs` (0–2400), `durationMs` (20–2000), `ratio` y `endRatio` (0,125–8 respecto de la afinación), `volume` (0,001–0,16), `wave` (`sine`, `triangle`, `square`, `sawtooth`), `attackMs` (2–300 y menor que la duración) y `filterHz` (100–12000). El motor aplica envolvente de ataque/caída, filtro local y un compresor de protección; acota frecuencias sintetizadas a 16 kHz o 45% del sample rate, lo que sea menor.

| Identificador estable | Momento de reproducción |
| --- | --- |
| `enable` | Activación de sonido y confirmación sonora de cambio de tema |
| `spin` / `stop` | Inicio del giro / aterrizaje individual de cada reel |
| `line` | Entrada del cartel pequeño, después de animar los símbolos |
| `win` / `bigWin` / `megaWin` | Entrada del cartel del total según su categoría |
| `bonusEnter` | Inicio de la animación destacada del disparador BONUS |
| `bonusOpen` / `bonusExit` | Entrada del diálogo / salida tras completar la revelación |
| `pick` | Selección confirmada del cofre; nunca por una petición sin confirmar |
| `count` / `countEnd` | Incrementos del total, con frecuencia acotada / llegada al importe final una vez |

`loops` exige `ambient`, `bonus`, `spin` y `mystery`. Cada secuencia contiene `recipe`, `steps` (1–16 relaciones de afinación), `intervalMs` (80–8000) y `minIntervalMs` (60–8000, no mayor que el intervalo). Misterio acelera el ritmo hasta el mínimo según su progreso. Las demás secuencias mantienen el intervalo configurado. Solo se agenda una iteración por actualización, sin recuperar iteraciones perdidas. La anticipación sustituye el pulso de giro; al detener se limpia el sonido pendiente del misterio.

Ambos temas incluyen ahora música compuesta de ocho compases, con melodía, acordes, bajo y pulso, en lugar de usar `loops.ambient`/`loops.bonus`. Esos dos loops se conservan para compatibilidad con manifiestos v2 anteriores; `spin` y `mystery` siguen siendo efectos independientes. Neon Vault: 104 BPM base y 132 BPM bono; Solar Temple: 86 BPM base y 112 BPM bono. Las cuatro partituras son originales y diferentes.

`music` contiene `volume` (0–1 de mezcla del tema), `maxVoices` (2–8, menor que el límite total), `crossfadeMs` (200–1500) y dos pistas completas, `base`/`bonus`. Una pista declara `bpm` (60–180), `beats` (8–64) y `events` (1–128). Cada evento tiene `beat` y una `recipe` de notas; deben estar ordenados y dentro de la duración del loop. La programación usa el reloj del AudioContext con 120 ms de anticipación y 25 ms de margen al iniciar. No depende del número de frames; una pausa mayor a 500 ms reinicia la frase sin reproducir un backlog. Las pistas viejas se cancelan al terminar la transición.

La música de bono comienza al destacar el disparador BONUS y continúa durante las selecciones. Al salir del bono vuelve a la pista base mediante crossfade (650 ms Neon, 900 ms Solar). Los giros y efectos no reinician ni cortan la música. Dos buses separados controlan música y efectos; el menú de configuración junto a ♫ ofrece sliders de 0–100%, incluido silencio individual. Sonido, volúmenes e idioma se guardan y restauran al recargar; el audio habilitado espera la primera interacción para respetar autoplay. Ver [idiomas y preferencias](localization.md). El panel se cierra y bloquea junto con el resto de controles durante una ronda/AUTO. Los cambios de volumen se suavizan en el grafo de audio; ver [automatización de AudioParam](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam).

`symbolWins`, si se declara, exige exactamente `gem`, `orb`, `bolt`, `prism`, `crown` y `scatter`. Cada uno usa el mismo formato de receta, con timbres y motivos propios también distintos entre temas. El cue de línea conserva el identificador leído de la matriz confirmada y suena al iniciar la animación de los símbolos; el cue genérico `line` sigue acompañando el cartel 1,5 segundos después. `scatter` acompaña el disparador BONUS. No se calculan premios desde el audio ni desde el manifiesto.

Todo se interpreta con el mismo motor; no hay condiciones por nombre de tema. Editar el JSON es suficiente para componer otra banda sonora. `node scripts/compose-theme-audio.mjs` reproduce las dos partituras iniciales, música y motivos de símbolos, y migra su versión; **sobrescribe sus campos de sonido**, por lo que no debe ejecutarse después de personalizarlos. Sus colaboradores de autoría son `music-scores.mjs` y `audio-instruments.mjs`. Ninguno se ejecuta durante build ni en el navegador.

La síntesis arranca desde una interacción permitida: activar el control de sonido o realizar el primer gesto de teclado/puntero tras restaurar una preferencia habilitada. Se usa un solo `AudioContext`. Al silenciar, ocultar la pestaña, cambiar de tema o destruir se cancelan también notas programadas a futuro; no se superponen partituras anteriores. El ticker existente controla los ritmos; no se añaden timers ni RAF. Una limitación del navegador al activar sonido muestra el error de audio y permite seguir jugando. Ver [política de activación de Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices).

## Límites

La anticipación del último reel usa `animation.anticipationMs` y `animation.anticipationSpeed`. `sound.loops.mystery` define sus notas, ritmo y timbre. Estos parámetros solo afectan presentación. La detección usa cuatro columnas ya detenidas y no inspecciona el resultado oculto.

- El tema no controla probabilidades, multiplicadores ni saldo.
- `bonusChest` es opcional. Si se declara, ambas imágenes son obligatorias, se validan y precargan junto con los assets del tema. Los cofres originales de ambas colecciones están en archivos separados y no se regeneran con `generate-assets.mjs`.
- La tipografía base y la composición estructural de controles pertenecen al sistema de UI; este contrato inicial no incorpora fuentes externas ni layouts arbitrarios.
- Cambiar de tres a cuatro filas o agregar una mecánica requiere una ampliación versionada del sistema y su contrato. Las animaciones propias de Pixi/TypeScript consumen el símbolo BONUS, paleta y piezas del cofre del manifiesto; no ejecutan código del tema. Ver `animation.md`.
- El contrato actual describe partituras sintetizadas. Incorporar grabaciones o nuevos tipos de instrumento requiere ampliar y validar el contrato; no admite URLs de audio ni scripts arbitrarios.
