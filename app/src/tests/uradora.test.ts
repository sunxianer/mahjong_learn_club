import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calculate } from '../engine/score';
import { parse } from '../engine/tiles';
import type { HandInput, Meld, MeldType, Situation, Wind } from '../engine/types';
import { ResultPanel } from '../pages/Calculator';

/** 断幺九 + 平和 + 门清自摸的 14 张手牌（含 4m 一张、4s 一张，方便测指示牌） */
function baseHand(o: {
  hand?: string;
  win?: string;
  tsumo?: boolean;
  melds?: [MeldType, string][];
  seat?: Wind;
  sit?: Situation;
  dora?: string;
  ura?: string;
}): HandInput {
  const winTile = parse(o.win ?? '2s')[0]!;
  const input: HandInput = {
    concealed: [...parse(o.hand ?? '234m 456p 678s 234s 2s'), winTile],
    melds: (o.melds ?? []).map(([k, s]): Meld => ({ kind: k, tiles: parse(s) })),
    winTile,
    winType: o.tsumo === false ? 'ron' : 'tsumo',
    seatWind: o.seat ?? 1,
    roundWind: 0,
  };
  if (o.sit) input.situation = o.sit;
  if (o.dora) input.doraIndicators = parse(o.dora);
  if (o.ura) input.uraDoraIndicators = parse(o.ura);
  return input;
}

const ids = (r: ReturnType<typeof calculate>) => r.yaku.map((y) => y.id);

describe('里宝牌', () => {
  it('未立直时里宝牌不计，给出提示', () => {
    // 3m 指示牌 → 宝牌 4m，手牌里有 4m；但没立直
    const r = calculate(baseHand({ ura: '3m' }));
    expect(ids(r)).not.toContain('ura-dora');
    expect(r.hanTotal).toBe(3); // 平和 + 断幺九 + 门清自摸
    expect(r.warnings.join('｜')).toContain('已忽略里宝牌指示牌');
  });

  it('立直时表宝牌与里宝牌分开计（各 1 番）', () => {
    const r = calculate(baseHand({ sit: { riichi: true }, dora: '3m', ura: '3m' }));
    const dora = r.yaku.find((y) => y.id === 'dora');
    const ura = r.yaku.find((y) => y.id === 'ura-dora');
    expect(dora).toMatchObject({ nameZh: '宝牌', han: 1 });
    expect(ura).toMatchObject({ nameZh: '里宝牌', han: 1 });
    expect(r.hanTotal).toBe(6); // 4 + 表 1 + 里 1
    expect(r.warnings).toEqual([]);
  });

  it('赤宝牌、表宝牌、里宝牌三者各自成行', () => {
    // 406p = 4p 赤5p 6p；3s 指示牌 → 4s（234s 里有 4s）
    const r = calculate(
      baseHand({ hand: '234m 406p 678s 234s 2s', sit: { riichi: true }, dora: '3m', ura: '3s' }),
    );
    const entries = r.yaku.filter((y) => y.id === 'dora' || y.id === 'ura-dora' || y.id === 'aka-dora');
    expect(entries.map((y) => [y.id, y.nameZh, y.han])).toEqual([
      ['dora', '宝牌', 1],
      ['ura-dora', '里宝牌', 1],
      ['aka-dora', '赤宝牌', 1],
    ]);
    expect(r.hanTotal).toBe(7); // 平和+断幺+自摸+立直 = 4，加 3 张宝牌
  });

  it('两立直同样计入里宝牌', () => {
    const r = calculate(baseHand({ sit: { doubleRiichi: true }, ura: '3m' }));
    expect(ids(r)).toContain('double-riichi');
    expect(r.yaku.find((y) => y.id === 'ura-dora')?.han).toBe(1);
    expect(r.warnings).toEqual([]);
  });

  it('副露手不成立立直：立直与里宝牌一起被忽略', () => {
    // 吃 234m（手里有 4m，但立直因副露无效）
    const r = calculate(
      baseHand({
        hand: '456p 678s 22p 23s',
        win: '4s',
        tsumo: false,
        melds: [['chi', '234m']],
        sit: { riichi: true },
        ura: '3m',
      }),
    );
    expect(ids(r)).toEqual(['tanyao']);
    const w = r.warnings.join('｜');
    expect(w).toContain('已忽略场况「立直」');
    expect(w).toContain('已忽略里宝牌指示牌');
  });

  it('结果面板把宝牌与里宝牌分两行显示', () => {
    const r = calculate(baseHand({ sit: { riichi: true }, dora: '3m', ura: '3m' }));
    const html = renderToString(
      createElement(ResultPanel, {
        result: r,
        dealer: false,
        missing: 0,
        need: 14,
        hasWin: true,
        honba: 0,
        sticks: 0,
      }),
    ).replace(/<!-- -->/g, '');
    expect(html).toContain('宝牌');
    expect(html).toContain('里宝牌');
    // 役列表里两条独立行：宝牌 1 番 / 里宝牌 1 番
    expect(html).toMatch(/宝牌<\/span><span[^>]*>1 番/);
    expect(html).toMatch(/里宝牌<\/span><span[^>]*>1 番/);
  });
});
