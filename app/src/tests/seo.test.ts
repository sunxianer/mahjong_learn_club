import { describe, expect, it } from 'vitest';
import { prerenderRoutes, render } from '../entry-server';
import { YAKU } from '../data/yaku';
import { metaForPath, routePaths } from '../seo/meta';

describe('metaForPath', () => {
  it('每条番种详情都有独立 title / description', () => {
    for (const y of YAKU) {
      const m = metaForPath(`/yaku/${y.id}`);
      expect(m.title, y.id).toContain(y.nameZh);
      expect(m.description.length).toBeGreaterThan(10);
    }
  });

  it('固定页面与容错', () => {
    expect(metaForPath('/').title).toContain('日麻学习社');
    expect(metaForPath('/yaku/').title).toContain('番种图鉴');
    expect(metaForPath('/calculator').description).toContain('符');
    expect(metaForPath('/practice').title).toContain('练习');
    expect(metaForPath('/settings').title).toContain('规则设置');
    expect(metaForPath('/yaku/not-exist').title).toContain('没有这条番种');
    expect(metaForPath('/whatever').title).toContain('没有这个页面');
  });
});

describe('entry-server 预渲染', () => {
  it('路由清单覆盖全部页面且不重复', () => {
    const routes = prerenderRoutes();
    expect(routes).toContain('/');
    expect(routes).toContain('/yaku');
    expect(routes).toContain('/calculator');
    expect(routes).toContain('/practice');
    expect(routes).toContain('/settings');
    expect(routes).toContain('/tables');
    for (const y of YAKU) expect(routes, y.id).toContain(`/yaku/${y.id}`);
    expect(new Set(routes).size).toBe(routes.length);
    expect(routePaths()).toEqual(routes);
    expect(routes.length).toBe(YAKU.length + 6);
  });

  it('每个路由都能渲染出带内容的 HTML', () => {
    for (const r of prerenderRoutes()) {
      const out = render(r);
      expect(out.title.length, r).toBeGreaterThan(5);
      expect(out.description.length, r).toBeGreaterThan(10);
      expect(out.html.length, r).toBeGreaterThan(500);
    }
  });

  it('番种详情 HTML 有该番种内容与独立标题', () => {
    const out = render('/yaku/pinfu');
    expect(out.html).toContain('平和');
    expect(out.title).toContain('平和');
    expect(out.html).toContain('手牌');
  });

  it('设置 / 计算器 / 练习都能预渲染', () => {
    expect(render('/settings').html).toContain('规则设置');
    expect(render('/calculator').html).toContain('牌盘');
    expect(render('/practice').html).toContain('开始出题');
  });
});
