import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  base: './',
  plugins: [VitePWA({
    registerType: 'prompt', injectRegister: null,
    includeAssets: ['favicon.svg','apple-touch-icon.png'],
    manifest: {
      id: './', name: 'Hyrox Head Judge Penalty', short_name: 'HJ Penalty',
      description: 'Acquisizione identificativi e penalità', lang: 'it',
      start_url: './', scope: './', display: 'standalone',
      background_color: '#101010', theme_color: '#101010',
      icons: [
        {src:'icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
        {src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
        {src:'icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
      ]
    },
    workbox: {globPatterns:['**/*.{js,css,html,png,svg,ico,woff2,wasm,gz}'], maximumFileSizeToCacheInBytes: 32*1024*1024, navigateFallback:'index.html', cleanupOutdatedCaches:true, skipWaiting:false, clientsClaim:true}
  })],
  preview: {host:'127.0.0.1', port:4173, strictPort:true,
    allowedHosts: (process.env.SCAN_SEND_HOST || '').split(',').map(s=>s.trim()).filter(Boolean)}
})
