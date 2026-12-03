# Idiomas y preferencias

El menú de configuración junto a ♫ permite elegir Español o English, activar/silenciar audio y ajustar música y efectos por separado. Se conservan al recargar en el mismo navegador/origen. El idioma cambia sin recargar, sin reiniciar la música y sin alterar apuestas, rondas ni resultados.

La primera visita usa **English**, según `default` en el catálogo. Una preferencia guardada tiene prioridad, también durante la primera pantalla de carga.

## Idioma desde el primer texto visible

El build extrae únicamente los mensajes de arranque de los diccionarios registrados y los incluye en un módulo pequeño compartido. Home, los cinco juegos y el contenedor de integración leen la preferencia validada y aplican esos mensajes antes de mostrar el loader; no esperan a una descarga para cambiar del español al idioma elegido. El resto de la localización y los assets conserva su carga habitual. Si falla un recurso, los controles de error iniciales también mantienen el idioma elegido.

La extracción valida los mismos catálogos y diccionarios que el loader normal. Agregar otro idioma sigue requiriendo solo sus datos y un nuevo build. No se incluyen todos los diccionarios completos en el JavaScript inicial; el presupuesto de 350.000 bytes gzip sigue comprobándose durante el build.

## Agregar otro idioma sin cambiar TypeScript

1. Copiar `public/locales/en.json` a `public/locales/fr.json`, por ejemplo.
2. Cambiar `code` a `fr`, `label` a `Français`, `locale` a `fr` o una región válida como `fr-FR`, y conservar `version: 1`. Indicar `direction: "ltr"` o `"rtl"` según el idioma.
3. Traducir los valores de `messages`, conservando sus claves y parámetros entre llaves. Por ejemplo, `win.lineTitle` necesita `{index}` y `{count}`; el orden de las palabras puede cambiar libremente. Los textos son texto plano, nunca HTML ni JavaScript.
4. Agregar al array `languages` de `public/locales/index.json`:

   ```json
   { "code": "fr", "label": "Français", "path": "/locales/fr.json" }
   ```

5. Opcionalmente cambiar `default` en ese mismo catálogo. Se usa cuando todavía no hay preferencia de idioma o el código guardado ya no existe.
6. Ejecutar `npm test -- --maxWorkers=2` y `npm run build`; revisar textos largos, caracteres, teclado y layout del nuevo idioma. Los tests recorren el catálogo sin exigir que contenga exactamente dos idiomas. No hay un enum de idiomas en el código ni es necesario cambiar el motor.

La prueba automatizada de un tercer idioma usa datos de catálogo/diccionario de prueba; no se incluye una traducción francesa completa en la demo.

## Contrato y organización

`LocaleLoader` descubre el catálogo y carga únicamente JSON locales bajo `/locales/`, con timeout de 7 s y un límite de 200 000 caracteres por recurso. Valida versión, código, formato regional, mensajes requeridos y sus parámetros antes de activar. Un archivo ausente, incompleto o incompatible conserva el idioma anterior y muestra un error. Un idioma guardado que ya no está en el catálogo utiliza el predeterminado.

`Localizer` se inyecta explícitamente en UI, bono, información, escena y director de premios. Los importes siguen siendo enteros en unidades menores; `Intl.NumberFormat` cambia su presentación y las fechas usan la región elegida. Las traducciones estáticas se enlazan con `data-i18n`, `data-i18n-aria` y `data-i18n-title`; `localizeDom` solo usa `textContent` y atributos permitidos. Los valores externos nunca se insertan con innerHTML.

Los títulos de temas son marcas y conservan su nombre. Subtítulo, colección, bono y nombres de símbolos admiten mensajes `theme.<id>.<campo>` y `theme.<id>.symbol.<symbolId>`. Para un tema nuevo se agregan esas entradas a los diccionarios; si no existen, se utiliza el texto de su manifiesto. Las probabilidades y tablas de pago permanecen en el servidor. Los mensajes de error se traducen por código estable; un código desconocido muestra la indicación localizada de recuperación.

## Persistencia de audio e idioma

`PlayerPreferences` guarda únicamente datos cosméticos en la clave `slot.preferences` de localStorage:

```json
{
  "version": 1,
  "soundEnabled": true,
  "musicVolume": 0.3,
  "effectsVolume": 0.8,
  "language": "en"
}
```

Los volúmenes admiten 0–1, incluido silencio de cada canal. La preferencia de idioma puede ser null antes de elegir el predeterminado del catálogo. El adaptador valida el JSON al leer y escribir; datos dañados o incompatibles vuelven a audio silenciado, ambos niveles 100% y el idioma del catálogo. Almacenamiento bloqueado o cuota agotada generan un aviso de consola y permiten seguir jugando; en ese caso no se garantiza persistencia. La preferencia visual existente `slot.theme` se conserva por separado. Nunca se guardan tokens, cookies, saldo ni rondas en estas preferencias.

Restaurar `soundEnabled: true` recupera la intención del usuario y los controles, pero no crea AudioContext al cargar. La primera interacción de puntero/teclado lo desbloquea; tocar directamente ♫ permite silenciarlo antes. Un silencio guardado permanece silencioso tras cualquier interacción. El listener tiene cancelación y se retira tras activar o al destruir. Esto respeta las [restricciones de reproducción automática de Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices).
