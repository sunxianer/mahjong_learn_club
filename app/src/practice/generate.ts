import { calcPoints, calculate, type PointsDetail } from '../engine/score';
import { format } from '../engine/tiles';
import { doraTileId } from '../engine/yaku';
import type { HandInput, Meld, ScoreResult, Situation, Tile, Wind } from '../engine/types';

export type PracticeMode = 'han' | 'fu' | 'points';
export type Difficulty = 'easy' | 'hard';

/** 判番 / 算符：给一副和牌（引擎实算），问合计番数或符数 */
export interface HandQuestion {
  kind: 'hand';
  mode: 'han' | 'fu';
  level: Difficulty;
  id: string;
  input: HandInput;
  answer: number;
  result: ScoreResult;
}

/** 算点：给番数、符数、庄闲、和牌方式，问和牌者总收入（不含本场 / 供托） */
export interface PointsQuestion {
  kind: 'points';
  mode: 'points';
  level: Difficulty;
  id: string;
  /** 合计番数 = 役番数 + 宝牌番数 */
  han: number;
  /** 宝牌（含赤宝牌）番数；0 = 不计宝牌 */
  dora: number;
  fu: number;
  dealer: boolean;
  tsumo: boolean;
  answer: number;
  detail: PointsDetail;
}

export type Question = HandQuestion | PointsQuestion;

export type Rng = () => number;

/** 可复现的伪随机（mulberry32）：同一 seed 出同一套题，方便测试与复现 */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  const v = list[randInt(rng, list.length)];
  if (v === undefined) throw new Error('pick: 列表为空');
  return v;
}

/**
 * 练习用的场风分布（雀魂四人南场口径）：
 * 东场 / 南场各占大头，西入（西场）很少，**不会出现北场**（西四局打完就结算）。
 */
export function randomRoundWind(rng: Rng): Wind {
  const r = rng();
  if (r < 0.5) return 0; // 东场
  if (r < 0.95) return 1; // 南场
  return 2; // 西入，偶尔
}

/** 随机造一组副露（碰 / 吃），占掉 counts 里的张数；造不出来返回 null */
function randomMeld(rng: Rng, counts: number[], kind: 'pon' | 'chi'): Meld | null {
  if (kind === 'pon') {
    for (let attempt = 0; attempt < 40; attempt++) {
      const id = randInt(rng, 34);
      if ((counts[id] ?? 0) + 3 > 4) continue;
      counts[id] = (counts[id] ?? 0) + 3;
      return { kind: 'pon', tiles: [{ id }, { id }, { id }] };
    }
    return null;
  }
  for (let attempt = 0; attempt < 40; attempt++) {
    const base = randInt(rng, 3) * 9 + randInt(rng, 7);
    if ([0, 1, 2].some((d) => (counts[base + d] ?? 0) + 1 > 4)) continue;
    for (let d = 0; d < 3; d++) counts[base + d] = (counts[base + d] ?? 0) + 1;
    return { kind: 'chi', tiles: [{ id: base }, { id: base + 1 }, { id: base + 2 }] };
  }
  return null;
}

export interface HandInputOptions {
  /** 最多几组副露（默认 2） */
  maxMelds?: number;
  /** 是否随机加立直 / 一发（默认加） */
  allowSituation?: boolean;
  /** 是否随机加入宝牌（宝牌指示牌与赤 5） */
  allowDora?: boolean;
}

/** 某个牌 id 的「上一张」：把它放进宝牌指示牌时，这张牌就是宝牌 */
function indicatorForDoraId(target: number): number | null {
  for (let id = 0; id < 34; id++) {
    if (doraTileId(id) === target) return id;
  }
  return null;
}

/** 随机生成一手能和的牌（含副露、和牌张、和牌方式、自风场风、少量场面役），不合法的返回 null */
export function randomHandInput(rng: Rng, opts: HandInputOptions = {}): HandInput | null {
  const maxMelds = Math.min(2, Math.max(0, opts.maxMelds ?? 2));
  const allowSituation = opts.allowSituation ?? true;
  const allowDora = opts.allowDora ?? false;

  const counts = new Array<number>(34).fill(0);
  const melds: Meld[] = [];
  const meldChoices = maxMelds === 0 ? ([0] as const) : maxMelds === 1 ? ([0, 0, 1] as const) : ([0, 0, 0, 1, 1, 2] as const);
  const meldCount = pick(rng, meldChoices);
  for (let i = 0; i < meldCount; i++) {
    const m = randomMeld(rng, counts, rng() < 0.5 ? 'chi' : 'pon');
    if (!m) return null;
    melds.push(m);
  }

  const setsNeeded = 4 - melds.length;
  const concealed: Tile[] = [];
  for (let i = 0; i < setsNeeded; i++) {
    if (rng() < 0.5) {
      // 刻子
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const id = randInt(rng, 34);
        if ((counts[id] ?? 0) + 3 > 4) continue;
        counts[id] = (counts[id] ?? 0) + 3;
        concealed.push({ id }, { id }, { id });
        placed = true;
      }
      if (!placed) return null;
    } else {
      // 顺子
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const base = randInt(rng, 3) * 9 + randInt(rng, 7);
        if ([0, 1, 2].some((d) => (counts[base + d] ?? 0) + 1 > 4)) continue;
        for (let d = 0; d < 3; d++) counts[base + d] = (counts[base + d] ?? 0) + 1;
        concealed.push({ id: base }, { id: base + 1 }, { id: base + 2 });
        placed = true;
      }
      if (!placed) return null;
    }
  }

  // 雀头
  let pairId = -1;
  for (let attempt = 0; attempt < 40; attempt++) {
    const id = randInt(rng, 34);
    if ((counts[id] ?? 0) + 2 > 4) continue;
    counts[id] = (counts[id] ?? 0) + 2;
    pairId = id;
    break;
  }
  if (pairId === -1) return null;
  concealed.push({ id: pairId }, { id: pairId });

  // 宝牌：随机把一张 5 变成赤 5，和 / 或加 1–2 张宝牌指示牌（保证至少有一处宝牌来源）
  let doraIndicators: Tile[] | undefined;
  if (allowDora) {
    const allTiles: Tile[] = [...concealed, ...melds.flatMap((m) => m.tiles)];
    const fiveIds = [...new Set(allTiles.map((t) => t.id))].filter((id) => id === 4 || id === 13 || id === 22);
    let redAdded = false;
    for (const id of fiveIds) {
      if (rng() >= 0.45) continue;
      const candidates = allTiles.filter((t) => t.id === id && !t.red);
      const target = candidates[randInt(rng, candidates.length)];
      if (target) {
        target.red = true;
        redAdded = true;
      }
    }
    const wantIndicators = redAdded ? rng() < 0.5 : true;
    if (wantIndicators) {
      const distinctIds = [...new Set(allTiles.map((t) => t.id))];
      const k = distinctIds.length >= 2 && rng() < 0.35 ? 2 : 1;
      const pool = [...distinctIds];
      const indicators: Tile[] = [];
      const usedIndicator = new Set<number>();
      while (indicators.length < k && pool.length > 0) {
        const picked = pool.splice(randInt(rng, pool.length), 1)[0];
        if (picked === undefined) break;
        const ind = indicatorForDoraId(picked);
        if (ind === null || usedIndicator.has(ind)) continue;
        usedIndicator.add(ind);
        indicators.push({ id: ind });
      }
      if (indicators.length > 0) doraIndicators = indicators;
    }
  }

  const winTile: Tile = { ...pick(rng, concealed) };
  const winType: 'ron' | 'tsumo' = rng() < 0.5 ? 'ron' : 'tsumo';
  const seatWind = randInt(rng, 4) as Wind;
  const roundWind = randomRoundWind(rng);

  const situation: Situation = {};
  if (allowSituation && melds.length === 0 && rng() < 0.16) {
    situation.riichi = true;
    if (rng() < 0.35) situation.ippatsu = true;
  }

  return {
    concealed,
    melds,
    winTile,
    winType,
    seatWind,
    roundWind,
    situation,
    ...(doraIndicators ? { doraIndicators } : {}),
  };
}

function handKey(input: HandInput): string {
  const s = input.situation ?? {};
  const sit = (['riichi', 'doubleRiichi', 'ippatsu', 'rinshan', 'chankan', 'haitei', 'houtei', 'tenhou', 'chiihou'] as const)
    .filter((k) => s[k])
    .join('+');
  const melds = input.melds.map((m) => `${m.kind}:${format(m.tiles)}`).join(',');
  return [
    melds,
    format(input.concealed),
    `${input.winTile.id}${input.winTile.red ? 'r' : ''}`,
    input.winType,
    `s${input.seatWind}`,
    `w${input.roundWind}`,
    sit,
  ].join('|');
}

function hasSituationYaku(input: HandInput): boolean {
  const s = input.situation ?? {};
  return Boolean(s.riichi || s.doubleRiichi || s.ippatsu);
}

/** 基础档：无立直等场面役，番数低、门清为主；进阶档取其余 */
function handFits(
  mode: 'han' | 'fu',
  level: Difficulty,
  input: HandInput,
  han: number,
): boolean {
  if (mode === 'han') {
    if (level === 'easy') return han >= 1 && han <= 2 && !hasSituationYaku(input);
    return han >= 3 && han <= 8;
  }
  if (han < 1 || han > 4) return false;
  const easy = han <= 2 && input.melds.length === 0 && !hasSituationYaku(input);
  return level === 'easy' ? easy : !easy;
}

/**
 * 判番题（问合计番数）或算符题（问符数）。
 * 只用引擎实算的结果出题：只保留无警告、非役满、至少有一番的牌。
 * seen 用于避免重复（会把新题 id 加进去）。
 */
export function generateHandQuestion(
  mode: 'han' | 'fu',
  rng: Rng,
  seen?: Set<string>,
  level: Difficulty = 'easy',
  withDora = false,
): HandQuestion | null {
  // 算符只问符数，宝牌不影响答案 → 只在判番题里加宝牌
  const useDora = withDora && mode === 'han';
  const opts: HandInputOptions = {
    ...(level === 'easy' ? { maxMelds: mode === 'han' ? 1 : 0, allowSituation: false } : {}),
    allowDora: useDora,
  };
  for (let attempt = 0; attempt < 800; attempt++) {
    const input = randomHandInput(rng, opts);
    if (!input) continue;
    const result = calculate(input);
    if (result.warnings.length > 0) continue;
    if (result.yakumanMultiplier > 0) continue;
    if (result.yaku.length === 0) continue;
    const han = result.hanTotal;
    if (!handFits(mode, level, input, han)) continue;
    const id = handKey(input);
    if (seen?.has(id)) continue;
    seen?.add(id);
    return {
      kind: 'hand',
      mode,
      level,
      id,
      input,
      answer: mode === 'han' ? han : result.fuTotal,
      result,
    };
  }
  return null;
}

const POINT_FU = [30, 40, 50, 60, 70, 80, 90, 100, 110] as const;
const COMMON_FU = [30, 40, 50, 60] as const;
const EASY_POINT_FU = [30, 40, 50] as const;

/** 算点题：随机挑 番数 × 符数 × 庄闲 × 荣和/自摸，答案取引擎算出的总收入 */
export function generatePointsQuestion(
  rng: Rng,
  seen?: Set<string>,
  level: Difficulty = 'easy',
  withDora = false,
): PointsQuestion {
  for (let attempt = 0; attempt < 2000; attempt++) {
    const roll = rng();
    let han: number;
    let fu: number;
    let tsumo: boolean;
    if (roll < 0.08) {
      // 平和自摸：20 符只可能是自摸（2 番起）
      han = pick(rng, [2, 2, 3, 4]);
      fu = 20;
      tsumo = true;
    } else if (roll < 0.2) {
      // 七对子：25 符（2 番起）
      han = pick(rng, [2, 2, 3, 4]);
      fu = 25;
      tsumo = rng() < 0.5;
    } else if (roll < 0.45) {
      // 满贯以上：符不影响点数
      han = pick(rng, [5, 6, 7, 8, 9, 10, 11, 12, 13]);
      fu = pick(rng, COMMON_FU);
      tsumo = rng() < 0.5;
    } else {
      han = pick(rng, [1, 2, 3, 4]);
      fu = pick(rng, POINT_FU);
      tsumo = rng() < 0.5;
    }
    if (fu === 20 && han < 2) continue;
    // 要拆出宝牌番数时，至少有 1 番来自役（不能整手只有宝牌）
    if (withDora && han < 2) continue;

    // 基础档：1–3 番 + 常见符（30/40/50）；进阶档：其余（满贯以上、20/25 符、60 符以上、4 番以上）
    const isEasy = han <= 3 && (EASY_POINT_FU as readonly number[]).includes(fu);
    if (level === 'easy' ? !isEasy : isEasy) continue;

    const dora = withDora ? 1 + randInt(rng, Math.min(2, han - 1)) : 0;
    const dealer = rng() < 0.5;
    const detail = calcPoints(han, fu, dealer, tsumo);
    const id = `${han}-${fu}-${dealer ? 'd' : 'n'}-${tsumo ? 't' : 'r'}-b${dora}`;
    if (seen?.has(id)) continue;
    seen?.add(id);
    return {
      kind: 'points',
      mode: 'points',
      level,
      id,
      han,
      dora,
      fu,
      dealer,
      tsumo,
      answer: detail.total,
      detail,
    };
  }
  throw new Error('算点题生成失败');
}

export function generateQuestion(
  mode: PracticeMode,
  rng: Rng,
  seen?: Set<string>,
  level: Difficulty = 'easy',
  withDora = false,
): Question | null {
  return mode === 'points'
    ? generatePointsQuestion(rng, seen, level, withDora)
    : generateHandQuestion(mode, rng, seen, level, withDora);
}

/** 这题是否含宝牌（用于重练时同步「含宝牌」开关） */
export function questionHasDora(q: Question): boolean {
  if (q.kind === 'points') return q.dora > 0;
  const input = q.input;
  return Boolean(
    input.doraIndicators?.length ||
      input.concealed.some((t) => t.red) ||
      input.melds.some((m) => m.tiles.some((t) => t.red)),
  );
}
