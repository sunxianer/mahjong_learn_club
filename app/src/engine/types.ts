/**
 * 引擎对外契约（计划 §4）。
 * 改字段 = 升文档版本（§4 是 P1/P2 共用契约）。
 */

/** 牌：id 0-26 为万/筒/索，27-33 为东南西北白发中；red 表示赤 5 */
export interface Tile {
  id: number;
  red?: boolean;
}

/** 0=东 1=南 2=西 3=北 */
export type Wind = 0 | 1 | 2 | 3;

export type MeldType = 'chi' | 'pon' | 'ankan' | 'minkan' | 'kakan';

export interface Meld {
  kind: MeldType;
  tiles: Tile[];
}

/**
 * 和牌时的场面状态（不属于牌本身，但影响役种）。
 * 由牌盘UI / 练习出题给出；未写的字段一律按不成立处理。
 */
export interface Situation {
  riichi?: boolean;
  doubleRiichi?: boolean;
  ippatsu?: boolean;
  /** 岭上开花（杠后补牌自摸） */
  rinshan?: boolean;
  /** 抢杠（荣和别家加杠的那张） */
  chankan?: boolean;
  /** 海底摸月（最后一张自摸） */
  haitei?: boolean;
  /** 河底捞鱼（最后一张放铳） */
  houtei?: boolean;
  /** 天和（庄家配牌和牌） */
  tenhou?: boolean;
  /** 地和（闲家第一巡自摸） */
  chiihou?: boolean;
}

export interface HandInput {
  /** 含和牌张，14 张（有副露时相应减少） */
  concealed: Tile[];
  melds: Meld[];
  /** 和牌张：决定听牌形符数与门前荣和 */
  winTile: Tile;
  winType: 'tsumo' | 'ron';
  seatWind: Wind;
  roundWind: Wind;
  /** 宝牌指示牌（不填 = 无宝牌） */
  doraIndicators?: Tile[];
  /** 里宝牌指示牌：只在立直 / 两立直时计入，未立直会被忽略（引擎会给 warning） */
  uraDoraIndicators?: Tile[];
  honba?: number;
  riichiSticks?: number;
  /** 和牌场面状态（立直、一发、岭上、海底……） */
  situation?: Situation;
}

export interface YakuHit {
  id: string;
  nameZh: string;
  /** 实际计得的番数（已做门清/食下换算） */
  han: number;
  note?: string;
}

export interface FuItem {
  label: string;
  value: number;
}

export type LimitTier = 'mangan' | 'haneman' | 'baiman' | 'sanbaiman' | 'yakuman';

export interface ScoreResult {
  /** 含宝牌，不含役满倍数 */
  hanTotal: number;
  fuTotal: number;
  limit: LimitTier | null;
  yakumanMultiplier: number;
  basicPoints: number;
  payment: {
    kind: 'ron' | 'tsumo';
    total: number;
    perPlayer?: { seat: number; amount: number }[];
  };
  yaku: YakuHit[];
  fuItems: FuItem[];
  decomposition: string;
  breakdown: string[];
  warnings: string[];
}

/** 番种条目（计划 §4.4） */
export interface YakuDef {
  /** kebab-case：riichi / menzen-tsumo / chiitoitsu ... */
  id: string;
  nameZh: string;
  nameJa: string;
  nameEn: string;
  /** 别称，供站内检索 */
  aliases: string[];
  /** 门清番数；役满填 0 */
  hanClosed: number;
  /** 食下番数；0 表示仅门清 */
  hanOpen: number;
  /** 役满倍数：0 普通役，1 役满，2 双倍役满 */
  yakuman: 0 | 1 | 2;
  desc: string;
  /** 示例牌型：hand 为 13 张手牌（不含和牌张），按面子分组、空格分隔；winTile 单独给出；须满足 手牌 + 和牌张 + 3×副露 = 14 */
  example?: {
    hand: string;
    melds?: string[];
    winTile?: string;
  };
  pitfalls?: string[];
  /** '一番' '二番' '三番' '六番' '役满' '双倍役满' '门清' '食下可' ... */
  tags: string[];
  /** R13 古役标记：v1 默认不启用，不进默认列表 */
  legacy?: boolean;
}
