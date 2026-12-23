import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BUILD_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/justanother-potato-lookbook/' : '/',
  plugins: [react()],
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
}));
