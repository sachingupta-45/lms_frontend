import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, every request to /api is forwarded to the Laravel backend.
// API_PROXY_TARGET is set by compose.yaml (http://host.docker.internal:8082);
// when running Vite directly on the host it falls back to http://localhost:8082.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const target = env.API_PROXY_TARGET || 'http://localhost:8082';

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/up': { target, changeOrigin: true }, // Laravel health check, shown on the login page
      },
    },
  };
});
