import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:5055',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: [
      '@mediapipe/face_detection',
      '@mediapipe/hands',
      '@mediapipe/camera_utils',
    ],
  },
  server: {
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
  },
});
