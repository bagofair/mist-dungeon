import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const appVersion = process.env.GITHUB_SHA || Date.now().toString(36);
const base = process.env.VITE_BASE || '/';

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
  base,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    emitVersionPlugin(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-32x32.png'],
      manifest: {
        name: "Cursed Trail: Wylom's Domain",
        short_name: 'Cursed Trail',
        description:
          'Low-poly gothic top-down 3D action game focused on sword combat, swipe dash, and survival in the mist.',
        theme_color: '#120e0d',
        background_color: '#0a0909',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          {
            src: `${base}icons/pwa-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: `${base}icons/pwa-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: `${base}icons/pwa-maskable-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2,m4a,ktx2,wasm}'],
        globIgnores: ['**/sandbox.html', '**/ui-sandbox.html', '**/version.json'],
        ignoreURLParametersMatching: [/^v$/],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/version\.json$/, /sandbox\.html$/, /ui-sandbox\.html$/],
      },
    }),
  ],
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
