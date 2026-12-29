import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1', // 이 컴퓨터에서만 접속. Docker는 Dockerfile의 CMD가 --host로 연다
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000', // 로컬 FastAPI 서버 주소
        changeOrigin: true
        // rewrite 옵션 제거: /api/v1/... 경로가 그대로 전달됨
      },
    },
  },
});
