import { defineConfig } from 'vite';
import { clientObfuscation, CLIENT_MINIFIER_OPTIONS } from './scripts/client-obfuscation.ts';
import { startupLocales } from './scripts/startup-locales.ts';

export default defineConfig({
  plugins: [startupLocales(), { name: 'embedded-development-document', configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      if (request.url?.split('?')[0] === '/embedded/') request.url = request.url.replace('/embedded/', '/index.html');
      next();
    });
  } }, clientObfuscation(), {
    name: 'exclude-restricted-animation-runtime',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk' && Object.keys(output.modules).some((id) => /\/src\/evaluation\/|\/@esotericsoftware\//.test(id.replaceAll('\\', '/'))))
          this.error('This demo must not include the removed Spine runtime');
      }
    },
  }],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001', '/realtime': { target: 'ws://127.0.0.1:3001', ws: true } },
  },
  build: {
    target: 'es2022',
    minify: 'terser',
    terserOptions: CLIENT_MINIFIER_OPTIONS,
    sourcemap: false,
    rollupOptions: { input: { game: 'index.html', integration: 'integration/index.html' }, output: { manualChunks: (id) => {
      const path = id.replaceAll('\\', '/');
      return path.includes('/pixi.js/') ? 'pixi' : path.includes('/node_modules/') ? 'vendor' : undefined;
    } } },
  },
});
