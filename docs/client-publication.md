# Client publication

`npm run build` minifies production JavaScript with Terser, then runs the local BSD-licensed `javascript-obfuscator` on application-only chunks. Vendor and mixed vendor chunks keep standard minification. Development source remains readable for debugging and portfolio review. The final render hook runs after minification and before content hashes are finalized; normal ESM exports/imports, object properties, asset paths and protocol strings remain intact.

The conservative profile renames local identifiers. It disables string-array decoders, control-flow flattening, dead-code injection, debug protection, self-defending code and console suppression. It uses `browser-no-eval`; the deployed CSP remains unchanged. No runtime keys, domain locks or third-party obfuscation service are needed. Maps are explicitly disabled and the build rejects public `.map` assets and imports from private server, Netlify or local workspace modules. Server bundles are not processed by the client plugin.

## Why this profile

TypeScript types disappear during compilation; obfuscation runs on the emitted JavaScript. `renameProperties` and global renaming stay disabled to preserve PixiJS, DOM, manifest and network contracts. Stronger string decoding and control-flow transforms add runtime work and are unsuitable defaults for this mobile portfolio. Anti-debugger loops and self-defending checks can interfere with browser tools, support and hosting transforms. A strict CSP, server-side authorization, bounded validated messages and HttpOnly sessions remain separate controls.

The minifier retains class-expression names before obfuscation, preventing self-referencing factories from colliding with short imported aliases. A regression executes the complete minify/obfuscate/ESM-load path. This trades a small amount of compressed size for compatibility; it does not add a runtime decoder.

The free local tools are pinned in the lockfile. Version 4.1.1 of `javascript-obfuscator` was selected after auditing the available dependency trees; the newer candidate introduced advisories, and the selected tree reported zero known vulnerabilities during this change. Audit results are time-dependent, so dependency review remains necessary. No source code is sent to an online obfuscation service.

References: [obfuscator options and compatibility warnings](https://github.com/javascript-obfuscator/javascript-obfuscator/tree/4.1.1), [OWASP frontend security](https://cheatsheetseries.owasp.org/cheatsheets/Web_Frontend_Security_Cheat_Sheet.html), [Vite build options](https://vite.dev/config/build-options).

This adds a copying deterrent, not confidentiality or authorization. A browser must receive executable client code and can inspect it. Game rules, authentication and wallet authority remain on the server. Public GitHub source remains directly readable regardless of website obfuscation. Restricting source access requires a separate decision about repository visibility and reviewer access; this build does not change either.

Validate the production artifact, not only Vite development: load every game, open its rules, check both slot themes and narrow layouts, play rounds and check recovery. Compare compressed bundle sizes and measure on real target devices before enabling heavier transformations. Browser viewport checks do not establish performance on physical Android or iOS Safari devices.

## Download budget

The build caps the sum of gzip-compressed JavaScript chunks for the entire catalog, including PixiJS, at 350,000 bytes. Games still load their own scene dynamically; this sum is not an initial-page download figure and excludes artwork, audio, HTML and CSS. The first protected build is approximately 317 KB gzip versus 291 KB before this change: about 26 KB extra across all games. The profile introduces no string-decoding loop or additional frame/timer work. This is a measured file-size comparison, not a device frame-time guarantee.
