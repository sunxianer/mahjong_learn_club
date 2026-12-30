import { describe, expect, it } from 'vitest';
import {
  buildChiMeld,
  buildTripletMeld,
  checkAddMeld,
  handLimit,
  isValidMeld,
  meldCounts,
  meldToParam,
  parseMeldsParam,
} from '../components/MeldPad';
import { calculate } from '../engine/score';
import { format, parse } from '../engine/tiles';
import type { HandInput, Meld, Tile } from '../engine/types';

describe('handLimit 手牌上限', () => {
  it('14 − 3×副露组数', () => {
    expect([0, 1, 2, 3, 4].map(handLimit)).toEqual([14, 11, 8, 5, 2]);
  });
});

describe('buildTripletMeld 碰 / 杠', () => {
  it('碰普通牌：三张同种、无赤', () => {
    const m = buildTripletMeld('pon', { id: 27 });
    expect(m.kind).toBe('pon');
    expect(m.tiles).toEqual([{ id: 27 }, { id: 27 }, { id: 27 }]);
  });

  it('碰 5 万：点普通 5 不带赤，点赤 5 带一张赤', () => {
    expect(buildTripletMeld('pon', { id: 4 }).tiles.filter((t) => t.red)).toHaveLength(0);
    const red = buildTripletMeld('pon', { id: 4, red: true });
    expect(red.tiles).toHaveLength(3);
    expect(red.tiles.filter((t) => t.red)).toHaveLength(1);
    expect(red.tiles.every((t) => t.id === 4)).toBe(true);
  });

  it('杠 5 必然带赤（同种四张全用完），不论点的是哪张', () => {
    for (const kind of ['minkan', 'ankan', 'kakan'] as const) {
      for (const red of [false, true]) {
        const m = buildTripletMeld(kind, { id: 13, red });
        expect(m.tiles).toHaveLength(4);
        expect(m.tiles.filter((t) => t.red)).toHaveLength(1);
        expect(m.tiles.every((t) => t.id === 13)).toBe(true);
      }
    }
  });

  it('杠非 5 不带赤', () => {
    expect(buildTripletMeld('ankan', { id: 0 }).tiles.filter((t) => t.red)).toHaveLength(0);
    expect(format(buildTripletMeld('ankan', { id: 0 }).tiles)).toBe('1111m');
  });
});

describe('buildChiMeld 吃', () => {
  it('startId 为顺子最小的一张', () => {
    expect(format(buildChiMeld(0).tiles)).toBe('123m');
    expect(format(buildChiMeld(15).tiles)).toBe('789p');
    expect(format(buildChiMeld(20).tiles)).toBe('345s');
  });

  it('可选把顺子里的 5 记为赤 5，只影响含 5 的顺子', () => {
    expect(buildChiMeld(20, false).tiles.filter((t) => t.red)).toHaveLength(0);
    expect(buildChiMeld(20, true).tiles.filter((t) => t.red)).toHaveLength(1);
    expect(buildChiMeld(18, true).tiles.filter((t) => t.red)).toHaveLength(0);
  });
});

describe('isValidMeld', () => {
  const m = (kind: Meld['kind'], s: string): Meld => ({ kind, tiles: parse(s) });

  it('合法副露', () => {
    expect(isValidMeld(m('chi', '123m'))).toBe(true);
    expect(isValidMeld(m('pon', '555z'))).toBe(true);
    expect(isValidMeld(m('minkan', '1111p'))).toBe(true);
    expect(isValidMeld(m('ankan', '9999s'))).toBe(true);
    expect(isValidMeld(m('kakan', '0000m'))).toBe(true);
  });

  it('非法副露', () => {
    expect(isValidMeld(m('chi', '12m'))).toBe(false);
    expect(isValidMeld(m('chi', '890m'))).toBe(false);
    expect(isValidMeld(m('chi', '135m'))).toBe(false);
    expect(isValidMeld(m('chi', '999m'))).toBe(false);
    expect(isValidMeld(m('pon', '55z'))).toBe(false);
    expect(isValidMeld(m('pon', '1111z'))).toBe(false);
    expect(isValidMeld(m('ankan', '111p'))).toBe(false);
  });
});

describe('checkAddMeld 能否加入副露', () => {
  const pon = (s: string): Meld => ({ kind: 'pon', tiles: parse(s) });

  it('正常加入', () => {
    const r = checkAddMeld([], parse('123m456p789s11z'), pon('555z'));
    expect(r.ok).toBe(true);
  });

  it('最多 4 组', () => {
    const melds = [pon('111z'), pon('222z'), pon('333z'), pon('444z')];
    const r = checkAddMeld(melds, parse('5z'), pon('555z'));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('最多 4 组');
  });

  it('同种合计超过 4 张时拒绝', () => {
    const r = checkAddMeld([], parse('11m 123p 456p 789s'), pon('111m'));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('1万');
    expect(r.reason).toContain('超过 4 张');
  });

  it('按加入后的手牌上限判张数：超出的手牌会被裁掉，不参与计数', () => {
    // 手牌 14 张里末尾有 1m×2，但加入一组副露后只保留前 11 张（不含 1m），故可加入 111m 碰
    const hand = parse('234p 345s 678s 22z 7s 11m');
    expect(hand).toHaveLength(14);
    const trimmed = hand.slice(0, handLimit(1));
    expect(trimmed.some((t) => t.id === 0)).toBe(false);
    expect(checkAddMeld([], hand, pon('111m')).ok).toBe(true);
    // 同样 14 张若把 1m 放在前 11 张里，则应拒绝
    const hand2 = parse('11m 234p 345s 678s 22z 7s');
    expect(hand2).toHaveLength(14);
    expect(hand2.slice(0, handLimit(1)).filter((t) => t.id === 0)).toHaveLength(2);
    expect(checkAddMeld([], hand2, pon('111m')).ok).toBe(false);
  });

  it('副露不合法时拒绝', () => {
    expect(checkAddMeld([], [], { kind: 'chi', tiles: parse('124m') }).ok).toBe(false);
  });
});

describe('meldCounts / URL 串', () => {
  it('统计副露占用的张数（按 id）', () => {
    const melds: Meld[] = [
      { kind: 'pon', tiles: parse('555z') },
      { kind: 'ankan', tiles: parse('1111m') },
    ];
    const c = meldCounts(melds);
    expect(c[31]).toBe(3);
    expect(c[0]).toBe(4);
    expect(c.reduce((a, b) => a + b, 0)).toBe(7);
  });

  it('meldToParam 与 parseMeldsParam 互逆', () => {
    const melds: Meld[] = [
      buildChiMeld(2, true),
      buildTripletMeld('pon', { id: 31 }),
      buildTripletMeld('ankan', { id: 17 }),
    ];
    const param = melds.map(meldToParam).join(',');
    // 赤 5 在记法里写作 0（见 §4.1）
    expect(param).toBe('chi:340m,pon:555z,ankan:9999p');
    const back = parseMeldsParam(param);
    expect(back).not.toBeNull();
    expect(back!.map((m) => m.kind)).toEqual(['chi', 'pon', 'ankan']);
    expect(back![0]!.tiles.filter((t) => t.red)).toHaveLength(1);
  });

  it('非法串返回 null', () => {
    expect(parseMeldsParam('')).toBeNull();
    expect(parseMeldsParam('pon555z')).toBeNull();
    expect(parseMeldsParam('nope:555z')).toBeNull();
    expect(parseMeldsParam('pon:55z')).toBeNull();
    expect(parseMeldsParam('chi:124m')).toBeNull();
    expect(parseMeldsParam('pon:1z,pon:2z,pon:3z,pon:4z,pon:5z')).toBeNull();
  });
});

describe('与引擎配合：UI 构造的副露直接进 calculate', () => {
  const base = (concealed: string, win: string, melds: Meld[]): HandInput => {
    const winTile: Tile = parse(win)[0]!;
    return {
      concealed: [...parse(concealed), winTile],
      melds,
      winTile,
      winType: 'ron',
      seatWind: 1,
      roundWind: 0,
    };
  };

  it('碰發（食下）计 役牌 1 番', () => {
    const melds = [buildTripletMeld('pon', { id: 32 })];
    const r = calculate(base('456p 789s 234s 2z', '2z', melds));
    expect(r.warnings).toEqual([]);
    expect(r.yaku.map((y) => y.id)).toContain('yakuhai-sangen');
    expect(r.hanTotal).toBe(1);
    expect(r.payment.total).toBe(1000);
  });

  it('碰赤 5 万带 1 枚赤宝牌（与断幺九同计）', () => {
    const melds = [buildTripletMeld('pon', { id: 4, red: true })];
    const r = calculate(base('456p 456s 234s 2s', '2s', melds));
    expect(r.warnings).toEqual([]);
    const ids = r.yaku.map((y) => y.id);
    expect(ids).toContain('tanyao');
    expect(ids).toContain('aka-dora');
    expect(r.yaku.find((y) => y.id === 'aka-dora')!.han).toBe(1);
    expect(r.hanTotal).toBe(2);
    expect(r.payment.total).toBe(2000);
  });

  it('暗杠不破门清，杠上的赤 5 仍计赤宝牌', () => {
    const melds = [buildTripletMeld('ankan', { id: 13 })];
    const r = calculate(base('234m 345s 678s 2s', '2s', melds));
    expect(r.warnings).toEqual([]);
    expect(r.yaku.map((y) => y.id)).toContain('tanyao');
    expect(r.yaku.find((y) => y.id === 'aka-dora')?.han).toBe(1);
    expect(r.hanTotal).toBe(2);
  });
});
