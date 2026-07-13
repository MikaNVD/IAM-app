import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../approuter/resources',
    emptyOutDir: true
  },
  server: {
    proxy: {
      '/odata': {
        target: 'http://localhost:4004',
        changeOrigin: true
      }
    }
  }
});