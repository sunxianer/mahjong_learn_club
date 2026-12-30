import type { FuItem, HandInput, Meld, Situation, Wind, YakuHit } from './types';
import type { Decomposition } from './decompose';
import { ORPHANS, countsOf } from './decompose';
import { getRules } from './rules';
import { computeFu, type FuSetInfo, type WaitType } from './fu';
import { YAKU_BY_ID } from '../data/yaku';

export interface WinTarget {
  kind: 'set' | 'pair';
  /** WinTarget.kind === 'set' 时有效 */
  index: number;
}

export interface Candidate {
  /** 展示用役种列表（役满时为役满条目） */
  yaku: YakuHit[];
  /** 常规番数合计（含宝牌）；役满时为 0 */
  han: number;
  /** 役满倍数合计（0 表示非役满） */
  yakumanMult: number;
  fu: number;
  fuItems: FuItem[];
  decomposition: Decomposition;
  win: WinTarget;
}

interface Hit {
  id: string;
  han: number;
}

const RYUUIISOU_IDS = new Set([19, 20, 21, 23, 25, 32]); // 2s 3s 4s 6s 8s 发
const CHUUREN_BASE = [3, 1, 1, 1, 1, 1, 1, 1, 3];

export const isHonor = (id: number): boolean => id >= 27;
export const isTerminal = (id: number): boolean => id < 27 && (id % 9 === 0 || id % 9 === 8);
export const isSimple = (id: number): boolean => !isHonor(id) && !isTerminal(id);
export const isTerminalOrHonor = (id: number): boolean => isHonor(id) || isTerminal(id);
export const isDragon = (id: number): boolean => id >= 31 && id <= 33;
export const isWind = (id: number): boolean => id >= 27 && id <= 30;

function isValueTile(id: number, seat: number, round: number): boolean {
  if (isDragon(id)) return true;
  if (isWind(id)) return id - 27 === seat || id - 27 === round;
  return false;
}

function displayName(id: string): string {
  if (id === 'dora') return '宝牌';
  if (id === 'ura-dora') return '里宝牌';
  if (id === 'aka-dora') return '赤宝牌';
  return YAKU_BY_ID.get(id)?.nameZh ?? id;
}

/** 宝牌指示牌 → 宝牌 id */
export function doraTileId(indicator: number): number {
  if (indicator < 27) {
    const suit = Math.floor(indicator / 9);
    const n = ((indicator % 9) + 1) % 9;
    return suit * 9 + n;
  }
  if (indicator <= 30) return 27 + ((indicator - 27 + 1) % 4);
  return 31 + ((indicator - 31 + 1) % 3);
}

/** 和牌张落在哪个形状上，决定听牌形与符 */
export function getWaitType(decomp: Decomposition, win: WinTarget, winId: number): WaitType {
  if (decomp.type !== 'standard') return 'tanki';
  if (win.kind === 'pair') return 'tanki';
  const s = decomp.sets[win.index];
  if (!s) return 'tanki';
  if (s.kind === 'koutsu') return 'shanpon';
  const a = s.ids[0] ?? 0;
  const b = s.ids[1] ?? 0;
  const c = s.ids[2] ?? 0;
  if (winId === b) return 'kanchan';
  if (winId === a) return a % 9 === 6 ? 'penchan' : 'ryanmen';
  if (winId === c) return a % 9 === 0 ? 'penchan' : 'ryanmen';
  return 'tanki';
}

export const SITUATION_LABEL: Record<keyof Situation, string> = {
  riichi: '立直',
  doubleRiichi: '两立直',
  ippatsu: '一发',
  rinshan: '岭上开花',
  chankan: '抢杠',
  haitei: '海底摸月',
  houtei: '河底捞鱼',
  tenhou: '天和',
  chiihou: '地和',
};

/** 校验场面状态只需要这几项输入（计算器和引擎共用） */
export interface SituationContext {
  melds: Meld[];
  winType: 'ron' | 'tsumo';
  seatWind: Wind;
  situation?: Situation;
}

/** 场面状态的校验顺序：被依赖 / 会冲突的项排在前面 */
export const SITUATION_ORDER: (keyof Situation)[] = [
  'doubleRiichi',
  'riichi',
  'rinshan',
  'ippatsu',
  'chankan',
  'haitei',
  'houtei',
  'tenhou',
  'chiihou',
];

/**
 * 某一项场面状态在当前牌况下能不能成立：
 * 能成立返回 null；不能成立返回原因（中文短句，界面用作提示，引擎用 warnings）。
 * 例：岭上开花必须自摸 + 至少一组杠；抢杠必须荣和；立直必须门清。
 */
export function situationBlockReason(ctx: SituationContext, key: keyof Situation): string | null {
  const s = ctx.situation ?? {};
  const menzen = ctx.melds.every((m) => m.kind === 'ankan');
  const hasKan = ctx.melds.some((m) => m.kind === 'ankan' || m.kind === 'minkan' || m.kind === 'kakan');
  switch (key) {
    case 'riichi':
      if (!menzen) return '立直需门清（有吃 / 碰 / 明杠 / 加杠时不能立直）';
      if (s.doubleRiichi) return '「立直」与「两立直」不能同时选';
      return null;
    case 'doubleRiichi':
      if (!menzen) return '两立直需门清（有吃 / 碰 / 明杠 / 加杠时不能立直）';
      return null;
    case 'ippatsu':
      if (!menzen) return '一发需门清';
      if (!s.riichi && !s.doubleRiichi) return '「一发」需先选「立直」或「两立直」';
      if (s.rinshan) return '「一发」与「岭上开花」不能同时成立（杠会中断一发）';
      return null;
    case 'rinshan':
      if (ctx.winType !== 'tsumo') return '岭上开花是杠后补牌自摸，和牌方式需为「自摸」';
      if (!hasKan) return '岭上开花需先有至少一组杠（明杠 / 暗杠 / 加杠）';
      if (s.haitei) return '「岭上开花」与「海底摸月」不能同时成立';
      return null;
    case 'chankan':
      if (ctx.winType !== 'ron') return '抢杠是荣和（抢别家加杠的那张），和牌方式需为「荣和」';
      return null;
    case 'haitei':
      if (ctx.winType !== 'tsumo') return '海底摸月是自摸，和牌方式需为「自摸」';
      if (s.rinshan) return '「海底摸月」与「岭上开花」不能同时成立';
      return null;
    case 'houtei':
      if (ctx.winType !== 'ron') return '河底捞鱼是荣和，和牌方式需为「荣和」';
      return null;
    case 'tenhou':
      if (ctx.seatWind !== 0) return '天和只能是庄家（自风为东）';
      if (ctx.winType !== 'tsumo') return '天和是配牌自摸，和牌方式需为「自摸」';
      if (ctx.melds.length > 0) return '天和时不能有副露';
      return null;
    case 'chiihou':
      if (ctx.seatWind === 0) return '地和只能是闲家（自风非东）';
      if (ctx.winType !== 'tsumo') return '地和是第一巡自摸，和牌方式需为「自摸」';
      if (ctx.melds.length > 0) return '地和时不能有副露';
      return null;
    default:
      return null;
  }
}

/** 把输入里的场面状态过一遍校验：返回生效的项 + 被忽略的项与原因 */
export function validateSituation(input: Pick<HandInput, 'melds' | 'winType' | 'seatWind' | 'situation'>): {
  valid: Situation;
  ignored: { key: keyof Situation; reason: string }[];
} {
  const raw: Situation = input.situation ?? {};
  const valid: Situation = {};
  const ignored: { key: keyof Situation; reason: string }[] = [];
  for (const key of SITUATION_ORDER) {
    if (!raw[key]) continue;
    const reason = situationBlockReason(
      { melds: input.melds, winType: input.winType, seatWind: input.seatWind, situation: valid },
      key,
    );
    if (reason) ignored.push({ key, reason });
    else valid[key] = true;
  }
  return { valid, ignored };
}

/** 立直、一发、自摸、岭上、抢杠、海底、河底（与拆法无关的场面役） */
function situationYaku(input: HandInput, menzen: boolean): Hit[] {
  const s: Situation = input.situation ?? {};
  const hits: Hit[] = [];
  if (menzen && (s.riichi || s.doubleRiichi)) {
    if (s.doubleRiichi) hits.push({ id: 'double-riichi', han: 2 });
    else hits.push({ id: 'riichi', han: 1 });
  }
  if (s.ippatsu) hits.push({ id: 'ippatsu', han: 1 });
  if (menzen && input.winType === 'tsumo' && !s.rinshan) hits.push({ id: 'menzen-tsumo', han: 1 });
  if (s.rinshan) hits.push({ id: 'rinshan', han: 1 });
  if (s.chankan) hits.push({ id: 'chankan', han: 1 });
  if (s.haitei && input.winType === 'tsumo') hits.push({ id: 'haitei', han: 1 });
  if (s.houtei && input.winType === 'ron') hits.push({ id: 'houtei', han: 1 });
  return hits;
}

function yakumanList(
  input: HandInput,
  decomp: Decomposition,
  win: WinTarget,
  menzen: boolean,
  allIds: number[],
  counts: number[],
  isConcealedSet: (i: number) => boolean,
): { hits: { id: string; mult: number }[]; mult: number } {
  const s: Situation = input.situation ?? {};
  const tsumo = input.winType === 'tsumo';
  const hits: { id: string; mult: number }[] = [];
  const doubles: readonly string[] = getRules().doubleYakuman;
  const add = (id: string) => hits.push({ id, mult: doubles.includes(id) ? 2 : 1 });

  if (s.tenhou && tsumo && input.seatWind === 0) add('tenhou');
  if (s.chiihou && tsumo && input.seatWind !== 0) add('chiihou');

  // 由牌面本身决定的役满（与拆法无关的几条）
  if (allIds.every(isHonor)) add('tsuuiisou');
  if (allIds.every((id) => RYUUIISOU_IDS.has(id))) add('ryuuiisou');
  if (allIds.every(isTerminal)) add('chinroutou');

  if (decomp.type === 'kokushi') {
    // 和牌前正好是 13 种幺九各一张 → 国士十三面（双倍）
    const pre = [...counts];
    pre[input.winTile.id] = (pre[input.winTile.id] ?? 0) - 1;
    const thirteen = ORPHANS.every((o) => pre[o] === 1);
    add(thirteen ? 'kokushi-13' : 'kokushi');
  }

  if (decomp.type === 'standard') {
    const koutsuIds = decomp.sets.filter((x) => x.kind === 'koutsu').map((x) => x.ids[0] ?? 0);
    const hasKoutsu = (id: number) => koutsuIds.includes(id);
    const dragons = [31, 32, 33].filter(hasKoutsu).length;
    if (dragons === 3) add('daisangen');

    const winds = [27, 28, 29, 30].filter(hasKoutsu).length;
    if (winds === 4) add('daisuushii');
    else if (winds === 3 && isWind(decomp.pair)) add('shousuushii');

    if (decomp.sets.filter((x) => x.kan).length === 4) add('suukantsu');

    // 四暗刻（含暗杠）；单骑听牌为双倍
    if (
      menzen &&
      decomp.sets.length === 4 &&
      decomp.sets.every((x, i) => x.kind === 'koutsu' && isConcealedSet(i))
    ) {
      add(win.kind === 'pair' ? 'suuankou-tanki' : 'suuankou');
    }

    // 九莲宝灯
    if (menzen && decomp.sets.length === 4 && allIds.length === 14) {
      const first = allIds[0] ?? 0;
      const suitBase = Math.floor(first / 9);
      const sameSuit = allIds.every((id) => id < 27 && Math.floor(id / 9) === suitBase);
      if (sameSuit) {
        const rel = counts.slice(suitBase * 9, suitBase * 9 + 9);
        const ok = CHUUREN_BASE.every((b, i) => (rel[i] ?? 0) >= b) && rel.reduce((a, b) => a + b, 0) === 14;
        if (ok) {
          const pre = [...rel];
          const wi = Math.floor(input.winTile.id / 9) === suitBase ? input.winTile.id % 9 : -1;
          if (wi >= 0) pre[wi] = (pre[wi] ?? 0) - 1;
          const junsei = pre.every((n, i) => n === CHUUREN_BASE[i]);
          add(junsei ? 'junsei-chuuren' : 'chuuren');
        }
      }
    }
  }

  return { hits, mult: hits.reduce((n, h) => n + h.mult, 0) };
}

function regularYaku(
  input: HandInput,
  decomp: Decomposition,
  menzen: boolean,
  allIds: number[],
  isConcealedSet: (i: number) => boolean,
  wait: WaitType,
): Hit[] {
  const seat = input.seatWind;
  const round = input.roundWind;
  const hits: Hit[] = [];

  if (decomp.type === 'chiitoitsu') {
    hits.push({ id: 'chiitoitsu', han: 2 });
  }

  if (decomp.type === 'standard') {
    const sets = decomp.sets;
    const pair = decomp.pair;
    const koutsuIdx: number[] = [];
    sets.forEach((x, i) => {
      if (x.kind === 'koutsu') koutsuIdx.push(i);
    });
    const seqStarts = sets.filter((x) => x.kind === 'shuntsu').map((x) => x.ids[0] ?? 0);
    const seqSet = new Set(seqStarts);

    // 役牌
    for (const i of koutsuIdx) {
      const id = sets[i]?.ids[0] ?? 0;
      if (isDragon(id)) hits.push({ id: 'yakuhai-sangen', han: 1 });
      if (isWind(id)) {
        const w = id - 27;
        if (w === seat) hits.push({ id: 'yakuhai-jikaze', han: 1 });
        if (w === round) hits.push({ id: 'yakuhai-bakaze', han: 1 });
      }
    }

    // 平和
    if (
      menzen &&
      sets.length === 4 &&
      sets.every((x) => x.kind === 'shuntsu') &&
      !isValueTile(pair, seat, round) &&
      wait === 'ryanmen'
    ) {
      hits.push({ id: 'pinfu', han: 1 });
    }

    // 一杯口 / 二杯口
    if (menzen) {
      const freq = new Map<number, number>();
      for (const st of seqStarts) freq.set(st, (freq.get(st) ?? 0) + 1);
      let pairs = 0;
      for (const n of freq.values()) pairs += Math.floor(n / 2);
      if (pairs >= 2) hits.push({ id: 'ryanpeikou', han: 3 });
      else if (pairs === 1) hits.push({ id: 'iipeikou', han: 1 });
    }

    // 三色同顺
    for (let rel = 0; rel < 7; rel++) {
      if (seqSet.has(rel) && seqSet.has(rel + 9) && seqSet.has(rel +18)) {
        hits.push({ id: 'sanshoku-doujun', han: menzen ? 2 : 1 });
        break;
      }
    }

    // 一气通贯
    for (let suit = 0; suit < 3; suit++) {
      const base = suit * 9;
      if (seqSet.has(base) && seqSet.has(base + 3) && seqSet.has(base + 6)) {
        hits.push({ id: 'ittsuu', han: menzen ? 2 : 1 });
        break;
      }
    }

    // 混全带幺九 / 纯全带幺九
    if (seqStarts.length >= 1) {
      const allSetsOk = sets.every((x) => {
        if (x.kind === 'shuntsu') {
          const st = (x.ids[0] ?? 0) % 9;
          return st === 0 || st === 6;
        }
        return isTerminalOrHonor(x.ids[0] ?? 0);
      });
      if (allSetsOk && isTerminalOrHonor(pair)) {
        const hasHonor = allIds.some(isHonor);
        if (hasHonor) hits.push({ id: 'chanta', han: menzen ? 2 : 1 });
        else hits.push({ id: 'junchan', han: menzen ? 3 : 2 });
      }
    }

    // 对对和 / 三暗刻 / 三杠子 / 三色同刻
    if (koutsuIdx.length === 4) hits.push({ id: 'toitoi', han: 2 });
    if (koutsuIdx.filter((i) => isConcealedSet(i)).length >= 3) hits.push({ id: 'sanankou', han: 2 });
    if (sets.filter((x) => x.kan).length >= 3) hits.push({ id: 'sankantsu', han: 2 });
    const koutsuNums = koutsuIdx.map((i) => sets[i]?.ids[0] ?? 0);
    for (let rel = 0; rel < 9; rel++) {
      if (koutsuNums.includes(rel) && koutsuNums.includes(rel + 9) && koutsuNums.includes(rel + 18)) {
        hits.push({ id: 'sanshoku-doukou', han: 2 });
        break;
      }
    }

    // 小三元
    const dragonKoutsu = koutsuIdx.filter((i) => isDragon(sets[i]?.ids[0] ?? 0)).length;
    if (dragonKoutsu === 2 && isDragon(pair)) hits.push({ id: 'shousangen', han: 2 });
  }

  // 与拆法无关的字面役：断幺九 / 混老头 / 混一色 / 清一色
  // 断幺九：副露（食下）时是否成立看 R02 食断
  if (allIds.every(isSimple) && (menzen || getRules().kuitan)) hits.push({ id: 'tanyao', han: 1 });
  if (allIds.every(isTerminalOrHonor)) hits.push({ id: 'honroutou', han: 2 });

  const suitSet = new Set<number>();
  let hasHonorTile = false;
  for (const id of allIds) {
    if (id >= 27) hasHonorTile = true;
    else suitSet.add(Math.floor(id / 9));
  }
  if (suitSet.size === 1) {
    if (hasHonorTile) hits.push({ id: 'honitsu', han: menzen ? 3 : 2 });
    else hits.push({ id: 'chinitsu', han: menzen ? 6 : 5 });
  }

  return hits;
}

/**
 * 对「某一种拆法 + 和牌张落在某个组」打分所需的全部材料。
 */
export function evaluateCandidate(input: HandInput, decomp: Decomposition, win: WinTarget): Candidate {
  const winId = input.winTile.id;
  const tsumo = input.winType === 'tsumo';
  const menzen = input.melds.every((m) => m.kind === 'ankan');
  const concealedCounts = countsOf(input.concealed);
  const allIds = [
    ...input.concealed.map((t) => t.id),
    ...input.melds.flatMap((m) => m.tiles.map((t) => t.id)),
  ];
  const allTiles = [...input.concealed, ...input.melds.flatMap((m) => m.tiles)];
  const wait = getWaitType(decomp, win, winId);

  // 场面状态先校验：前置条件不满足的项（例如没有杠却勾了岭上开花）在这里就被忽略
  const situation = validateSituation(input).valid;
  const evalInput: HandInput = { ...input, situation };

  const sets = decomp.type === 'standard' ? decomp.sets : [];

  /** 该面子是否按暗刻/暗杠计（荣和完成的刻子按明刻） */
  const isConcealedSet = (i: number): boolean => {
    const s = sets[i];
    if (!s) return false;
    if (!s.concealed) return false;
    if (!tsumo && win.kind === 'set' && win.index === i && s.kind === 'koutsu' && !s.kan) return false;
    return true;
  };

  // 役满优先
  const yk = yakumanList(evalInput, decomp, win, menzen, allIds, concealedCounts, isConcealedSet);
  if (yk.mult > 0) {
    const yaku: YakuHit[] = yk.hits.map((h) => ({
      id: h.id,
      nameZh: displayName(h.id),
      han: 0,
      note: h.mult === 2 ? '双倍役满' : '役满',
    }));
    return { yaku, han: 0, yakumanMult: yk.mult, fu: 0, fuItems: [], decomposition: decomp, win };
  }

  const hits: Hit[] = [];
  if (decomp.type !== 'kokushi') {
    hits.push(...regularYaku(input, decomp, menzen, allIds, isConcealedSet, wait));
  }
  hits.push(...situationYaku(evalInput, menzen));

  if (hits.length === 0) {
    return { yaku: [], han: 0, yakumanMult: 0, fu: 0, fuItems: [], decomposition: decomp, win };
  }

  // 宝牌（不算役，仅加番）：表宝牌 / 里宝牌（仅立直·两立直时计入）/ 赤宝牌分开统计
  const doraIds = (input.doraIndicators ?? []).map((t) => doraTileId(t.id));
  let doraCount = 0;
  for (const t of allTiles) if (doraIds.includes(t.id)) doraCount += 1;

  const riichiActive = Boolean(evalInput.situation?.riichi || evalInput.situation?.doubleRiichi);
  const uraIds = riichiActive ? (input.uraDoraIndicators ?? []).map((t) => doraTileId(t.id)) : [];
  let uraCount = 0;
  for (const t of allTiles) if (uraIds.includes(t.id)) uraCount += 1;

  const akaCount = getRules().akaDora ? allTiles.filter((t) => t.red).length : 0;

  const yaku: YakuHit[] = hits.map((h) => ({ id: h.id, nameZh: displayName(h.id), han: h.han }));
  if (doraCount > 0) yaku.push({ id: 'dora', nameZh: '宝牌', han: doraCount });
  if (uraCount > 0) yaku.push({ id: 'ura-dora', nameZh: '里宝牌', han: uraCount });
  if (akaCount > 0) yaku.push({ id: 'aka-dora', nameZh: '赤宝牌', han: akaCount });

  const han = hits.reduce((n, h) => n + h.han, 0) + doraCount + uraCount + akaCount;

  // 符
  const fuSets: FuSetInfo[] =
    decomp.type === 'standard'
      ? decomp.sets.map((s, i) => ({
          kind: s.kind,
          kan: s.kan,
          concealed: s.kind === 'koutsu' ? isConcealedSet(i) : false,
          terminalOrHonor: isTerminalOrHonor(s.ids[0] ?? 0),
        }))
      : [];
  const pinfu = hits.some((h) => h.id === 'pinfu');
  const fu = computeFu({
    chiitoi: decomp.type === 'chiitoitsu',
    pinfu,
    tsumo,
    menzen,
    wait,
    pair: decomp.type === 'standard' ? decomp.pair : -1,
    seatWind: input.seatWind,
    roundWind: input.roundWind,
    sets: fuSets,
  });

  return {
    yaku,
    han,
    yakumanMult: 0,
    fu: fu.total,
    fuItems: fu.items,
    decomposition: decomp,
    win,
  };
}
