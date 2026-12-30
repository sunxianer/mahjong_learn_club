import type { HandInput, LimitTier, ScoreResult, Tile } from './types';
import { decomposeAll } from './decompose';
import { SITUATION_LABEL, evaluateCandidate, validateSituation, type Candidate } from './yaku';
import { getRules } from './rules';
import { format, tileName } from './tiles';

const ceil100 = (x: number): number => Math.ceil((x - 1e-9) / 100) * 100;

/** 番数 + 符 → 基本点与档位（雀魂口径：无切上满贯） */
export function limitOf(han: number, fu: number): { basic: number; limit: LimitTier | null } {
  const rules = getRules();
  if (han >= 13) {
    return rules.kazoeYakuman ? { basic: 8000, limit: 'yakuman' } : { basic: 6000, limit: 'sanbaiman' };
  }
  if (han >= 11) return { basic: 6000, limit: 'sanbaiman' };
  if (han >= 8) return { basic: 4000, limit: 'baiman' };
  if (han >= 6) return { basic: 3000, limit: 'haneman' };
  if (han >= 5) return { basic: 2000, limit: 'mangan' };
  if (han === 4 && (fu >= 40 || (rules.kiriageMangan && fu >= 30))) return { basic: 2000, limit: 'mangan' };
  if (han === 3 && (fu >= 70 || (rules.kiriageMangan && fu >= 60))) return { basic: 2000, limit: 'mangan' };
  return { basic: fu * 2 ** (han + 2), limit: null };
}

export interface PointsDetail {
  basic: number;
  limit: LimitTier | null;
  /** 荣和时放铳者支付额（向上取整到百位） */
  ron?: number;
  /** 自摸时庄家/闲家各付（上取整到百位） */
  dealerShare?: number;
  otherShare?: number;
  /** 和牌者收入合计（不含本场、供托） */
  total: number;
}

/** 由基本点算支付（庄闲 × 荣和/自摸） */
export function payFromBasic(basic: number, dealer: boolean, tsumo: boolean): PointsDetail {
  if (!tsumo) {
    const ron = dealer ? ceil100(basic * 6) : ceil100(basic * 4);
    return { basic, limit: null, ron, total: ron };
  }
  if (dealer) {
    const each = ceil100(basic * 2);
    return { basic, limit: null, dealerShare: each, otherShare: each, total: each * 3 };
  }
  const dealerShare = ceil100(basic * 2);
  const otherShare = ceil100(basic);
  return { basic, limit: null, dealerShare, otherShare, total: dealerShare + otherShare * 2 };
}

/** 表驱动测试用的纯函数：番数 + 符 → 点数 */
export function calcPoints(han: number, fu: number, dealer: boolean, tsumo: boolean): PointsDetail {
  const { basic, limit } = limitOf(han, fu);
  return { ...payFromBasic(basic, dealer, tsumo), limit };
}

const LIMIT_LABEL: Record<LimitTier, string> = {
  mangan: '满贯',
  haneman: '跳满',
  baiman: '倍满',
  sanbaiman: '三倍满',
  yakuman: '役满',
};

function groupText(ids: number[]): string {
  return format(ids.map((id) => ({ id })));
}

function describeDecomp(c: Candidate): string {
  const d = c.decomposition;
  if (d.type === 'chiitoitsu') return d.pairs.map((p) => groupText([p, p])).join(' / ');
  if (d.type === 'kokushi') return '国士无双';
  const parts = d.sets.map((s) => `${groupText(s.ids)}${s.kan ? '（杠）' : ''}`);
  parts.push(groupText([d.pair, d.pair]));
  return parts.join(' / ');
}

function validate(input: HandInput): string | null {
  const meldCount = input.melds.length;
  const total = input.concealed.length + meldCount * 3;
  if (total !== 14) {
    return `牌数不对：手牌 ${input.concealed.length} 张 + 3×副露 ${meldCount} 组 = ${total}，应为 14`;
  }
  if (!input.concealed.some((t) => t.id === input.winTile.id)) {
    return '和牌张不在手牌里';
  }
  const allTiles: Tile[] = [...input.concealed, ...input.melds.flatMap((m) => m.tiles)];
  const cnt = new Map<number, number>();
  for (const t of allTiles) cnt.set(t.id, (cnt.get(t.id) ?? 0) + 1);
  for (const [id, n] of cnt) {
    if (n > 4) return `牌数不对：${tileName(id)} 出现 ${n} 张，超过 4 张`;
  }
  for (const m of input.melds) {
    const ids = m.tiles.map((t) => t.id).sort((a, b) => a - b);
    if (m.kind === 'chi') {
      const [a, b, c] = ids;
      const ok =
        ids.length === 3 &&
        a !== undefined &&
        b !== undefined &&
        c !== undefined &&
        a < 27 &&
        Math.floor(a / 9) === Math.floor(b / 9) &&
        Math.floor(b / 9) === Math.floor(c / 9) &&
        b === a + 1 &&
        c === a + 2;
      if (!ok) return '副露不合法：吃必须是同花色连续三张';
    } else {
      const need = m.kind === 'pon' ? 3 : 4;
      if (ids.length !== need || new Set(ids).size !== 1) return `副露不合法：${m.kind} 张数或牌不一致`;
    }
  }
  return null;
}

interface Scored {
  basic: number;
  limit: LimitTier | null;
  gross: number;
}

function scoreCandidate(c: Candidate): Scored {
  if (c.yakumanMult > 0) {
    const basic = 8000 * c.yakumanMult;
    return { basic, limit: 'yakuman', gross: basic };
  }
  if (c.yaku.length === 0) return { basic: 0, limit: null, gross: 0 };
  const lim = limitOf(c.han, c.fu);
  return { basic: lim.basic, limit: lim.limit, gross: lim.basic };
}

/**
 * 算点入口（计划 §4.3）。
 * 规则口径见 §3；不改输入、不抛异常，非法输入走 warnings。
 */
export function calculate(input: HandInput): ScoreResult {
  const warnings: string[] = [];
  // 场面状态里前置条件不满足的项（如没有杠却勾了岭上开花）不参与计算，并提示出来
  const situationCheck = validateSituation(input);
  for (const ig of situationCheck.ignored) {
    warnings.push(`已忽略场况「${SITUATION_LABEL[ig.key]}」：${ig.reason}`);
  }
  // 里宝牌只在立直（含两立直）时翻开：没立直就传了指示牌也不计
  if (input.uraDoraIndicators?.length && !(situationCheck.valid.riichi || situationCheck.valid.doubleRiichi)) {
    warnings.push('已忽略里宝牌指示牌：里宝牌只在立直（含两立直）时计算');
  }
  const dealer = input.seatWind === 0;
  const tsumo = input.winType === 'tsumo';
  const kind = input.winType;

  const empty = (): ScoreResult => ({
    hanTotal: 0,
    fuTotal: 0,
    limit: null,
    yakumanMultiplier: 0,
    basicPoints: 0,
    payment: { kind, total: 0 },
    yaku: [],
    fuItems: [],
    decomposition: '',
    breakdown: [],
    warnings,
  });

  const invalid = validate(input);
  if (invalid) {
    warnings.push(invalid);
    return empty();
  }

  const decomps = decomposeAll(input.concealed, input.melds);
  if (decomps.length === 0) {
    warnings.push('不能和牌：这手牌无法组成 4 面子 + 雀头（也不是七对子 / 国士无双）');
    return empty();
  }

  const cands: Candidate[] = [];
  for (const d of decomps) {
    if (d.type === 'standard') {
      d.sets.forEach((s, i) => {
        if (!s.fromMeld && s.ids.includes(input.winTile.id)) {
          cands.push(evaluateCandidate(input, d, { kind: 'set', index: i }));
        }
      });
      if (d.pair === input.winTile.id) {
        cands.push(evaluateCandidate(input, d, { kind: 'pair', index: 0 }));
      }
    } else {
      cands.push(evaluateCandidate(input, d, { kind: 'pair', index: 0 }));
    }
  }

  const best = cands.reduce((a, b) => {
    const sa = scoreCandidate(a);
    const sb = scoreCandidate(b);
    if (sb.gross !== sa.gross) return sb.gross > sa.gross ? b : a;
    if (b.han !== a.han) return b.han > a.han ? b : a;
    return b.fu > a.fu ? b : a;
  });

  if (best.yaku.length === 0) {
    warnings.push('无役：不能和牌（宝牌不算役）');
    return empty();
  }

  const sc = scoreCandidate(best);
  const isYakuman = best.yakumanMult > 0;
  const honba = input.honba ?? 0;
  const sticks = input.riichiSticks ?? 0;
  const basic = sc.basic;

  let payment: ScoreResult['payment'];
  let payText: string;
  let breakdownPay = '';

  if (!tsumo) {
    const raw = dealer ? ceil100(basic * 6) : ceil100(basic * 4);
    const amount = raw + 300 * honba;
    payment = { kind: 'ron', total: amount + 1000 * sticks };
    payText = `${dealer ? '庄家' : '闲家'}荣和 ${amount} 点`;
    if (honba > 0) breakdownPay = `本场 ${honba} 本：+${300 * honba}`;
  } else {
    const dealerShareBase = ceil100(basic * 2);
    const otherShareBase = dealer ? dealerShareBase : ceil100(basic);
    const dealerShare = dealerShareBase + 100 * honba;
    const otherShare = otherShareBase + 100 * honba;
    const perPlayer: { seat: number; amount: number }[] = [];
    for (let seat = 0; seat < 4; seat++) {
      if (seat === input.seatWind) continue;
      perPlayer.push({ seat, amount: seat === 0 ? dealerShare : otherShare });
    }
    const sum = perPlayer.reduce((n, p) => n + p.amount, 0);
    payment = { kind: 'tsumo', total: sum + 1000 * sticks, perPlayer };
    payText = dealer
      ? `庄家自摸 各家 ${dealerShare} 点（共 ${sum}）`
      : `闲家自摸 庄家付 ${dealerShare} / 闲家各付 ${otherShare}（共 ${sum}）`;
    if (honba > 0) breakdownPay = `本场 ${honba} 本：每家 +${100 * honba}`;
  }

  const breakdown: string[] = [];
  breakdown.push(`手牌分解：${describeDecomp(best)}`);
  if (isYakuman) {
    breakdown.push(`役满：${best.yaku.map((y) => `${y.nameZh}${y.note === '双倍役满' ? '×2' : ''}`).join('、')}`);
    breakdown.push(`基本点：8000 × ${best.yakumanMult} = ${basic}（${LIMIT_LABEL.yakuman}）`);
  } else {
    breakdown.push(`役：${best.yaku.map((y) => `${y.nameZh} ${y.han}番`).join('、')}（共 ${best.han} 番）`);
    const sum = best.fuItems.reduce((n, it) => n + it.value, 0);
    breakdown.push(
      `符：${best.fuItems.map((it) => `${it.label} ${it.value}`).join(' + ')} = ${sum} → ${best.fu} 符`,
    );
    breakdown.push(
      `基本点：${best.fu} × 2^(${best.han}+2) = ${basic}${sc.limit ? `（${LIMIT_LABEL[sc.limit]}）` : ''}`,
    );
  }
  breakdown.push(payText);
  if (breakdownPay) breakdown.push(breakdownPay);
  if (sticks > 0) breakdown.push(`供托 ${sticks} 根立直棒：+${1000 * sticks}`);

  return {
    hanTotal: isYakuman ? 0 : best.han,
    fuTotal: isYakuman ? 0 : best.fu,
    limit: sc.limit,
    yakumanMultiplier: best.yakumanMult,
    basicPoints: basic,
    payment,
    yaku: best.yaku,
    fuItems: best.fuItems,
    decomposition: describeDecomp(best),
    breakdown,
    warnings,
  };
}
