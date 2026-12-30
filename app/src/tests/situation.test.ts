import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calculate } from '../engine/score';
import { situationBlockReason, validateSituation } from '../engine/yaku';
import { parse } from '../engine/tiles';
import type { HandInput, Meld, MeldType, Situation, Wind } from '../engine/types';
import { ResultPanel } from '../pages/Calculator';

const meld = (kind: MeldType, s: string): Meld => ({ kind, tiles: parse(s) });

function H(o: {
  hand: string;
  win: string;
  tsumo?: boolean;
  melds?: [MeldType, string][];
  seat?: Wind;
  sit?: Situation;
}): HandInput {
  const winTile = parse(o.win)[0]!;
  return {
    concealed: [...parse(o.hand), winTile],
    melds: (o.melds ?? []).map(([k, s]) => meld(k, s)),
    winTile,
    winType: o.tsumo ? 'tsumo' : 'ron',
    seatWind: o.seat ?? 1,
    roundWind: 0,
    ...(o.sit ? { situation: o.sit } : {}),
  };
}

const ctx = (over: Partial<{ melds: Meld[]; winType: 'ron' | 'tsumo'; seatWind: Wind; situation: Situation }> = {}) => ({
  melds: [] as Meld[],
  winType: 'tsumo' as const,
  seatWind: 1 as Wind,
  ...over,
});

describe('situationBlockReason 场面状态前置条件', () => {
  it('岭上开花必须自摸且至少有一组杠', () => {
    expect(situationBlockReason(ctx(), 'rinshan')).toContain('至少一组杠');
    expect(situationBlockReason(ctx({ winType: 'ron' }), 'rinshan')).toContain('自摸');
    expect(situationBlockReason(ctx({ melds: [meld('minkan', '1111z')] }), 'rinshan')).toBeNull();
    expect(situationBlockReason(ctx({ melds: [meld('ankan', '9999m')] }), 'rinshan')).toBeNull();
    expect(situationBlockReason(ctx({ melds: [meld('kakan', '5555p')] }), 'rinshan')).toBeNull();
    // 只有碰不算杠
    expect(situationBlockReason(ctx({ melds: [meld('pon', '555p')] }), 'rinshan')).toContain('至少一组杠');
  });

  it('抢杠必须荣和；海底必须自摸；河底必须荣和', () => {
    expect(situationBlockReason(ctx(), 'chankan')).toContain('荣和');
    expect(situationBlockReason(ctx({ winType: 'ron' }), 'chankan')).toBeNull();
    expect(situationBlockReason(ctx({ winType: 'ron' }), 'haitei')).toContain('自摸');
    expect(situationBlockReason(ctx(), 'haitei')).toBeNull();
    expect(situationBlockReason(ctx(), 'houtei')).toContain('荣和');
    expect(situationBlockReason(ctx({ winType: 'ron' }), 'houtei')).toBeNull();
  });

  it('立直 / 一发需门清；一发需先立直；互斥项', () => {
    expect(situationBlockReason(ctx({ melds: [meld('pon', '555z')] }), 'riichi')).toContain('门清');
    expect(situationBlockReason(ctx({ melds: [meld('ankan', '9999m')] }), 'riichi')).toBeNull();
    expect(situationBlockReason(ctx(), 'ippatsu')).toContain('立直');
    expect(situationBlockReason(ctx({ situation: { riichi: true } }), 'ippatsu')).toBeNull();
    // 岭上开花本身需要杠（无杠时先报缺杠），所以这里给一组明杠再测一发与岭上的冲突
    expect(
      situationBlockReason(
        ctx({ melds: [meld('ankan', '9999m')], situation: { riichi: true, rinshan: true } }),
        'ippatsu',
      ),
    ).toContain('不能同时');
    expect(situationBlockReason(ctx({ situation: { rinshan: true } }), 'haitei')).toContain('不能同时');
    expect(
      situationBlockReason(ctx({ melds: [meld('ankan', '9999m')], situation: { haitei: true } }), 'rinshan'),
    ).toContain('不能同时');
    expect(situationBlockReason(ctx({ situation: { doubleRiichi: true } }), 'riichi')).toContain('不能同时');
  });

  it('天和只能庄家自摸无副露；地和只能闲家自摸无副露', () => {
    expect(situationBlockReason(ctx({ seatWind: 0 }), 'tenhou')).toBeNull();
    expect(situationBlockReason(ctx({ seatWind: 1 }), 'tenhou')).toContain('庄家');
    expect(situationBlockReason(ctx({ seatWind: 0, winType: 'ron' }), 'tenhou')).toContain('自摸');
    expect(situationBlockReason(ctx({ seatWind: 0, melds: [meld('pon', '555z')] }), 'tenhou')).toContain('副露');
    expect(situationBlockReason(ctx({ seatWind: 1 }), 'chiihou')).toBeNull();
    expect(situationBlockReason(ctx({ seatWind: 0 }), 'chiihou')).toContain('闲家');
    expect(situationBlockReason(ctx({ seatWind: 1, winType: 'ron' }), 'chiihou')).toContain('自摸');
  });
});

describe('validateSituation 过滤出真正成立的项', () => {
  it('没有杠却勾了岭上开花 → 被忽略；海底照常成立', () => {
    const r = validateSituation(
      H({ hand: '234m 456p 678s 234s 2s', win: '2s', tsumo: true, sit: { rinshan: true, haitei: true, ippatsu: true } }),
    );
    expect(r.valid).toEqual({ haitei: true });
    expect(r.ignored.map((x) => x.key).sort()).toEqual(['ippatsu', 'rinshan']);
    expect(r.ignored.find((x) => x.key === 'rinshan')?.reason).toContain('至少一组杠');
  });

  it('立直与两立直同时勾 → 只保留两立直（一发跟着成立）', () => {
    const r = validateSituation(
      H({
        hand: '234m 456p 678s 234s 2s',
        win: '2s',
        tsumo: true,
        sit: { riichi: true, doubleRiichi: true, ippatsu: true },
      }),
    );
    expect(r.valid).toEqual({ doubleRiichi: true, ippatsu: true });
    expect(r.ignored.map((x) => x.key)).toEqual(['riichi']);
  });

  it('副露后立直 / 一发不成立', () => {
    const r = validateSituation(
      H({
        hand: '456p 678s 22p 23s',
        win: '4s',
        melds: [['chi', '234m']],
        sit: { riichi: true, ippatsu: true },
      }),
    );
    expect(r.valid).toEqual({});
    expect(r.ignored.map((x) => x.key).sort()).toEqual(['ippatsu', 'riichi']);
  });

  it('天和 / 地和按庄闲与自摸过滤', () => {
    const base = { hand: '123m 456p 789s 111z 5z', win: '5z', tsumo: true };
    expect(validateSituation(H({ ...base, seat: 0, sit: { tenhou: true } })).valid).toEqual({ tenhou: true });
    expect(validateSituation(H({ ...base, seat: 1, sit: { tenhou: true } })).ignored[0]?.key).toBe('tenhou');
    expect(validateSituation(H({ ...base, sit: { chiihou: true } })).valid).toEqual({ chiihou: true });
    expect(validateSituation(H({ ...base, seat: 0, sit: { chiihou: true } })).ignored[0]?.key).toBe('chiihou');
  });
});

describe('calculate 不再给不成立的场况记番，并把忽略原因写进 warnings', () => {
  // 断幺九 + 门清自摸，无任何杠
  const tanyaoTsumo = (sit: Situation): HandInput =>
    H({ hand: '234m 456p 678s 234s 2s', win: '2s', tsumo: true, sit });

  it('勾了岭上开花但没有杠：不计岭上，仍计门清自摸，并给出提示', () => {
    const r = calculate(tanyaoTsumo({ rinshan: true }));
    const ids = r.yaku.map((y) => y.id);
    expect(ids).not.toContain('rinshan');
    expect(ids).toContain('menzen-tsumo');
    expect(ids).toContain('tanyao');
    // 平和 1 + 断幺九 1 + 门清自摸 1 = 3 番（若误记岭上会是 4 番）
    expect(r.hanTotal).toBe(3);
    expect(r.warnings.join('｜')).toContain('已忽略场况「岭上开花」');
    expect(r.warnings.join('｜')).toContain('至少一组杠');
  });

  it('有明杠 + 自摸：岭上开花正常成立（此时不另计门前清自摸）', () => {
    const r = calculate(
      H({
        hand: '123m 456p 789s 5s',
        win: '5s',
        tsumo: true,
        melds: [['minkan', '1111z']],
        sit: { rinshan: true },
      }),
    );
    expect(r.warnings).toEqual([]);
    const ids = r.yaku.map((y) => y.id);
    expect(ids).toContain('rinshan');
    expect(ids).not.toContain('menzen-tsumo');
  });

  it('自摸却勾抢杠 / 荣和却勾海底：都被忽略并提示', () => {
    const r1 = calculate(tanyaoTsumo({ chankan: true }));
    expect(r1.yaku.map((y) => y.id)).not.toContain('chankan');
    expect(r1.warnings.join('｜')).toContain('已忽略场况「抢杠」');

    const r2 = calculate(H({ hand: '234m 456p 678s 234s 2s', win: '2s', sit: { haitei: true } }));
    expect(r2.yaku.map((y) => y.id)).not.toContain('haitei');
    expect(r2.warnings.join('｜')).toContain('已忽略场况「海底摸月」');
  });

  it('副露手勾立直：忽略立直，按食下断幺九算', () => {
    const r = calculate(
      H({
        hand: '456p 678s 22p 23s',
        win: '4s',
        melds: [['chi', '234m']],
        sit: { riichi: true },
      }),
    );
    expect(r.yaku.map((y) => y.id)).toEqual(['tanyao']);
    expect(r.warnings.join('｜')).toContain('已忽略场况「立直」');
  });
});

describe('ResultPanel 把忽略提示显示出来', () => {
  it('结果正常时也会显示警告条', () => {
    const r = calculate(H({ hand: '234m 456p 678s 234s 2s', win: '2s', tsumo: true, sit: { rinshan: true } }));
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
    expect(html).toContain('已忽略场况「岭上开花」');
    expect(html).toContain('至少一组杠');
    expect(html).not.toContain('岭上开花 1 番');
  });
});
