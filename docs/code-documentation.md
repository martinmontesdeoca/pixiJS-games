# Comentarios de documentación en TypeScript y JavaScript

En C# suele usarse `/// <summary>`. En este proyecto se emplean comentarios `/** ... */`: TSDoc para contratos TypeScript y JSDoc para JavaScript. La primera frase es el resumen; no se escriben etiquetas XML ni hace falta `@summary`. El editor muestra este texto al inspeccionar el símbolo.

```ts
/**
 * Submits one wager and presents only its confirmed server result.
 *
 * @param betMinor - Stake in integer minor units.
 * @remarks Animation cancellation never cancels or refunds the wager.
 */
async shoot(betMinor: number): Promise<void>;
```

El ejemplo ilustra la sintaxis, no una firma nueva del protocolo. Los tipos ya están en TypeScript: no se repiten como `{number}` en `@param`. En archivos JavaScript sí pueden declararse tipos con JSDoc; `scripts/audio-instruments.mjs` muestra un ejemplo con unidades y parámetros.

## Criterio del proyecto

- Documentar puertos, contratos de persistencia, unidades, autoridad del servidor, reintentos, recuperación y propiedad/cancelación de recursos.
- Usar una frase breve para el propósito; `@param`, `@returns`, `@throws` y `@remarks` solo cuando aporten información que la firma no expresa.
- Explicar por qué existe una decisión. No repetir en prosa cada instrucción, ni comentar getters y delegaciones cuyo nombre ya es claro.
- Mantener nombres y comentarios de código en inglés; los textos de juego pasan por localización. La documentación explicativa puede estar en español.
- Mantener el comentario actualizado al cambiar el comportamiento. Un comentario no sustituye un validador, una prueba ni un contrato del servidor.

Se documentaron especialmente los puertos de juego/persistencia, los controladores de rondas, la política HTTP y el ciclo de vida WebSocket. No se añadieron comentarios mecánicos a todos los métodos privados.

## Documentar una funcionalidad completa

TSDoc/JSDoc explica contratos y motivos cerca del código. El [flujo de desarrollo](feature-development.md) registra además problema, criterios de aceptación, alternativas, implementación, fallos y evidencia de validación. Los [casos de funcionalidades](features/README.md) muestran esa estructura aplicada al bono, recuperación y carga/idioma. No duplicar todo el protocolo en comentarios ni presentar estudios retrospectivos como especificaciones históricas previas.

Referencias: [TSDoc: resumen y remarks](https://tsdoc.org/pages/tags/remarks/), [TypeScript: JSDoc](https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html).
