import { useEffect } from 'react';
import { BrowserRouter, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from './pages/Home';
import { YakuList } from './pages/YakuList';
import { YakuDetail } from './pages/YakuDetail';
import { Calculator } from './pages/Calculator';
import { Practice } from './pages/Practice';
import { Settings } from './pages/Settings';
import { Tables } from './pages/Tables';
import { metaForPath } from './seo/meta';
import { loadStoredRules } from './state/rulePrefs';
import { ROUTER_BASENAME, withBase } from './base';

const NAV = [
  { to: '/', label: '首页', end: true },
  { to: '/yaku', label: '番种图鉴' },
  { to: '/tables', label: '符点速查' },
  { to: '/calculator', label: '点数计算' },
  { to: '/practice', label: '练习' },
  { to: '/settings', label: '设置' },
];

/** 客户端路由切换时同步 title / description / canonical（首屏由预渲染写入，这里接管后续跳转） */
function SeoWatcher() {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = metaForPath(pathname);
    document.title = meta.title;
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) {
      desc = document.createElement('meta');
      desc.setAttribute('name', 'description');
      document.head.appendChild(desc);
    }
    desc.setAttribute('content', meta.description);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      const href = canonical.getAttribute('href') ?? '';
      try {
        const origin = new URL(href).origin;
        canonical.setAttribute('href', `${origin}${withBase(pathname)}`);
      } catch {
        /* 没有绝对地址就算了（本地开发） */
      }
    }
  }, [pathname]);
  return null;
}

function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <SeoWatcher />
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#faf9f6]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <NavLink to="/" className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tracking-tight text-stone-900">日麻学习社</span>
            <span className="hidden text-[13px] text-stone-400 sm:inline">规则以雀魂为准</span>
          </NavLink>
          <nav className="flex items-center gap-1.5 text-[15px]">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-4 py-2 transition-colors',
                    isActive ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-200/60 hover:text-stone-900',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-6 py-6 text-[13px] text-stone-400">
          <span>本地工具 · 纯前端 · 规则口径见计划文档 §3</span>
          <span>牌面为自绘 SVG</span>
        </div>
      </footer>
    </div>
  );
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-sm text-stone-500">没有这个页面。</p>
      <NavLink to="/" className="mt-4 inline-block text-sm text-jade hover:underline">
        回到首页
      </NavLink>
    </div>
  );
}

/** 路由表本体：客户端（BrowserRouter）与预渲染（MemoryRouter）共用 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/yaku" element={<YakuList />} />
        <Route path="/yaku/:id" element={<YakuDetail />} />
        <Route path="/calculator" element={<Calculator />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/tables" element={<Tables />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  // 水合完成后再读本机保存的规则开关，避免首屏 HTML 与客户端状态不一致
  useEffect(() => {
    loadStoredRules();
  }, []);

  return (
    <BrowserRouter basename={ROUTER_BASENAME}>
      <AppRoutes />
    </BrowserRouter>
  );
}
