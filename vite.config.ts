import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/indian-rail': {
        target: 'https://api.api.sh',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/indian-rail/, '/indian-rail'),
      },
    },
  },
  preview: {
    proxy: {
      '/api/indian-rail': {
        target: 'https://api.api.sh',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/indian-rail/, '/indian-rail'),
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'firebase-core': ['firebase/app', 'firebase/auth'],
          'firebase-firestore': ['firebase/firestore'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
