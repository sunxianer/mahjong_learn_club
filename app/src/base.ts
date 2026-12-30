/**
 * 站点根路径工具（支持部署在子路径，例如 GitHub Pages 项目仓库 `/仓库名/`）。
 * Vite 构建时由配置里的 base 注入到 import.meta.env.BASE_URL；本地开发默认为 `/`。
 */

const rawBase = import.meta.env.BASE_URL || '/';

/** 不带末尾斜杠的前缀：根部署为 ''，子路径部署为 '/仓库名' */
export const BASE_PATH = rawBase.replace(/\/+$/, '');

/** React Router 的 basename：根部署用 '/'，子路径部署用 '/仓库名' */
export const ROUTER_BASENAME = BASE_PATH || '/';

/**
 * 把路由路径拼成带站点前缀、末尾带斜杠的站内绝对路径（canonical 与预渲染用同一套规则）：
 * 根部署 `/yaku/pinfu` → `/yaku/pinfu/`；子路径部署 → `/仓库名/yaku/pinfu/`；`/` → `/` 或 `/仓库名/`。
 */
export function withBase(pathname: string): string {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const trimmed = path !== '/' && path.endsWith('/') ? path.slice(0, -1) : path;
  if (trimmed === '/') return `${BASE_PATH}/`;
  return `${BASE_PATH}${trimmed}/`;
}
