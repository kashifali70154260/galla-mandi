import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'NEXT_PUBLIC_GA_ID');
  return {
    plugins: [react()],
    // Expose only the requested public GA4 ID, never database or JWT secrets.
    define: { __GA_ID__: JSON.stringify(process.env.NEXT_PUBLIC_GA_ID || env.NEXT_PUBLIC_GA_ID || '') },
    server: { proxy: { '/api': 'http://localhost:5000' } },
  };
});
