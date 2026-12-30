import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './index.css';
import App from './App';

const el = document.getElementById('root');
if (!el) throw new Error('找不到 #root 挂载点');

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// 预渲染产物（dist/<route>/index.html）里有真实元素就 hydrate，否则客户端渲染。
// /calculator 带 ?hand= 等预填参数时首屏依赖 URL，直接客户端渲染，避免水合不一致。
const hasPrerendered = el.firstElementChild !== null;
const queryPrefilled = window.location.pathname.startsWith('/calculator') && window.location.search !== '';
if (hasPrerendered && !queryPrefilled) {
  hydrateRoot(el, app);
} else {
  createRoot(el).render(app);
}
