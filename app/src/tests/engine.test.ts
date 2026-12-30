import { describe, expect, it } from 'vitest';
import { calcPoints, calculate } from '../engine/score';
import { parse, parseGroups } from '../engine/tiles';
import type {
  HandInput,
  LimitTier,
  Meld,
  MeldType,
  ScoreResult,
  Situation,
  Wind,
} from '../engine/types';

type MeldSpec = [MeldType, string];

/** 构造输入：hand 为和牌前的 13 张（有副露时 13-3×副露），win 为和牌张 */
function H(o: {
  hand: string;
  win: string;
  tsumo?: boolean;
  melds?: MeldSpec[];
  seat?: Wind;
  round?: Wind;
  dora?: string;
  honba?: number;
  sticks?: number;
  sit?: Situation;
}): HandInput {
  const winTile = parse(o.win)[0];
  if (!winTile) throw new Error('win 记法有误');
  const concealed = [...parse(o.hand), winTile];
  const melds: Meld[] = (o.melds ?? []).map(([kind, s]) => ({ kind, tiles: parse(s) }));
  const input: HandInput = {
    concealed,
    melds,
    winTile,
    winType: o.tsumo ? 'tsumo' : 'ron',
    seatWind: o.seat ?? 1,
    roundWind: o.round ?? 0,
  };
  if (o.dora) input.doraIndicators = parseGroups(o.dora).flat();
  if (o.honba !== undefined) input.honba = o.honba;
  if (o.sticks !== undefined) input.riichiSticks = o.sticks;
  if (o.sit) input.situation = o.sit;
  return input;
}

const ids = (r: ScoreResult): string[] => r.yaku.map((y) => y.id).sort();

interface Case {
  name: string;
  input: HandInput;
  /** 排序后的役 id 列表（严格相等） */
  yaku?: string[];
  han?: number;
  fu?: number;
  total?: number;
  limit?: LimitTier | null;
  mult?: number;
  basic?: number;
  /** warnings 应包含的片段 */
  warn?: string;
  notYaku?: string[];
}

const CASES: Case[] = [
  // ── 基本役与符 ──
  {
    name: '平和荣和：1番30符 1000点',
    input: H({ hand: '123m 456p 789s 33s 23s', win: '4s' }),
    yaku: ['pinfu'],
    han: 1,
    fu: 30,
    total: 1000,
  },
  {
    name: '平和自摸：20符 400/700 共1500点',
    input: H({ hand: '123m 456p 789s 33s 23s', win: '4s', tsumo: true }),
    yaku: ['menzen-tsumo', 'pinfu'],
    han: 2,
    fu: 20,
    total: 1500,
  },
  {
    name: '断幺九+平和：2番30符 2000点',
    input: H({ hand: '234m 345p 678s 22p 56s', win: '4s' }),
    yaku: ['pinfu', 'tanyao'],
    han: 2,
    fu: 30,
    total: 2000,
  },
  {
    name: '单吊雀头的断幺九：1番40符 1300点',
    input: H({ hand: '234m 345p 678s 222p 5s', win: '5s' }),
    yaku: ['tanyao'],
    han: 1,
    fu: 40,
    total: 1300,
  },
  {
    name: '一杯口（白雀头+边张）：1番40符 1300点',
    input: H({ hand: '123m 456p 789s 55z 12m', win: '3m' }),
    yaku: ['iipeikou'],
    han: 1,
    fu: 40,
    total: 1300,
  },
  {
    name: '七对子：2番25符 1600点',
    input: H({ hand: '11m 22m 33p 44p 55s 66s 7z', win: '7z' }),
    yaku: ['chiitoitsu'],
    han: 2,
    fu: 25,
    total: 1600,
  },
  {
    name: '三色同顺（白雀头）：2番40符 2600点',
    input: H({ hand: '123m 456m 123p 123s 5z', win: '5z' }),
    yaku: ['sanshoku-doujun'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '一气通贯（边张）：2番40符 2600点',
    input: H({ hand: '123m 456m 789m 55z 12p', win: '3p' }),
    yaku: ['ittsuu'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '场风东（明刻）：1番40符 1300点',
    input: H({ hand: '234m 456p 789s 55p 11z', win: '1z' }),
    yaku: ['yakuhai-bakaze'],
    han: 1,
    fu: 40,
    total: 1300,
  },
  {
    name: '自风南：1番40符 1300点',
    input: H({ hand: '234m 456p 789s 55p 22z', win: '2z' }),
    yaku: ['yakuhai-jikaze'],
    han: 1,
    fu: 40,
    total: 1300,
  },
  {
    name: '南场南家：自风与场风同刻 = 2番 2600点',
    input: H({ hand: '234m 456p 789s 55p 22z', win: '2z', seat: 1, round: 1 }),
    yaku: ['yakuhai-bakaze', 'yakuhai-jikaze'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '连风雀头 4 符（立直+庄家荣和）：40符 2000点',
    input: H({
      hand: '234m 456p 789s 11z 56s',
      win: '4s',
      seat: 0,
      round: 0,
      sit: { riichi: true },
    }),
    yaku: ['riichi'],
    fu: 40,
    total: 2000,
  },
  {
    name: '嵌张听牌：40符 1300点',
    input: H({ hand: '123m 456p 789s 55m 13s', win: '2s', sit: { riichi: true } }),
    yaku: ['riichi'],
    fu: 40,
    total: 1300,
  },
  {
    name: '边张听牌：40符 1300点',
    input: H({ hand: '123m 456p 789s 55m 12s', win: '3s', sit: { riichi: true } }),
    yaku: ['riichi'],
    fu: 40,
    total: 1300,
  },
  // ── 暗刻 / 对对 / 复合 ──
  {
    name: '三暗刻（和牌张在顺子上）：2番50符 3200点',
    input: H({ hand: '111m 222p 333s 55z 56s', win: '4s' }),
    yaku: ['sanankou'],
    han: 2,
    fu: 50,
    total: 3200,
  },
  {
    name: '荣和双碰：三暗刻+对对和 4番50符 满贯 8000点',
    input: H({ hand: '11m 222p 333s 444s 55z', win: '1m' }),
    yaku: ['sanankou', 'toitoi'],
    han: 4,
    fu: 50,
    limit: 'mangan',
    total: 8000,
  },
  {
    name: '三色同刻+对对和+三暗刻+混老头：8番 倍满 16000点',
    input: H({ hand: '111m 111p 11s 999s 55z', win: '1s' }),
    yaku: ['honroutou', 'sanankou', 'sanshoku-doukou', 'toitoi'],
    han: 8,
    fu: 60,
    limit: 'baiman',
    total: 16000,
  },
  {
    name: '混老头（副露对对）：6番60符 跳满 12000点',
    input: H({
      hand: '111m 999m 111p 5z',
      win: '5z',
      melds: [['pon', '999s']],
    }),
    yaku: ['honroutou', 'sanankou', 'toitoi'],
    han: 6,
    fu: 60,
    limit: 'haneman',
    total: 12000,
  },
  // ── 食下 / 副露 ──
  {
    name: '食下断幺九：1番30符 1000点',
    input: H({
      hand: '345m 678s 45s 22p',
      win: '6s',
      melds: [['chi', '234p']],
    }),
    yaku: ['tanyao'],
    han: 1,
    fu: 30,
    total: 1000,
  },
  {
    name: '食下三色同顺：1番30符 1000点',
    input: H({
      hand: '123p 123s 456s 5z',
      win: '5z',
      melds: [['chi', '123m']],
    }),
    yaku: ['sanshoku-doujun'],
    han: 1,
    fu: 30,
    total: 1000,
  },
  {
    name: '食下混一色+一气通贯+白：4番30符 7700点（无切上满贯）',
    input: H({
      hand: '123m 456m 789m 1m',
      win: '1m',
      melds: [['pon', '555z']],
    }),
    yaku: ['honitsu', 'ittsuu', 'yakuhai-sangen'],
    han: 4,
    fu: 30,
    limit: null,
    basic: 1920,
    total: 7700,
  },
  {
    name: '同上，庄家荣和 4番30符 11600点',
    input: H({
      hand: '123m 456m 789m 1m',
      win: '1m',
      melds: [['pon', '555z']],
      seat: 0,
    }),
    yaku: ['honitsu', 'ittsuu', 'yakuhai-sangen'],
    han: 4,
    fu: 30,
    limit: null,
    total: 11600,
  },
  {
    name: '食下清一色：5番30符 满贯 8000点',
    input: H({
      hand: '345m 678m 55m 89m',
      win: '7m',
      melds: [['chi', '123m']],
    }),
    yaku: ['chinitsu'],
    han: 5,
    fu: 30,
    limit: 'mangan',
    total: 8000,
  },
  {
    name: '食下对对和（两副露）：2番40符 2600点',
    input: H({
      hand: '333s 444s 5z',
      win: '5z',
      melds: [
        ['pon', '111m'],
        ['pon', '222p'],
      ],
    }),
    yaku: ['toitoi'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '三杠子+三暗刻（暗杠）：4番100符 满贯 8000点',
    input: H({
      hand: '456m 5z',
      win: '5z',
      melds: [
        ['ankan', '1111p'],
        ['ankan', '2222p'],
        ['ankan', '3333p'],
      ],
    }),
    yaku: ['sanankou', 'sankantsu'],
    han: 4,
    fu: 100,
    limit: 'mangan',
    total: 8000,
  },
  // ── 满贯以上（正常役） ──
  {
    name: '混一色+一气通贯+白（门清）：6番 跳满 12000点',
    input: H({ hand: '123m 456m 789m 11m 55z', win: '5z' }),
    yaku: ['honitsu', 'ittsuu', 'yakuhai-sangen'],
    han: 6,
    limit: 'haneman',
    total: 12000,
  },
  {
    name: '清一色（和牌张可拆成两面，高目取平和）：7番 跳满 12000点',
    input: H({ hand: '123m 345m 567m 55m 89m', win: '7m' }),
    yaku: ['chinitsu', 'pinfu'],
    han: 7,
    fu: 30,
    limit: 'haneman',
    total: 12000,
  },
  {
    name: '小三元+混全带幺九：6番 跳满 12000点',
    input: H({ hand: '555z 666z 7z 789m 789p', win: '7z' }),
    yaku: ['chanta', 'shousangen', 'yakuhai-sangen', 'yakuhai-sangen'],
    han: 6,
    fu: 50,
    limit: 'haneman',
    total: 12000,
  },
  {
    name: '混全带幺九（门清）：2番40符 2600点',
    input: H({ hand: '123m 789p 789s 11z 12s', win: '3s' }),
    yaku: ['chanta'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '纯全带幺九（单吊）：3番40符 5200点',
    input: H({ hand: '123m 789m 123p 789p 1s', win: '1s' }),
    yaku: ['junchan'],
    han: 3,
    fu: 40,
    total: 5200,
  },
  {
    name: '混老头七对子：4番25符 6400点',
    input: H({ hand: '11m 99m 11p 99s 11z 22z 3z', win: '3z' }),
    yaku: ['chiitoitsu', 'honroutou'],
    han: 4,
    fu: 25,
    total: 6400,
  },
  {
    name: '二杯口（不重复计一杯口）：3番40符 5200点',
    input: H({ hand: '112233m 112233p 5m', win: '5m' }),
    yaku: ['ryanpeikou'],
    han: 3,
    fu: 40,
    total: 5200,
    notYaku: ['iipeikou'],
  },
  {
    name: '三色同顺（门清）：2番40符 2600点',
    input: H({ hand: '123m 123p 123s 45m 5z 5z', win: '6m', sit: { riichi: true } }),
    yaku: ['riichi', 'sanshoku-doujun'],
    han: 3,
    fu: 40,
    total: 5200,
  },
  {
    name: '清一色+一气通贯+平和：9番 倍满 16000点',
    input: H({ hand: '123m 456m 789m 55m 23m', win: '4m' }),
    yaku: ['chinitsu', 'ittsuu', 'pinfu'],
    han: 9,
    fu: 30,
    limit: 'baiman',
    total: 16000,
  },
  {
    name: '累计役满：清一色+二杯口+平和+立直+赤+宝牌 共14番 32000点',
    input: H({
      hand: '112233m 44056m 77m',
      win: '6m',
      dora: '3m',
      sit: { riichi: true },
    }),
    yaku: ['aka-dora', 'chinitsu', 'dora', 'pinfu', 'riichi', 'ryanpeikou'],
    han: 14,
    limit: 'yakuman',
    mult: 0,
    total: 32000,
  },
  // ── 场面役 ──
  {
    // 岭上开花必须是杠后补牌自摸：明杠东 + 自摸
    name: '岭上开花（明杠东后补牌自摸）：2番40符 自摸 1300/700 共2700点',
    input: H({
      hand: '123m 456p 789s 5s',
      win: '5s',
      tsumo: true,
      melds: [['minkan', '1111z']],
      sit: { rinshan: true },
    }),
    yaku: ['rinshan', 'yakuhai-bakaze'],
    han: 2,
    fu: 40,
    total: 2700,
  },
  {
    name: '抢杠：2番40符 2600点',
    input: H({ hand: '123m 456p 789s 111z 5s', win: '5s', sit: { chankan: true } }),
    yaku: ['chankan', 'yakuhai-bakaze'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  {
    name: '海底摸月：3番40符 自摸 1300/2600 共5200点',
    input: H({ hand: '123m 456p 789s 111z 5s', win: '5s', tsumo: true, sit: { haitei: true } }),
    yaku: ['haitei', 'menzen-tsumo', 'yakuhai-bakaze'],
    han: 3,
    fu: 40,
    total: 5200,
  },
  {
    name: '河底捞鱼：2番40符 2600点',
    input: H({ hand: '123m 456p 789s 111z 5s', win: '5s', sit: { houtei: true } }),
    yaku: ['houtei', 'yakuhai-bakaze'],
    han: 2,
    fu: 40,
    total: 2600,
  },
  // ── 宝牌 ──
  {
    name: '无役不能和：即使有赤宝牌（宝牌不算役）',
    input: H({ hand: '123m 406p 789s 234s 5z', win: '5z' }),
    warn: '无役',
  },
  {
    name: '立直+赤宝牌+宝牌：3番40符 5200点',
    input: H({
      hand: '123m 406p 789s 234s 5z',
      win: '5z',
      dora: '4p',
      sit: { riichi: true },
    }),
    yaku: ['aka-dora', 'dora', 'riichi'],
    han: 3,
    fu: 40,
    total: 5200,
  },
  // ── 役满 ──
  {
    name: '天和：役满，庄家自摸每家 16000 共48000点',
    input: H({
      hand: '123m 456p 789s 111z 5z',
      win: '5z',
      tsumo: true,
      seat: 0,
      sit: { tenhou: true },
    }),
    yaku: ['tenhou'],
    mult: 1,
    limit: 'yakuman',
    total: 48000,
  },
  {
    name: '地和：役满，闲家自摸 32000点',
    input: H({
      hand: '123m 456p 789s 111z 5z',
      win: '5z',
      tsumo: true,
      sit: { chiihou: true },
    }),
    yaku: ['chiihou'],
    mult: 1,
    total: 32000,
  },
  {
    name: '大三元+字一色+四暗刻单骑：四倍役满 128000点',
    input: H({ hand: '555z 666z 777z 111z 2z', win: '2z' }),
    yaku: ['daisangen', 'suuankou-tanki', 'tsuuiisou'],
    mult: 4,
    total: 128000,
  },
  {
    name: '国士无双十三面：双倍役满 64000点',
    input: H({ hand: '19m 19p 19s 1234567z', win: '7z' }),
    yaku: ['kokushi-13'],
    mult: 2,
    total: 64000,
  },
  {
    name: '国士无双（非十三面）：单倍役满 32000点',
    input: H({ hand: '11m 9m 19p 19s 123456z', win: '7z' }),
    yaku: ['kokushi'],
    mult: 1,
    total: 32000,
  },
  {
    name: '纯正九莲宝灯：双倍役满 64000点',
    input: H({ hand: '1112345678999m', win: '5m' }),
    yaku: ['junsei-chuuren'],
    mult: 2,
    total: 64000,
  },
  {
    name: '九莲宝灯（非九面听）：单倍役满 32000点',
    input: H({ hand: '1112346788999m', win: '5m' }),
    yaku: ['chuuren'],
    mult: 1,
    total: 32000,
  },
  {
    name: '绿一色：役满 32000点',
    input: H({ hand: '234s 234s 666s 888s 6z', win: '6z' }),
    yaku: ['ryuuiisou'],
    mult: 1,
    total: 32000,
  },
  {
    name: '清老头（副露）：役满 32000点',
    input: H({
      hand: '111m 999m 111p 1s',
      win: '1s',
      melds: [['pon', '999p']],
    }),
    yaku: ['chinroutou'],
    mult: 1,
    total: 32000,
  },
  {
    name: '大四喜（副露）+数牌雀头：双倍役满 64000点',
    input: H({
      hand: '111z 222z 333z 5m',
      win: '5m',
      melds: [['pon', '444z']],
    }),
    yaku: ['daisuushii'],
    mult: 2,
    total: 64000,
  },
  {
    name: '小四喜：役满 32000点',
    input: H({ hand: '111z 222z 333z 789m 4z', win: '4z' }),
    yaku: ['shousuushii'],
    mult: 1,
    total: 32000,
  },
  {
    name: '四杠子（两明两暗）：役满 32000点',
    input: H({
      hand: '5z',
      win: '5z',
      melds: [
        ['minkan', '1111m'],
        ['minkan', '9999m'],
        ['ankan', '1111p'],
        ['ankan', '9999p'],
      ],
    }),
    yaku: ['suukantsu'],
    mult: 1,
    total: 32000,
  },
  {
    name: '字一色（三暗刻形）：役满 32000点',
    input: H({
      hand: '111z 222z 333z 6z',
      win: '6z',
      melds: [['pon', '555z']],
    }),
    yaku: ['tsuuiisou'],
    mult: 1,
    total: 32000,
  },
  {
    name: '四暗刻（自摸双碰）：单倍役满 32000点',
    input: H({ hand: '111m 222p 333s 44s 55z', win: '4s', tsumo: true }),
    yaku: ['suuankou'],
    mult: 1,
    total: 32000,
  },
  {
    name: '四暗刻单骑（荣和）：双倍役满 64000点',
    input: H({ hand: '111m 222p 333s 444s 5z', win: '5z' }),
    yaku: ['suuankou-tanki'],
    mult: 2,
    total: 64000,
  },
];

describe('手牌算点（表驱动）', () => {
  for (const c of CASES) {
    it(c.name, () => {
      const r = calculate(c.input);
      if (c.warn) {
        expect(r.warnings.join('｜')).toContain(c.warn);
      } else {
        expect(r.warnings).toEqual([]);
      }
      if (c.yaku) expect(ids(r)).toEqual([...c.yaku].sort());
      if (c.notYaku) {
        for (const id of c.notYaku) expect(ids(r)).not.toContain(id);
      }
      if (c.han !== undefined) expect(r.hanTotal).toBe(c.han);
      if (c.fu !== undefined) expect(r.fuTotal).toBe(c.fu);
      if (c.mult !== undefined) expect(r.yakumanMultiplier).toBe(c.mult);
      if (c.basic !== undefined) expect(r.basicPoints).toBe(c.basic);
      if (c.limit !== undefined) expect(r.limit).toBe(c.limit);
      if (c.total !== undefined) expect(r.payment.total).toBe(c.total);
    });
  }
});

describe('自摸支付分摊', () => {
  it('平和自摸 20 符 2 番：庄家 700、闲家各 400', () => {
    const r = calculate(H({ hand: '123m 456p 789s 33s 23s', win: '4s', tsumo: true }));
    expect(r.payment.kind).toBe('tsumo');
    expect(r.payment.perPlayer).toEqual([
      { seat: 0, amount: 700 },
      { seat: 2, amount: 400 },
      { seat: 3, amount: 400 },
    ]);
  });

  it('庄家自摸：三家各付相同', () => {
    const r = calculate(
      H({ hand: '123m 456p 789s 33s 23s', win: '4s', tsumo: true, seat: 0 }),
    );
    expect(r.payment.perPlayer).toEqual([
      { seat: 1, amount: 700 },
      { seat: 2, amount: 700 },
      { seat: 3, amount: 700 },
    ]);
    expect(r.payment.total).toBe(2100);
  });
});

describe('本场与供托', () => {
  it('荣和 1 本场 +300、1 根供托 +1000', () => {
    const r = calculate(H({ hand: '123m 456p 789s 33s 23s', win: '4s', honba: 1, sticks: 1 }));
    expect(r.payment.total).toBe(1000 + 300 + 1000);
  });

  it('自摸 2 本场：每家各 +200', () => {
    const r = calculate(H({ hand: '123m 456p 789s 33s 23s', win: '4s', tsumo: true, honba: 2 }));
    expect(r.payment.perPlayer).toEqual([
      { seat: 0, amount: 900 },
      { seat: 2, amount: 600 },
      { seat: 3, amount: 600 },
    ]);
  });
});

describe('非法输入：只走 warnings 不抛异常', () => {
  it('张数不对', () => {
    const r = calculate(H({ hand: '123m 456p 789s 1z', win: '1z' }));
    expect(r.warnings.join('｜')).toContain('牌数不对');
    expect(r.payment.total).toBe(0);
  });

  it('和牌张不在手牌里', () => {
    const concealed = [...parse('123m 456p 789s 11z 23s'), ...parse('9m')];
    const winTile = parse('9p')[0]!;
    const r = calculate({
      concealed,
      melds: [],
      winTile,
      winType: 'ron',
      seatWind: 1,
      roundWind: 0,
    });
    expect(r.warnings.join('｜')).toContain('和牌张不在手牌里');
  });

  it('同种牌超过 4 张', () => {
    const r = calculate(H({ hand: '1111m 1112m 789s 55z', win: '2m' }));
    expect(r.warnings.join('｜')).toContain('超过 4 张');
  });

  it('4 张相同牌不能当两组对子（不成立七对子，也组不成面子）', () => {
    const r = calculate(H({ hand: '1111m 22p 33p 44s 55s 6z', win: '6z' }));
    expect(r.warnings.join('｜')).toContain('不能和牌');
  });

  it('非法副露（吃 124m）', () => {
    const r = calculate(
      H({ hand: '456p 789s 234s 5z', win: '5z', melds: [['chi', '124m']] }),
    );
    expect(r.warnings.join('｜')).toContain('副露不合法');
  });
});

// ───────────────────────── 点数表（参考图 日麻点数表.png） ─────────────────────────

interface Row {
  han: number;
  fu: number;
  /** 闲家荣和 */
  ronSub: number;
  /** 闲家自摸：庄家付 / 闲家各付 */
  subDealerPay: number;
  subOtherPay: number;
  /** 庄家荣和 */
  ronDealer: number;
  /** 庄家自摸：每家付 */
  dealerEach: number;
}

const M = (
  han: number,
  fu: number,
  ronSub: number,
  subDealerPay: number,
  subOtherPay: number,
  ronDealer: number,
  dealerEach: number,
): Row => ({ han, fu, ronSub, subDealerPay, subOtherPay, ronDealer, dealerEach });

const POINT_TABLE: Row[] = [
  // 20符
  M(2, 20, 1300, 700, 400, 2000, 700),
  M(3, 20, 2600, 1300, 700, 3900, 1300),
  M(4, 20, 5200, 2600, 1300, 7700, 2600),
  // 25符
  M(2, 25, 1600, 800, 400, 2400, 800),
  M(3, 25, 3200, 1600, 800, 4800, 1600),
  M(4, 25, 6400, 3200, 1600, 9600, 3200),
  // 30符
  M(1, 30, 1000, 500, 300, 1500, 500),
  M(2, 30, 2000, 1000, 500, 2900, 1000),
  M(3, 30, 3900, 2000, 1000, 5800, 2000),
  M(4, 30, 7700, 3900, 2000, 11600, 3900),
  // 40符
  M(1, 40, 1300, 700, 400, 2000, 700),
  M(2, 40, 2600, 1300, 700, 3900, 1300),
  M(3, 40, 5200, 2600, 1300, 7700, 2600),
  M(4, 40, 8000, 4000, 2000, 12000, 4000),
  // 50符
  M(1, 50, 1600, 800, 400, 2400, 800),
  M(2, 50, 3200, 1600, 800, 4800, 1600),
  M(3, 50, 6400, 3200, 1600, 9600, 3200),
  M(4, 50, 8000, 4000, 2000, 12000, 4000),
  // 60符
  M(1, 60, 2000, 1000, 500, 2900, 1000),
  M(2, 60, 3900, 2000, 1000, 5800, 2000),
  M(3, 60, 7700, 3900, 2000, 11600, 3900),
  M(4, 60, 8000, 4000, 2000, 12000, 4000),
  // 70符
  M(1, 70, 2300, 1200, 600, 3400, 1200),
  M(2, 70, 4500, 2300, 1200, 6800, 2300),
  M(3, 70, 8000, 4000, 2000, 12000, 4000),
  // 80符
  M(1, 80, 2600, 1300, 700, 3900, 1300),
  M(2, 80, 5200, 2600, 1300, 7700, 2600),
  M(3, 80, 8000, 4000, 2000, 12000, 4000),
  // 90符
  M(1, 90, 2900, 1500, 800, 4400, 1500),
  M(2, 90, 5800, 2900, 1500, 8700, 2900),
  M(3, 90, 8000, 4000, 2000, 12000, 4000),
  // 100符
  M(1, 100, 3200, 1600, 800, 4800, 1600),
  M(2, 100, 6400, 3200, 1600, 9600, 3200),
  M(3, 100, 8000, 4000, 2000, 12000, 4000),
  // 110符
  M(1, 110, 3600, 1800, 900, 5300, 1800),
  M(2, 110, 7100, 3600, 1800, 10600, 3600),
  M(3, 110, 8000, 4000, 2000, 12000, 4000),
  // 5 番以上（符无关）
  M(5, 30, 8000, 4000, 2000, 12000, 4000),
  M(6, 30, 12000, 6000, 3000, 18000, 6000),
  M(7, 30, 12000, 6000, 3000, 18000, 6000),
  M(8, 30, 16000, 8000, 4000, 24000, 8000),
  M(10, 30, 16000, 8000, 4000, 24000, 8000),
  M(11, 30, 24000, 12000, 6000, 36000, 12000),
  M(12, 30, 24000, 12000, 6000, 36000, 12000),
  M(13, 30, 32000, 16000, 8000, 48000, 16000),
];

describe('点数表（对照 日麻点数表.png，无切上满贯）', () => {
  for (const row of POINT_TABLE) {
    it(`${row.han}番${row.fu}符`, () => {
      const subRon = calcPoints(row.han, row.fu, false, false);
      const subTsumo = calcPoints(row.han, row.fu, false, true);
      const dealerRon = calcPoints(row.han, row.fu, true, false);
      const dealerTsumo = calcPoints(row.han, row.fu, true, true);

      expect(subRon.ron, '闲家荣和').toBe(row.ronSub);
      expect(subTsumo.dealerShare, '闲家自摸·庄家付').toBe(row.subDealerPay);
      expect(subTsumo.otherShare, '闲家自摸·闲家付').toBe(row.subOtherPay);
      expect(subTsumo.total, '闲家自摸合计').toBe(row.subDealerPay + row.subOtherPay * 2);
      expect(dealerRon.ron, '庄家荣和').toBe(row.ronDealer);
      expect(dealerTsumo.dealerShare, '庄家自摸·每家付').toBe(row.dealerEach);
      expect(dealerTsumo.total, '庄家自摸合计').toBe(row.dealerEach * 3);
    });
  }
});
