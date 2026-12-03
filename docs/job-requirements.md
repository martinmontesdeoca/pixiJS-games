# Revisión de requisitos de la vacante

Revisión del código del portfolio VAULT GAMES, 2 de diciembre de 2026. Distingue capacidades implementadas de experiencia comercial o validaciones en hardware que esta demo no acredita.

| Requisito | Estado y evidencia |
| --- | --- |
| WebGL | Implementado. Las escenas PixiJS solicitan `preference: 'webgl'`; no se anuncia soporte WebGPU. Ejemplo: [SlotScene](../src/presentation/pixi/SlotScene.ts). |
| Shaders GLSL | Implementado. [reelShader](../src/presentation/pixi/reelShader.ts) contiene vertex/fragment shaders y el uniform temporal de un filtro local sobre los overlays de rodillos. |
| Tweening | Implementado mediante interpolación propia, tiempo transcurrido y curvas, sin dependencia adicional. Ejemplos: [BonusEmblem](../src/presentation/pixi/BonusEmblem.ts), [CreditCounter](../src/presentation/ui/CreditCounter.ts) y [reelBrake](../src/presentation/pixi/reelBrake.ts). |
| Partículas | Implementado. [Particles](../src/presentation/pixi/Particles.ts) reutiliza un pool acotado; los efectos se actualizan desde el ticker y se limpian al cambiar de estado. |
| Spine | Excluido por decisión del autor, sin licencia disponible. No se distribuyen runtime, esqueletos ni adaptadores de evaluación. Las animaciones actuales son propias de PixiJS. |
| Optimización móvil | Implementadas medidas: DPR limitado, reciclaje de sprites, carga por juego, delta acotado, limpieza, pausa por visibilidad y layout adaptable. Hay [presupuestos](performance.md), pero no son resultados medidos en dispositivos reales. |
| Profiling en Android de gama baja e iOS Safari reales | **Pendiente**. Las pruebas de viewport en escritorio no acreditan frame times, memoria, GPU, audio ni consumo térmico en esos dispositivos. Registrar modelo, SO, navegador, build, red, carga fría y p50/p95/p99 antes de afirmarlo. |
| REST y servidor como autoridad | Implementado. [JsonHttpClient](../src/infrastructure/JsonHttpClient.ts), clientes de cada juego y servicios de [servidor](../server/game/RoundService.ts). El servidor decide apuestas, premios y saldo; el cliente valida el contrato y su coherencia para presentarlo, sin autorizar pagos. |
| WebSocket | Implementado. [RealtimeClient](../src/infrastructure/RealtimeClient.ts) autentica con ticket efímero, valida mensajes y tamaño, controla revisiones, heartbeat y reconexiones. Los eventos disparan recuperación REST, sin aplicar incrementos económicos. |
| Idempotencia y atomicidad | Implementado. [sessionCommands](../server/game/sessionCommands.ts) vincula clave y payload; [FirestoreStore](../server/persistence/FirestoreStore.ts) guarda débito, ronda, premio y replay en una transacción. Un payload diferente con la misma clave se rechaza. |
| Retries y recuperación | Implementado. Timeouts, cancelación y un retry transitorio con demora aleatoria; se conserva intención/clave. Los controladores recuperan snapshots y selecciones del bono, sin inventar resultados ante incertidumbre de red. |
| Sesiones | Implementado. Cookie `HttpOnly; Secure; SameSite=Strict` en el [backend desplegable](../server/netlify/handler.ts); los tickets WS se conservan en memoria. No se guardan tokens de sesión en Web Storage. |
| iframe y postMessage | **Pendiente**. La demo es independiente y la CSP usa `frame-ancestors 'none'`. No hay un puente con una app anfitriona. Para demostrarlo faltan host de prueba, allowlist exacta de origen, comprobación de `event.source`, schemas versionados, `targetOrigin` exacto, sandbox y pruebas de mensajes rechazados. |
| CSP | Implementada por cabeceras HTTP; [generador Netlify](../scripts/netlify-headers.mjs) con orígenes explícitos, sin `unsafe-eval`/`unsafe-inline`. [Política local](../server/http.ts). |
| XSS y manipulación del cliente | Controles presentes: texto mediante APIs DOM seguras, schemas estrictos en límites, verificación de origen y cabecera en mutaciones, payloads acotados y validación económica en servidor. No equivalen a una auditoría de seguridad completa. La [ofuscación](client-publication.md) es disuasión de copia, sin función de autorización. |

Los puntos abiertos relevantes para la entrevista son el puente seguro con un host y las mediciones en hardware móvil real. Spine queda fuera del alcance por la decisión de licencia. La demo tampoco acredita certificación RGS ni sustituye los títulos comerciales del historial profesional.
