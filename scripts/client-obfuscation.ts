import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import JavaScriptObfuscator from 'javascript-obfuscator';
import type { Plugin } from 'vite';
import type { MinifyOptions } from 'terser';

// Class-expression names own their self references; keep them distinct from imported aliases.
export const CLIENT_MINIFIER_OPTIONS = { keep_classnames: true } satisfies MinifyOptions;
export const CLIENT_GZIP_BUDGET_BYTES = 350_000;

export function assertClientModuleBoundary(moduleIds: readonly string[]): void {
  for (const id of moduleIds) {
    const path = id.replaceAll('\\', '/');
    if (!path.includes('/node_modules/') && /\/(server|netlify|\.runtime)\//.test(path))
      throw new Error('A private server or workspace module entered the public client');
  }
}

/** Only application chunks; vendor code stays on its existing minification path. */
export function isApplicationChunk(moduleIds: readonly string[]): boolean {
  const paths = moduleIds.map((id) => id.replaceAll('\\', '/'));
  return paths.some((id) => /\/(src|shared)\//.test(id) && !id.includes('/node_modules/')) &&
    !paths.some((id) => id.includes('/node_modules/'));
}

export function obfuscateClientChunk(code: string, name: string): string {
  const prefix = `v${createHash('sha256').update(name).digest('hex').slice(0, 8)}_`;
  return JavaScriptObfuscator.obfuscate(code, {
    target: 'browser-no-eval', compact: true, seed: 96, identifiersPrefix: prefix,
    identifierNamesGenerator: 'hexadecimal', ignoreImports: true,
    // Vite/Rolldown replace these placeholders after renderChunk. Keep their spelling intact.
    reservedStrings: ['__VITE_', '!~\\{', '^\\.{1,2}/.*\\.(?:js|css)$'],
    renameGlobals: false, renameProperties: false, sourceMap: false,
    controlFlowFlattening: false, deadCodeInjection: false, debugProtection: false,
    disableConsoleOutput: false, selfDefending: false, simplify: false,
    stringArray: false, splitStrings: false, numbersToExpressions: false,
    // Hide literal spelling with parser-native escapes, without a per-access decoder.
    transformObjectKeys: false, unicodeEscapeSequence: true,
  }).getObfuscatedCode();
}

/** The render hook keeps content hashes correct and preserves ESM boundaries. */
export function clientObfuscation(): Plugin {
  return {
    name: 'obfuscate-application-client', apply: 'build', enforce: 'post',
    renderChunk: {
      order: 'post',
      handler(code, chunk) {
        if (!isApplicationChunk(chunk.moduleIds)) return null;
        return { code: obfuscateClientChunk(code, chunk.name), map: null };
      },
    },
    generateBundle(_options, bundle) {
      let gzipBytes = 0;
      for (const output of Object.values(bundle)) {
        if (output.fileName.endsWith('.map')) this.error('Public source maps are disabled');
        if (output.type === 'chunk') {
          assertClientModuleBoundary(output.moduleIds);
          gzipBytes += gzipSync(output.code).byteLength;
        }
      }
      if (gzipBytes > CLIENT_GZIP_BUDGET_BYTES) this.error(`Client JavaScript exceeds its gzip budget: ${gzipBytes}/${CLIENT_GZIP_BUDGET_BYTES} bytes`);
    },
  };
}
