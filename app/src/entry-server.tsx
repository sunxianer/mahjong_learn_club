import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';
import { metaForPath, routePaths } from './seo/meta';
import { BASE_PATH, ROUTER_BASENAME } from './base';

/**
 * 预渲染入口：由 scripts/prerender.mjs 在构建后调用（只跑在 Node 里，不进客户端包）。
 * 与客户端共用 AppRoutes + MemoryRouter，保证首屏 HTML 与切换后内容一致。
 */
export function prerenderRoutes(): string[] {
  return routePaths();
}

export function render(path: string): { html: string; title: string; description: string } {
  // 带 basename 的 MemoryRouter 需要 entry 也包含站点前缀（子路径部署时如 /仓库名/yaku/pinfu）
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const entry = normalized === '/' ? `${BASE_PATH}/` : `${BASE_PATH}${normalized}`;
  const html = renderToString(
    <MemoryRouter basename={ROUTER_BASENAME} initialEntries={[entry]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  const meta = metaForPath(path);
  return { html, title: meta.title, description: meta.description };
}
