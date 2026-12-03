# Guía para presentar VAULT GAMES

Esta demo actualiza la experiencia previa del autor en JS/TS y casino con una implementación reciente en PixiJS. No sustituye los títulos comerciales exigidos por la vacante: preparar ejemplos reales del trabajo anterior, el aporte personal y las restricciones de producción, usando material que se pueda compartir.

## Presentación breve

«Construí un portfolio de cinco experiencias sobre cuatro bases de juego. Neon Vault y Solar Temple comparten motor y cambian mediante manifiestos validados. Penales, Orbital y Royal Raceway reutilizan preferencias, localización, audio, transporte, sesión y recuperación. El servidor confirma apuestas, resultados y saldo; PixiJS presenta esos snapshots. El proyecto me permite mostrar cómo traslado mi experiencia de producción y Unity a HTML5 actual.»

English practice: “This portfolio contains five experiences built on four game implementations. The two slot themes share the same engine. The client presents server-confirmed results, while the backend owns wagers, payouts and balances. I focused on recoverable rounds, explicit lifecycles, reusable presentation and bounded rendering costs.”

Adaptar estas frases al conocimiento que se pueda explicar y defender. No afirmar que los cinco juegos son títulos comerciales ni que todas las métricas de móvil ya están obtenidas.

## Recorrido de cinco minutos

1. **Reutilización:** abrir ambos slots y explicar símbolos semánticos, manifiestos, localización y audio por tema. Cambiar arte compatible no cambia matemática.
2. **Presentación:** mostrar shader de rodillos, partículas acotadas, detenciones individuales y orquestación de premios. El ticker usa tiempo transcurrido; cancelar o acelerar no cambia el resultado.
3. **Integración:** alternar desde Configuración al contenedor iframe. Mostrar ready, silencio, cambio de idioma y ACK correlacionado en Mensajes. Explicar origen + ventana emisora + contrato; la demostración usa el mismo origen.
4. **Backend:** recorrer una apuesta: intención → requestId persistido → POST → transacción → snapshot confirmado → animación. Explicar una respuesta perdida después del débito y por qué no se crea una apuesta nueva para resolverla.
5. **Recuperación y rendimiento:** recuperar una ronda o selección de bono y mostrar qué continúa desde el servidor. Separar resultados medidos de presupuestos y verificaciones de viewport.

## Preguntas que hay que poder responder con código

| Pregunta | Explicación y punto de entrada |
| --- | --- |
| ¿Quién decide si se gana? | Servicios del servidor y `server/game/sessionCommands.ts`. No RNG económico del navegador. Los importes usan unidades menores enteras. |
| ¿Qué ocurre si repito el POST? | Misma clave y mismo payload reproducen la respuesta; otro payload con esa clave se rechaza. `FirestoreStore` aplica la mutación y el replay en una transacción. |
| ¿Para qué sirve WebSocket si ya hay REST? | Notifica cambios/refresh. `RealtimeClient` valida el protocolo y solicita un snapshot; no aplica créditos provenientes de eventos. |
| ¿Qué se guarda en el navegador? | Preferencias cosméticas e intención pendiente. La credencial de sesión es una cookie HttpOnly; el ticket WS efímero permanece en memoria. No mostrar valores de cookies o tickets. |
| ¿Qué significa RTP 96%? | Retorno esperado del modelo, no promesa para una sesión corta. Explicar frecuencia de premios, volatilidad y verificación de `docs/math.md`. |
| ¿Por qué no activar toda la ofuscación? | Escapes y renombrado disuaden copia; decodificadores y control-flow pesados cuestan arranque/CPU. La autorización económica permanece en servidor. El repositorio del portfolio sigue siendo legible. |
| ¿Qué libera una escena? | Tickers, listeners, timers, peticiones, audio y recursos propios. Las texturas compartidas conservan su propiedad; ver los destroy y los puntos de composición. |
| ¿Qué falta antes de llamarlo producción de dinero real? | Identidad/contrato RGS reales, certificación y auditorías aplicables, operación, observabilidad y validación de infraestructura. La demo no acredita esas capacidades por sí sola. |

## Desarrollo con IA

Preparar un ejemplo concreto de propuesta, revisión y validación. En este proyecto la IA asistió con código, pruebas y documentación; se ejecutaron controles de tipos, contratos, arquitectura y build. No presentar esos controles como una auditoría completa ni como revisión humana que todavía no ocurrió.

Antes de la entrevista, recorrer personalmente un flujo y modificar un detalle pequeño entendiendo su impacto. Poder explicar por qué existe un tipo/puerto, cómo falla una petición y qué demuestra realmente una prueba es más útil que memorizar los nombres de los archivos.

## Explicar una funcionalidad de principio a fin

Los [casos de implementación](features/README.md) documentan el bono de selección, la recuperación de rondas y la carga/idioma. Elegir uno y recorrer: problema → comportamiento esperado → decisión y alternativa → contratos y estados → código → validación y límites. Los documentos describen retrospectivamente el código implementado.

Ejemplo del bono: «Cada selección es una operación idempotente en una transacción. El servidor conserva premios ocultos y acredita cada opción una sola vez. El cliente pide una selección y presenta el snapshot; el cartel final solo resume lo ya pagado. AUTO comparte ese flujo y cambia únicamente cuándo se envía la siguiente selección.»

Para IA, el caso de carga incluye errores de tipos y un fixture de idioma detectados por validaciones y corregidos antes de publicar. Esa evidencia concreta permite explicar cómo se revisó el resultado generado, sin afirmar que la compilación o una revisión de IA equivalgan a una aprobación humana.

## Límites declarados

- Spine quedó excluido por la decisión de no comprar licencia. Las animaciones son propias de PixiJS; no afirmar integración Spine.
- El contenedor demuestra mensajería entre ventanas del mismo origen. No demuestra una integración cross-site con un operador externo.
- La prueba en el Motorola queda a cargo del autor. No se atribuyen resultados al teléfono hasta registrarlos con el modelo, navegador y build utilizados.
