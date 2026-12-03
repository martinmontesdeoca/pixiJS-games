# Inicio y selección de juegos

La raíz `/` abre la Home con cinco experiencias: Neon Vault, Solar Temple, Penales, Orbital y Royal Raceway. Los dos slots comparten reglas y motor; las otras experiencias tienen su propia composición y presentación. Cada tarjeta es un enlace HTML completo, utilizable con teclado, clic central y navegación del navegador.

| Página | Ruta |
| --- | --- |
| Home | `/` |
| Neon Vault | `/?game=slot&theme=neon-vault` |
| Solar Temple | `/?game=slot&theme=solar-temple` |
| Penales | `/?game=penalties` |
| Orbital | `/?game=orbital` |
| Royal Raceway | `/?game=racing` |
| Último tema de slot / bono pendiente | `/?game=slot` |

Las rutas desconocidas muestran la Home. El enlace directo antiguo de fútbol se conserva. La raíz deja de arrancar automáticamente el slot. Desde cada juego, **Todos los juegos** o el logo llevan al inicio. La navegación no crea apuestas ni cambia la resolución de una ronda: al volver se recupera el estado del servidor, incluido un bono pendiente. El enlace de bono pendiente del fútbol apunta al slot.

## Composición y recursos

`main.ts` elige la página y carga su bootstrap con importación dinámica. La Home usa DOM, catálogo, localización y una lectura REST del saldo compartido; no construye `GameShell`, renderer, grafo de audio ni WebSocket. El slot se extrajo de `main.ts` a `bootstrap/slot.ts`, conservando sus colaboradores y limpieza. Fútbol mantiene `bootstrap/penalties.ts`. El adaptador oficial de Pixi sin eval se importa al arrancar cualquiera de los juegos.

La pantalla compartida muestra **Cargando inicio / Loading Home** y deja el contenido inerte hasta que el catálogo y el idioma estén listos y `HomeWallet` reciba un saldo confirmado. Para Home no se exige realtime; los juegos mantienen su título de carga y su requisito de conexión autenticada y sincronización final. Un error de saldo muestra Reintentar sin revelar las tarjetas como disponibles. Las actualizaciones posteriores del saldo se hacen en la propia Home, sin volver a bloquear toda la pantalla.

`public/games.json` define las tarjetas: identificador, clase de juego, tema de slot, claves de traducción, imágenes y acento. `gameCatalogSchema` valida versión, tipos, rutas locales, identificadores únicos y claves de localización. El arranque comprueba que los temas declarados existan en el catálogo. Los destinos se construyen por tipo de juego; el manifiesto no admite handlers ni URLs de scripts. El contenido se renderiza con `textContent` y APIs DOM, sin interpolar HTML.

El arte de slots reutiliza sus SVG originales. La tarjeta de fútbol usa un póster de 720×548, 62.642 bytes, generado desde los atlas existentes con `python art/prepare_home_poster.py`. La Home no descarga los atlas de jugadores. La atribución de PropShop y las modificaciones se muestran junto a enlaces de licencia/fuentes; no se añadieron recursos de terceros.

## Preferencias y compatibilidad

- Elegir una tarjeta de slot carga el tema indicado por un ID validado en el catálogo, por encima de la preferencia anterior. No permite pedir una URL arbitraria. Dentro de cada slot no hay selector ni enlace al otro: se vuelve a **Todos los juegos** y se elige la tarjeta correspondiente. La ruta explícita conserva el juego al recargar o compartir el enlace.
- Fútbol usa su manifiesto propio `penalty-arena/theme.json` y la clave `penalties.theme`; los slots conservan `slot.theme`. Las antiguas preferencias de fútbol que señalaban a Neon/Solar migran a Penalty Arena. El selector de temas de slot no aparece en fútbol. Idioma, volúmenes y sesión siguen compartidos.
- La Home tiene un menú Configuración con idioma y créditos de recursos y conserva los niveles de audio existentes al guardar el idioma. Español e inglés están incluidos; más idiomas siguen el catálogo y contrato de localización del proyecto.
- Las tarjetas usan tres columnas en escritorio y una bajo 700 px, con foco visible y estados hover. No hay animaciones de render continuas en la Home; los efectos de transición respetan movimiento reducido.

## Validación

`tests/game-navigation.test.ts` cubre rutas, enlaces, prioridad del tema de tarjeta, claves de preferencia separadas, las tres entradas reales, assets y rechazo de datos incompatibles o ejecutables. La navegación en navegador debe comprobar carga de cada tarjeta, regreso, recarga, idiomas y ausencia de desbordamiento. El cambio no valida de nuevo el rendimiento en móviles físicos ni reemplaza las pruebas de recuperación del servidor.

Orbital adds a fourth card and a third game engine at `/?game=orbital`; its manifest and original artwork remain independent of slots and football.
