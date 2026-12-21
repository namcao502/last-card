import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { securityHeaders } from './src/security-headers';

// 127.0.0.1 keeps the app same-site with the Auth emulator (127.0.0.1:9099) for the popup sign-in.
// /api (HTTP + room WebSocket) goes to `wrangler dev`.
const proxy = { '/api': { target: 'http://127.0.0.1:8787', ws: true } };
const serverOptions = { host: '127.0.0.1', port: 3000, headers: securityHeaders, proxy };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: 'env', // .env.production, .env.local(.example)
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: serverOptions,
  preview: serverOptions,
});
