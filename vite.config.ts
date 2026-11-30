import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The evaluator supplies VITE_API_BASE_URL, REACT_APP_API_BASE_URL and
// API_BASE_URL; any of them (shell env or .env file) configures the API origin.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const apiBase = (
    env.VITE_API_BASE_URL || env.API_BASE_URL || env.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000'
  ).replace(/\/+$/, '');
  const server = {
    host: env.HOST || '127.0.0.1',
    port: Number(env.PORT) || 5173,
    strictPort: true,
  };
  return {
    plugins: [react()],
    define: { __API_BASE_URL__: JSON.stringify(apiBase) },
    server,
    preview: server,
  };
});
