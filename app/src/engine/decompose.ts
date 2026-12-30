import type { Meld, Tile } from './types';

export type SetKind = 'shuntsu' | 'koutsu';

/** 引擎内部的面子（杠只记 3 张 id，另用 kan 标记） */
export interface EngineSet {
  kind: SetKind;
  /** 顺子：3 个升序 id；刻子：3 个相同 id */
  ids: number[];
  kan: boolean;
  /** 是否暗（暗刻 / 暗杠）；荣和完成的刻子由 evaluate 时按明刻处理 */
  concealed: boolean;
  fromMeld: boolean;
}

export interface StandardDecomp {
  type: 'standard';
  sets: EngineSet[];
  /** 雀头 id */
  pair: number;
}

export interface ChiitoiDecomp {
  type: 'chiitoitsu';
  pairs: number[];
}

export interface KokushiDecomp {
  type: 'kokushi';
}

export type Decomposition = StandardDecomp | ChiitoiDecomp | KokushiDecomp;

/** 13 种幺九牌 */
export const ORPHANS: readonly number[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

export function countsOf(tiles: Tile[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) {
    if (Number.isInteger(t.id) && t.id >= 0 && t.id <= 33) c[t.id] = (c[t.id] ?? 0) + 1;
  }
  return c;
}

export function meldToSet(m: Meld): EngineSet {
  const ids = m.tiles
    .map((t) => t.id)
    .filter((id) => Number.isInteger(id) && id >= 0 && id <= 33)
    .sort((a, b) => a - b);
  const first = ids[0] ?? 0;
  switch (m.kind) {
    case 'chi':
      return { kind: 'shuntsu', ids, kan: false, concealed: false, fromMeld: true };
    case 'pon':
      return { kind: 'koutsu', ids: [first, first, first], kan: false, concealed: false, fromMeld: true };
    case 'ankan':
      return { kind: 'koutsu', ids: [first, first, first], kan: true, concealed: true, fromMeld: true };
    case 'kakan':
    case 'minkan':
      return { kind: 'koutsu', ids: [first, first, first], kan: true, concealed: false, fromMeld: true };
  }
}

interface RawSet {
  kind: SetKind;
  ids: number[];
}

/** 穷举标准型拆法：setsNeeded 组面子 + 1 雀头 */
function enumerateStandard(
  counts: number[],
  setsNeeded: number,
): { sets: RawSet[]; pair: number }[] {
  const results: { sets: RawSet[]; pair: number }[] = [];
  const c = [...counts];
  const acc: RawSet[] = [];

  const rec = (setsLeft: number, pair: number | null): void => {
    let i = 0;
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      if (setsLeft === 0 && pair !== null) {
        results.push({ sets: acc.map((s) => ({ kind: s.kind, ids: [...s.ids] })), pair });
      }
      return;
    }
    if (setsLeft > 0 && (c[i] ?? 0) >= 3) {
      c[i] = (c[i] ?? 0) - 3;
      acc.push({ kind: 'koutsu', ids: [i, i, i] });
      rec(setsLeft - 1, pair);
      acc.pop();
      c[i] = (c[i] ?? 0) + 3;
    }
    if (
      setsLeft > 0 &&
      i < 27 &&
      i % 9 <= 6 &&
      (c[i + 1] ?? 0) > 0 &&
      (c[i + 2] ?? 0) > 0
    ) {
      c[i] = (c[i] ?? 0) - 1;
      c[i + 1] = (c[i + 1] ?? 0) - 1;
      c[i + 2] = (c[i + 2] ?? 0) - 1;
      acc.push({ kind: 'shuntsu', ids: [i, i + 1, i + 2] });
      rec(setsLeft - 1, pair);
      acc.pop();
      c[i] = (c[i] ?? 0) + 1;
      c[i + 1] = (c[i + 1] ?? 0) + 1;
      c[i + 2] = (c[i + 2] ?? 0) + 1;
    }
    if (pair === null && (c[i] ?? 0) >= 2) {
      c[i] = (c[i] ?? 0) - 2;
      rec(setsLeft, i);
      c[i] = (c[i] ?? 0) + 2;
    }
  };

  rec(setsNeeded, null);
  return results;
}

function isChiitoi(counts: number[]): boolean {
  let pairs = 0;
  let total = 0;
  for (const n of counts) {
    total += n;
    if (n === 0) continue;
    if (n !== 2) return false;
    pairs++;
  }
  return total === 14 && pairs === 7;
}

function isKokushi(counts: number[]): boolean {
  let total = 0;
  let hasPair = 0;
  for (let i = 0; i < 34; i++) {
    const n = counts[i] ?? 0;
    total += n;
    if (n === 0) continue;
    if (!ORPHANS.includes(i)) return false;
    if (n === 2) hasPair++;
    else if (n !== 1) return false;
  }
  return total === 14 && hasPair === 1;
}

/**
 * 列出全部合法拆法（标准型 / 七对子 / 国士）。
 * concealed 含和牌张；melds 每组按 3 张计入 14 张。
 */
export function decomposeAll(concealed: Tile[], melds: Meld[]): Decomposition[] {
  const out: Decomposition[] = [];
  const counts = countsOf(concealed);
  const setsNeeded = 4 - melds.length;
  if (setsNeeded < 0) return out;

  const meldSets = melds.map(meldToSet);

  for (const raw of enumerateStandard(counts, setsNeeded)) {
    const sets: EngineSet[] = [
      ...raw.sets.map<EngineSet>((s) => ({
        kind: s.kind,
        ids: s.ids,
        kan: false,
        concealed: true,
        fromMeld: false,
      })),
      ...meldSets.map((s) => ({ ...s, ids: [...s.ids] })),
    ];
    out.push({ type: 'standard', sets, pair: raw.pair });
  }

  if (melds.length === 0 && isChiitoi(counts)) {
    const pairs: number[] = [];
    counts.forEach((n, id) => {
      if (n === 2) pairs.push(id);
    });
    out.push({ type: 'chiitoitsu', pairs });
  }

  if (melds.length === 0 && isKokushi(counts)) {
    out.push({ type: 'kokushi' });
  }

  return out;
}
