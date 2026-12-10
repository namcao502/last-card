import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { securityHeaders } from './src/security-headers';

// 127.0.0.1 keeps the app same-site with the Auth emulator (127.0.0.1:9099) for the popup sign-in.
const serverOptions = { host: '127.0.0.1', port: 3000, headers: securityHeaders };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  server: serverOptions,
  preview: serverOptions,
});
