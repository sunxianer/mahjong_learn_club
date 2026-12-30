import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * 站点根路径：根部署（自有域名 / `<用户>.github.io` 仓库）用 `/`；
 * GitHub Pages 普通项目仓库构建时由 BASE_PATH=/仓库名/ 指定子路径。
 */
function normalizeBase(raw: string | undefined): string {
  const v = (raw ?? '').trim();
  if (v === '' || v === '/') return '/';
  const withLead = v.startsWith('/') ? v : `/${v}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

export default defineConfig(({ mode }) => {
  // loadEnv 会把 process.env 里 BASE_ 前缀的变量一并读进来（不需要在配置里直接引用 process）
  const env = loadEnv(mode, '.', 'BASE_');
  return {
    base: normalizeBase(env.BASE_PATH),
    plugins: [react(), tailwindcss()],
    server: { port: 5173, strictPort: false },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'node',
    },
  };
});
