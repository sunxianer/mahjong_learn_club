/**
 * 构建后预渲染：把每个路由渲染成独立 HTML，写入 dist/<path>/index.html，
 * 并生成 404.html、sitemap.xml、robots.txt。
 *
 * 用法（package.json 的 build 已串好）：
 *   vite build                                   # 客户端包 → dist
 *   vite build --ssr src/entry-server.tsx --outDir dist-ssr   # 预渲染入口
 *   node scripts/prerender.mjs                   # 本脚本
 *
 * 上线前建议设置环境变量 SITE_URL（如 https://example.com），
 * 用来生成 canonical 与 sitemap 的绝对地址；不设则用占位域名并打印警告。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const distDir = path.join(root, 'dist');
const templatePath = path.join(distDir, 'index.html');
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js');

if (!fs.existsSync(templatePath)) {
  console.error('[prerender] 找不到 dist/index.html，请先跑 vite build');
  process.exit(1);
}
if (!fs.existsSync(ssrEntry)) {
  console.error('[prerender] 找不到 dist-ssr/entry-server.js，请先跑 vite build --ssr src/entry-server.tsx --outDir dist-ssr');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');
const { render, prerenderRoutes } = await import(pathToFileURL(ssrEntry).href);
const routes = prerenderRoutes();

const fallbackSite = 'https://majsoul-learn-club.example.com';
// SITE_URL 只填域名（origin）；子路径前缀由 BASE_PATH 决定（GitHub Pages 项目仓库 = /仓库名/）
const siteUrl = (process.env.SITE_URL || fallbackSite).replace(/\/+$/, '');
if (!process.env.SITE_URL) {
  console.warn(`[prerender] 未设置 SITE_URL，canonical / sitemap 使用占位域名 ${fallbackSite}；上线前请带 SITE_URL 重新构建。`);
}

/** 与 vite.config.ts 的 normalizeBase 同一规则：`/` 或 `/仓库名/` */
const basePath = (() => {
  const raw = (process.env.BASE_PATH ?? '').trim();
  if (raw === '' || raw === '/') return '/';
  const lead = raw.startsWith('/') ? raw : `/${raw}`;
  return lead.endsWith('/') ? lead : `${lead}/`;
})();

const today = new Date().toISOString().slice(0, 10);

const escHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function absoluteUrl(route) {
  return `${siteUrl}${basePath}${route === '/' ? '' : `${route.replace(/^\//, '')}/`}`;
}

function pageHtml(route, { html, title, description }) {
  const canonical = route ? `<link rel="canonical" href="${escHtml(absoluteUrl(route))}" />\n  </head>` : '</head>';
  return template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${escHtml(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escHtml(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${escHtml(description)}$2`)
    .replace('</head>', canonical)
    .replace('<!--app-html-->', html);
}

function writeFile(rel, content) {
  const file = path.join(distDir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

let count = 0;
for (const route of routes) {
  const rendered = render(route);
  const html = pageHtml(route, rendered);
  const rel = route === '/' ? 'index.html' : path.join(route.replace(/^\//, ''), 'index.html');
  writeFile(rel, html);
  count++;
  console.log(`[prerender] ${route} → dist/${rel.replace(/\\/g, '/')}  (${(html.length / 1024).toFixed(1)} KB)`);
}

// 404 兜底页（静态主机找不到路径时返回它；同时客户端仍能正常跳到「没有这个页面」）
const notFound = render('/__not_found__');
writeFile('404.html', pageHtml(null, notFound));

// sitemap.xml + robots.txt
const priority = (route) => (route === '/' ? '1.0' : route.startsWith('/yaku/') ? '0.6' : route === '/yaku' ? '0.9' : '0.7');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) =>
      `  <url><loc>${escHtml(absoluteUrl(r))}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${priority(r)}</priority></url>`,
  )
  .join('\n')}
</urlset>
`;
writeFile('sitemap.xml', sitemap);
writeFile('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}${basePath}sitemap.xml\n`);

console.log(
  `[prerender] 完成：${count} 个页面 + 404.html + sitemap.xml + robots.txt（站点根：${siteUrl}${basePath}）`,
);
