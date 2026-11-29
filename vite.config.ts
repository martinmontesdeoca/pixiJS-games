import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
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
    rollupOptions: { output: { manualChunks: (id) => id.includes('/pixi.js/') ? 'pixi' : undefined } },
  },
});
