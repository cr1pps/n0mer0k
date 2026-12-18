import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/n0mer0k/',
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: { target: 'es2020', sourcemap: false },
});
