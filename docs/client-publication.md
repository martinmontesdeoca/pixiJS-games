# Client publication

`npm run build` minifies production JavaScript with Terser, then runs the local BSD-licensed `javascript-obfuscator` on application-only chunks. PixiJS and other dependencies have separate vendor chunks with standard minification, so the application entry is also covered. Development source remains readable for debugging and portfolio review. The final render hook runs after minification and before content hashes are finalized; ESM boundaries, object properties and the runtime values of asset paths and protocol strings remain intact.

The conservative profile renames local identifiers and emits application string literals using JavaScript character escapes. The parser resolves these escapes; no per-access string decoder is introduced. Bundler placeholders and relative module references are reserved so final dependency hashing and preload rewriting remain valid. It disables string-array decoders, control-flow flattening, dead-code injection, debug protection, self-defending code and console suppression. It uses `browser-no-eval`; the deployed CSP remains unchanged. No runtime keys, domain locks or third-party obfuscation service are needed. Maps are explicitly disabled and the build rejects public `.map` assets and imports from private server, Netlify or local workspace modules. Server bundles are not processed by the client plugin.

## Why this profile

TypeScript types disappear during compilation; obfuscation runs on the emitted JavaScript. `renameProperties` and global renaming stay disabled to preserve PixiJS, DOM, manifest and network contracts. Stronger string decoding and control-flow transforms add runtime work and are unsuitable defaults for this mobile portfolio. Anti-debugger loops and self-defending checks can interfere with browser tools, support and hosting transforms. A strict CSP, server-side authorization, bounded validated messages and HttpOnly sessions remain separate controls.

The minifier retains class-expression names before obfuscation, preventing self-referencing factories from colliding with short imported aliases. A regression executes the complete minify/obfuscate/ESM-load path. This trades a small amount of compressed size for compatibility; it does not add a runtime decoder.

The free local tools are pinned in the lockfile. Version 4.1.1 of `javascript-obfuscator` was selected after auditing the available dependency trees; the newer candidate introduced advisories, and the selected tree reported zero known vulnerabilities during this change. Audit results are time-dependent, so dependency review remains necessary. No source code is sent to an online obfuscation service.

References: [obfuscator options and compatibility warnings](https://github.com/javascript-obfuscator/javascript-obfuscator/tree/4.1.1), [OWASP frontend security](https://cheatsheetseries.owasp.org/cheatsheets/Web_Frontend_Security_Cheat_Sheet.html), [Vite build options](https://vite.dev/config/build-options).

This adds a copying deterrent, not confidentiality or authorization. A browser must receive executable client code and can inspect it. Game rules, authentication and wallet authority remain on the server. Public GitHub source remains directly readable regardless of website obfuscation. Restricting source access requires a separate decision about repository visibility and reviewer access; this build does not change either.

Character escaping is easily reversible, not encryption. UI translations, network requests and vendor diagnostics remain observable. Property names stay readable to preserve external contracts. This profile intentionally avoids renaming those properties or encoding libraries simply to remove every descriptive word.

Validate the production artifact, not only Vite development: load every game, open its rules, check both slot themes and narrow layouts, play rounds and check recovery. Compare compressed bundle sizes and measure on real target devices before enabling heavier transformations. Browser viewport checks do not establish performance on physical Android or iOS Safari devices.

## Download budget

The build caps the sum of gzip-compressed JavaScript chunks for the entire catalog, including PixiJS, at 350,000 bytes. Games still load their own scene dynamically; this sum is not an initial-page download figure and excludes artwork, audio, HTML and CSS. Enabling escaped literals and separating dependencies measured 336,664 bytes gzip versus 315,313 bytes immediately before that change: 21,351 extra bytes across all games. Raw JavaScript also grows, so parsing cost remains a consideration even without a runtime decoder. The profile introduces no string-decoding loop or additional frame/timer work. This is a measured file-size comparison, not a device frame-time guarantee.
