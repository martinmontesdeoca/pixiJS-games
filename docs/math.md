# Matemática nv96-v3 · 50 líneas

## Revisión de frecuencia

La revisión de `nv96-v2` no encontró un fallo de evaluación o de RTP: el diseño concentraba 19,925% de giros en devolver exactamente la apuesta y solo 10,508% en dejar ganancia neta. En la sesión local más recientemente activa se conservaron 29 giros normales: 24 sin pago, cuatro devoluciones y una ganancia neta, excluyendo nueve escenarios forzados de desarrollo. La mayor racha fue de diez giros sin pago y veinte sin ganancia neta. Es una muestra pequeña y limitada por la retención, no una estimación del RTP.

El usuario eligió aumentar las ganancias pequeñas manteniendo 96% de RTP. Se publican pesos fijos nuevos bajo `nv96-v3`; no se compensa la mala racha observada ni se consulta historial o saldo para decidir resultados.

| Frecuencia teórica | nv96-v2 | nv96-v3 |
| --- | ---: | ---: |
| Sin pago | 69,567% | 58% |
| Devolución exacta de la apuesta | 19,925% | 10% |
| Ganancia superior a la apuesta | 10,508% | 32% |
| Cualquier pago, incluidas devoluciones | 30,433% | 42% |
| Disparador del bono | 1% | 1% |
| RTP total | 96% | 96% |

## Modelo

El servidor elige un ticket uniforme con `crypto.randomInt(100_000)` y lo asigna a una categoría de resultado mediante pesos fijos. Construye una matriz compatible y la evalúa con la tabla pública antes de devolverla. No utiliza el historial del jugador, saldo, duración de sesión ni resultados anteriores para compensar pérdidas o alterar probabilidades.

Este es un modelo de resultados ponderados con presentación de rodillos, no cinco tiras de rodillo independientes. Las 50 líneas distintas de `shared/paylines.ts` están siempre activas sobre la apuesta total. Los primeros cinco IDs conservan los recorridos anteriores para presentar rondas históricas sin recalcular sus premios.

Las líneas forman 25 parejas: comparten los primeros tres reels y divergen en el cuarto. En una categoría de símbolo se sortea uniformemente cualquiera de las 50 líneas. Un objetivo de tres símbolos paga dos líneas de tres; uno de cuatro o cinco paga su línea y otra de tres. Los pesos incluyen ambos premios, no solo la línea objetivo. Los símbolos de relleno usan parejas de una paleta barajada sin el símbolo objetivo: los tres primeros reels no comparten ningún símbolo de relleno, evitando premios accidentales sin reintentos ni compensación. El servidor comprueba que la matriz evalúe exactamente al importe de su categoría antes de usarla.

| Resultado | Tickets de 100.000 | Premio / apuesta total |
| --- | ---: | ---: |
| Sin premio | 58.000 | 0× |
| Cristal, 3 | 10.000 | 1× |
| Cristal, 4 | 15.526 | 1,25× |
| Cristal, 5 | 10.060 | 1,5× |
| Órbita, 3 | 2.000 | 2× |
| Órbita, 4 | 1.000 | 2,5× |
| Órbita, 5 | 500 | 4× |
| Energía, 3 | 200 | 3× |
| Energía, 4 | 150 | 4,5× |
| Prisma, 3 | 300 | 4× |
| Prisma, 4 | 80 | 7× |
| Reliquia, 3 | 200 | 8× |
| Reliquia, 4 | 20 | 14× |
| Energía, 5 | 364 | 9,5× |
| Prisma, 5 | 220 | 17× |
| Reliquia, 5 | 360 | 34× |
| Tres filas completas | 19 | 60,5× (seis líneas: 15 + 2 + 30 + 4 + 8 + 1,5) |
| Pantalla completa | 1 | 1500× (50 líneas de 30×) |
| Bono de selección | 1.000 | Media de 16× |

Los importes de esta tabla son el total de cada categoría. La tabla visible en el juego sigue mostrando el multiplicador individual por línea. Todas las combinaciones de tres, cuatro y cinco símbolos tienen peso positivo y pueden aparecer en cualquiera de las 50 líneas. Cualquier modificación de recorridos, categorías, pesos o tabla debe recalcular el RTP, actualizar pruebas y versionar la matemática.

## Bono

La bolsa contiene nueve multiplicadores: `[1, 1, 2, 2, 3, 4, 5, 10, 20]`, que suman 48×. El servidor la baraja con Fisher–Yates y RNG criptográfico antes de exponer la selección. Solo revela y acredita las posiciones elegidas. Tres posiciones distintas tienen media `48 × 3 / 9 = 16×`, con mínimo 4× y máximo 35×.

La elección manual o secuencial no cambia la expectativa: las posiciones no reveladas son intercambiables para el jugador. El cliente nunca recibe premios ocultos ni la bolsa barajada completa. La selección automática espera 10 segundos al entrar al bono y luego elige en orden ascendente entre las posiciones disponibles, separadas por un segundo.

## Retorno teórico

```text
E[base] = sum(tickets × multiplicador) / 100.000 = 0,80
P[bono] = 1.000 / 100.000 = 0,01
E[bono | disparador] = 16
RTP = 0,80 + 0,01 × 16 = 0,96 = 96%
```

El cálculo de verificación usa fracciones con `BigInt`; no una tolerancia de floats. Los importes de las líneas usan multiplicadores en centésimas enteras y apuestas divisibles por 100 para evitar redondeos monetarios.

- Frecuencia de rondas con pago: 42%, incluyendo 10% de devoluciones y 32% de ganancias netas. Las categorías de 1,25× y 1,5× concentran 25,586% de los giros. La categoría base menor suma 1× de la apuesta total y no deja beneficio.
- Frecuencia del bono: 1% (media de un disparador cada 100 giros, sin garantía de intervalos).
- Premio máximo de una ronda normal: 1500×, con probabilidad 1/100.000. El máximo de bono es 35× y no coincide con un premio base en este modelo.
- Big Win: desde 15×; Mega Win: desde 50×. Estos umbrales solo clasifican la animación.
- Los bonos pendientes deben completarse para recibir las tres selecciones. El RTP incluye ese compromiso de premio; una sesión que los abandone no es una muestra de rondas completas.

## Verificación reproducible

`npm run math:verify` ejecuta el cálculo exacto y un millón de rondas con una fuente seudoaleatoria sembrada exclusiva del script de regresión. El juego normal usa `crypto.randomInt`, nunca ese generador de pruebas.

También admite `npm run math:verify -- 10000000` para ampliar la muestra. El script informa retorno observado e intervalo estadístico al ejecutarlo; no se publican aquí los resultados de ejecuciones locales. El cálculo racional exacto demuestra el RTP teórico; una simulación finita puede desviarse debido a la varianza.

En `nv96-v3`, diez próximos giros sin pago tienen probabilidad `0,58^10 ≈ 0,4308%`, frente al 2,6548% anterior. Veinte próximos giros sin ganancia neta tienen probabilidad `0,68^20 ≈ 0,04469%`, frente al 10,8564% anterior. Son probabilidades para un bloque concreto, no para encontrar una racha en cualquier punto de una sesión. Aumentar la frecuencia no garantiza premios cada cierto número de giros.

Las pruebas recorren todos los tickets, evalúan cada categoría con todas las apuestas y las 50 líneas objetivo con cada símbolo/conteo y variantes de paleta. Verifican las 84 combinaciones del bono, frecuencias de pago/devolución/ganancia neta, límites del protocolo y secuencia de 50 premios. La simulación no es certificación regulatoria, prueba independiente del RNG ni garantía de una sesión. Los escenarios forzados, `demo-v0`, `nv96-v1` y `nv96-v2` quedan fuera del modelo actual. Las rondas guardadas y los bonos pendientes mantienen su versión y sus importes originales.
