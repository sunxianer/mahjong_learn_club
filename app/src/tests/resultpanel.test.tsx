import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { ResultPanel } from '../pages/Calculator';
import { calculate } from '../engine/score';
import { parse } from '../engine/tiles';
import type { HandInput, Meld } from '../engine/types';

/** 截图里的那一手：666s 111z 33z + 碰白 + 碰中，西家自摸，东场 */
function sample(extra: Partial<HandInput> = {}): HandInput {
  const melds: Meld[] = [
    { kind: 'pon', tiles: parse('555z') },
    { kind: 'pon', tiles: parse('777z') },
  ];
  return {
    concealed: parse('666s111z33z'),
    melds,
    winTile: parse('6s')[0]!,
    winType: 'tsumo',
    seatWind: 2,
    roundWind: 0,
    ...extra,
  };
}

/** SSR 会插入 <!-- --> 注释，先去掉再断言文案 */
function ssr(props: Parameters<typeof ResultPanel>[0]): string {
  return renderToString(createElement(ResultPanel, props)).replace(/<!-- -->/g, '');
}

describe('ResultPanel 点数展示', () => {
  it('闲家自摸 7 番 50 符 = 跳满 12,000 点（庄家 6000 / 闲家各 3000）', () => {
    const r = calculate(sample());
    expect(r.yaku.map((y) => y.id).sort()).toEqual(
      ['honitsu', 'toitoi', 'yakuhai-bakaze', 'yakuhai-sangen', 'yakuhai-sangen'].sort(),
    );
    expect(r.hanTotal).toBe(7);
    expect(r.fuTotal).toBe(50);
    expect(r.fuItems.map((f) => f.label)).toContain('雀头·自风');
    expect(r.limit).toBe('haneman');
    expect(r.payment.total).toBe(12000);
    // 自己坐西家（seat 2），所以分摊列出 0 庄家 / 1 闲家 / 3 闲家
    expect(r.payment.perPlayer).toEqual([
      { seat: 0, amount: 6000 },
      { seat: 1, amount: 3000 },
      { seat: 3, amount: 3000 },
    ]);
  });

  it('没有本场时大数字就是牌型点数 12,000', () => {
    const r = calculate(sample());
    const html = ssr({
      result: r,
      dealer: false,
      missing: 0,
      need: 8,
      hasWin: true,
      honba: 0,
      sticks: 0,
    });
    expect(html).toContain('12,000');
    expect(html).not.toContain('实收');
  });

  it('1 本场时：大数字仍是牌型 12,000，另列本场 +300 与实收 12,300', () => {
    const r = calculate(sample({ honba: 1 }));
    expect(r.payment.total).toBe(12300);
    expect(r.payment.perPlayer).toEqual([
      { seat: 0, amount: 6100 },
      { seat: 1, amount: 3100 },
      { seat: 3, amount: 3100 },
    ]);
    const html = ssr({
      result: r,
      dealer: false,
      missing: 0,
      need: 8,
      hasWin: true,
      honba: 1,
      sticks: 0,
    });
    // 大数字为牌型点数
    expect(html).toContain('>12,000<');
    // 分摊按牌型显示（不含本场）
    expect(html).toContain('庄家 6000');
    expect(html).toContain('闲家 3000');
    // 本场与实收单列
    expect(html).toContain('本场 1 本 +300');
    expect(html).toContain('实收 12,300');
  });

  it('供托只影响实收，不计入牌型点数', () => {
    const r = calculate(sample({ honba: 1, riichiSticks: 2 }));
    expect(r.payment.total).toBe(14300);
    const html = ssr({
      result: r,
      dealer: false,
      missing: 0,
      need: 8,
      hasWin: true,
      honba: 1,
      sticks: 2,
    });
    expect(html).toContain('>12,000<');
    expect(html).toContain('供托 2 根 +2000');
    expect(html).toContain('实收 14,300');
  });
});
