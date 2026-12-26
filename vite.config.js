import { defineConfig } from 'vite';

const appVersion = process.env.GITHUB_SHA || Date.now().toString(36);

function emitVersionPlugin() {
  return {
    name: 'emit-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: appVersion }),
      });
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [emitVersionPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        main: 'index.html',
        sandbox: 'sandbox.html',
        uiSandbox: 'ui-sandbox.html',
      },
    },
  },
});
