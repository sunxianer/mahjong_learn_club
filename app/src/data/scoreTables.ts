import { calcPoints, type PointsDetail } from '../engine/score';
import type { LimitTier } from '../engine/types';

/** 速查表的符数行（与参考图 `日麻点数表.png` 一致） */
export const FU_ROWS = [20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110] as const;
export const HAN_COLS = [1, 2, 3, 4] as const;

export interface TableCell {
  /** 荣和时放铳者支付；20 符只有自摸形，故为 null */
  ron: number | null;
  /** 自摸时每家/庄家付的点数（已进位到百位） */
  dealerShare: number;
  otherShare: number;
  /** 非空表示这一格已封顶（满贯以上） */
  limit: LimitTier | null;
}

/** 这个「番 × 符」组合在实战中是否存在 */
export function isCellValid(han: number, fu: number): boolean {
  if (fu < 20) return false;
  if (fu === 20) return han >= 2; // 20 符只有平和自摸，2 番起
  if (fu === 25) return han >= 2; // 25 符是七对子，2 番起
  return fu % 10 === 0;
}

/** 由引擎实时算出一格（庄闲由 dealer 决定） */
export function buildCell(han: number, fu: number, dealer: boolean): TableCell | null {
  if (!isCellValid(han, fu)) return null;
  const tsumo: PointsDetail = calcPoints(han, fu, dealer, true);
  const ron: PointsDetail = calcPoints(han, fu, dealer, false);
  return {
    ron: fu === 20 ? null : (ron.ron ?? null),
    dealerShare: tsumo.dealerShare ?? 0,
    otherShare: tsumo.otherShare ?? 0,
    limit: ron.limit ?? tsumo.limit,
  };
}

export interface TableRow {
  fu: number;
  /** 依次对应 HAN_COLS（1–4 番） */
  cells: (TableCell | null)[];
}

/** 亲家 / 子家 1–4 番 × 20–110 符点数表 */
export function buildFuTable(dealer: boolean): TableRow[] {
  return FU_ROWS.map((fu) => ({
    fu,
    cells: HAN_COLS.map((han) => buildCell(han, fu, dealer)),
  }));
}

export interface LimitRow {
  key: string;
  name: string;
  /** 番数区间文字 */
  range: string;
  dealer: TableCell;
  nonDealer: TableCell;
}

function limitCell(han: number, dealer: boolean): TableCell {
  const tsumo = calcPoints(han, 30, dealer, true);
  const ron = calcPoints(han, 30, dealer, false);
  return {
    ron: ron.ron ?? null,
    dealerShare: tsumo.dealerShare ?? 0,
    otherShare: tsumo.otherShare ?? 0,
    limit: ron.limit ?? tsumo.limit,
  };
}

/** 满贯以上档位（只看番数，与符无关） */
export function buildLimitRows(): LimitRow[] {
  const defs: { key: string; name: string; range: string; han: number }[] = [
    { key: 'mangan', name: '满贯', range: '5 番', han: 5 },
    { key: 'haneman', name: '跳满', range: '6–7 番', han: 6 },
    { key: 'baiman', name: '倍满', range: '8–10 番', han: 8 },
    { key: 'sanbaiman', name: '三倍满', range: '11–12 番', han: 11 },
    { key: 'yakuman', name: '役满', range: '13 番以上', han: 13 },
  ];
  return defs.map((d) => ({
    key: d.key,
    name: d.name,
    range: d.range,
    dealer: limitCell(d.han, true),
    nonDealer: limitCell(d.han, false),
  }));
}

export const LIMIT_NAME: Record<LimitTier, string> = {
  mangan: '满贯',
  haneman: '跳满',
  baiman: '倍满',
  sanbaiman: '三倍满',
  yakuman: '役满',
};

/** 自摸一行文字：亲家「每家付」、子家「闲家各付 / 庄家付」 */
export function tsumoTuple(cell: TableCell, dealer: boolean): string {
  return dealer ? `${cell.dealerShare}` : `${cell.otherShare}/${cell.dealerShare}`;
}
