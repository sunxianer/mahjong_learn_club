import { afterEach, describe, expect, it } from 'vitest';
import { calcPoints, calculate } from '../engine/score';
import { DEFAULT_RULES, getRules, isCustomRules, resetRules, setRules } from '../engine/rules';
import { parse } from '../engine/tiles';
import type { HandInput, Meld, Tile } from '../engine/types';

afterEach(() => resetRules());

function hand(concealed: string, win: string, extra: Partial<HandInput> = {}): HandInput {
  const winTile: Tile = parse(win)[0]!;
  return {
    concealed: [...parse(concealed), winTile],
    melds: [],
    winTile,
    winType: 'ron',
    seatWind: 1,
    roundWind: 0,
    ...extra,
  };
}

const meld = (kind: Meld['kind'], s: string): Meld => ({ kind, tiles: parse(s) });

describe('规则开关默认值（雀魂口径）', () => {
  it('与计划 §3 一致', () => {
    expect(DEFAULT_RULES).toEqual({
      akaDora: true,
      kuitan: true,
      doubleWindPairFu: 4,
      kiriageMangan: false,
      kazoeYakuman: true,
      doubleYakuman: ['suuankou-tanki', 'kokushi-13', 'junsei-chuuren', 'daisuushii'],
    });
    expect(getRules()).toEqual(DEFAULT_RULES);
    expect(isCustomRules()).toBe(false);
  });

  it('setRules 只改传入项，且复制数组', () => {
    setRules({ kiriageMangan: true });
    expect(getRules().kiriageMangan).toBe(true);
    expect(getRules().kuitan).toBe(true);
    expect(isCustomRules()).toBe(true);

    const arr = ['daisuushii'];
    setRules({ doubleYakuman: arr });
    arr.push('suukantsu');
    expect(getRules().doubleYakuman).toEqual(['daisuushii']);
    resetRules();
    expect(getRules()).toEqual(DEFAULT_RULES);
    expect(isCustomRules()).toBe(false);
  });
});

describe('R04 切上满贯', () => {
  it('默认无切上满贯：4 番 30 符 / 3 番 60 符 仍非满贯', () => {
    expect(calcPoints(4, 30, false, false).total).toBe(7700);
    expect(calcPoints(3, 60, false, false).total).toBe(7700);
    expect(calcPoints(4, 30, true, false).total).toBe(11600);
  });

  it('打开后两者都记满贯', () => {
    setRules({ kiriageMangan: true });
    expect(calcPoints(4, 30, false, false)).toMatchObject({ total: 8000, limit: 'mangan' });
    expect(calcPoints(3, 60, false, false)).toMatchObject({ total: 8000, limit: 'mangan' });
    expect(calcPoints(4, 30, true, false)).toMatchObject({ total: 12000, limit: 'mangan' });
  });
});

describe('R03 连风牌雀头符数', () => {
  // 东场东家，雀头东东（连风），门清立直和牌 → 有役好看结果
  const input = hand('123m 456p 789s 11z 23s', '4s', {
    seatWind: 0,
    roundWind: 0,
    situation: { riichi: true },
  });

  it('默认 4 符', () => {
    const r = calculate(input);
    expect(r.warnings).toEqual([]);
    expect(r.fuItems.find((f) => f.label === '雀头·连风牌')?.value).toBe(4);
  });

  it('切成 2 符', () => {
    setRules({ doubleWindPairFu: 2 });
    const r = calculate(input);
    expect(r.fuItems.find((f) => f.label === '雀头·连风牌')?.value).toBe(2);
  });
});

describe('R05 累计役满', () => {
  // 清一色 + 二杯口 + 平和 + 立直 + 赤 + 宝牌×2 = 14 番
  const input = hand('112233m 44056m 77m', '6m', {
    situation: { riichi: true },
    doraIndicators: [parse('3m')[0]!],
  });

  it('默认 13 番以上记累计役满', () => {
    const r = calculate(input);
    expect(r.hanTotal).toBe(14);
    expect(r.limit).toBe('yakuman');
    expect(r.payment.total).toBe(32000);
  });

  it('关闭后改按三倍满', () => {
    setRules({ kazoeYakuman: false });
    const r = calculate(input);
    expect(r.limit).toBe('sanbaiman');
    expect(r.payment.total).toBe(24000);
  });
});

describe('R02 食断', () => {
  const input = hand('456p 678s 22p 23s', '4s', { melds: [meld('chi', '234m')] });

  it('默认有食断：副露断幺九成立', () => {
    const r = calculate(input);
    expect(r.warnings).toEqual([]);
    expect(r.yaku.map((y) => y.id)).toContain('tanyao');
    expect(r.hanTotal).toBe(1);
  });

  it('关闭后副露断幺九无役', () => {
    setRules({ kuitan: false });
    const r = calculate(input);
    expect(r.yaku).toEqual([]);
    expect(r.warnings.join('｜')).toContain('无役');
  });
});

describe('R01 赤宝牌', () => {
  const redPon: Meld = { kind: 'pon', tiles: [{ id: 4, red: true }, { id: 4 }, { id: 4 }] };
  const input = hand('456p 456s 234s 2s', '2s', { melds: [redPon] });

  it('默认赤 5 计 1 番', () => {
    const r = calculate(input);
    expect(r.yaku.find((y) => y.id === 'aka-dora')?.han).toBe(1);
    expect(r.hanTotal).toBe(2);
  });

  it('关闭后赤 5 不计番', () => {
    setRules({ akaDora: false });
    const r = calculate(input);
    expect(r.yaku.some((y) => y.id === 'aka-dora')).toBe(false);
    expect(r.hanTotal).toBe(1);
  });
});

describe('R06 双倍役满范围', () => {
  // 东東東 + 55m 做手牌，南西北三组碰成副露（避免四暗刻/字一色干扰），和牌 5m
  const input = hand('111z 5m', '5m', {
    melds: [meld('pon', '222z'), meld('pon', '333z'), meld('pon', '444z')],
  });

  it('大四喜默认双倍役满', () => {
    const r = calculate(input);
    expect(r.warnings).toEqual([]);
    expect(r.yaku.map((y) => y.id)).toEqual(['daisuushii']);
    expect(r.yakumanMultiplier).toBe(2);
  });

  it('把大四喜移出双倍名单后按单倍', () => {
    setRules({ doubleYakuman: [] });
    const r = calculate(input);
    expect(r.yakumanMultiplier).toBe(1);
  });
});
