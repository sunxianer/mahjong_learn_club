import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Home } from '../pages/Home';
import { YakuList } from '../pages/YakuList';
import { YakuDetail } from '../pages/YakuDetail';
import { Calculator } from '../pages/Calculator';
import { Practice } from '../pages/Practice';
import { Tables } from '../pages/Tables';
import { YAKU } from '../data/yaku';

function render(node: ReactNode, path = '/'): string {
  return renderToString(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);
}

describe('页面冒烟（SSR 渲染不抛错）', () => {
  it('首页渲染 37 张牌（34 种 + 3 张赤 5）', () => {
    const html = render(<Home />);
    const count = html.split('viewBox="0 0 40 56"').length - 1;
    expect(count).toBe(37);
    expect(html).toContain('番种图鉴');
  });

  it('图鉴列表渲染全部卡片', () => {
    const html = render(<YakuList />);
    for (const y of YAKU) {
      expect(html).toContain(y.nameZh.replace(/&/g, '&amp;'));
    }
  });

  it('每条番种的详情页都能渲染', () => {
    for (const y of YAKU) {
      const html = render(
        <Routes>
          <Route path="/yaku/:id" element={<YakuDetail />} />
        </Routes>,
        `/yaku/${y.id}`,
      );
      expect(html, y.id).toContain(y.nameZh);
    }
  });

  it('未知番种 id 给出提示而不是崩溃', () => {
    const html = render(
      <Routes>
        <Route path="/yaku/:id" element={<YakuDetail />} />
      </Routes>,
      '/yaku/not-exist',
    );
    expect(html).toContain('没有这条番种');
  });

  it('计算器与练习页能渲染', () => {
    const calc = render(<Calculator />);
    expect(calc).toContain('牌盘');
    expect(calc).toContain('副露');
    // 默认未立直：里宝牌指示牌存在但处于禁用提示态
    expect(calc).toContain('里宝牌指示牌');
    expect(calc).toContain('仅立直');
    expect(render(<Practice />)).toContain('判番');
  });

  it('符点速查页能渲染（规则 + 点数表）', () => {
    const html = render(<Tables />);
    expect(html).toContain('符数计算规则');
    expect(html).toContain('点数速查表');
    expect(html).toContain('亲家（庄家）点数表');
    expect(html).toContain('子家（闲家）点数表');
    expect(html).toContain('满贯以上');
    // 抽一格：子家 1 番 30 符 荣和 1000、自摸 300/500
    expect(html).toContain('300/500');
  });

  it('符点速查页能渲染（规则 + 点数表）', () => {
    const html = render(<Tables />);
    expect(html).toContain('符数计算规则');
    expect(html).toContain('点数速查表');
    expect(html).toContain('亲家（庄家）点数表');
    expect(html).toContain('子家（闲家）点数表');
    expect(html).toContain('满贯以上');
    // 抽一格：子家 1 番 30 符 荣和 1000、自摸 300/500
    expect(html).toContain('300/500');
  });
});
