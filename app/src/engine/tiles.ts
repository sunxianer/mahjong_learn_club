import type { Tile } from './types';

/**
 * 可读记法（计划 §4.1）：
 *   m=万 p=筒 s=索 z=字(1东2南3西4北5白6发7中)，0 表示赤 5
 *   例：123m456p789s11z  012m345p678s11z
 */

const SUIT_BASE: Readonly<Record<string, number>> = { m: 0, p: 9, s: 18, z: 27 };

const HONOR_NAMES = ['东', '南', '西', '北', '白', '发', '中'] as const;

export function isHonor(id: number): boolean {
  return id >= 27;
}

export function isTerminal(id: number): boolean {
  if (id >= 27) return false;
  const n = id % 9;
  return n === 0 || n === 8;
}

export function isSimple(id: number): boolean {
  return !isHonor(id) && !isTerminal(id);
}

/** 展开为完整解析结果；花牌/非法字符直接抛错 */
export function parse(notation: string): Tile[] {
  const src = notation.replace(/\s+/g, '').toLowerCase();
  const tiles: Tile[] = [];
  let buf = '';

  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (ch >= '0' && ch <= '9') {
      buf += ch;
      continue;
    }
    const base = SUIT_BASE[ch];
    if (base === undefined) {
      throw new Error(`无法解析「${notation}」：非法字符 "${ch}"`);
    }
    if (buf === '') {
      throw new Error(`无法解析「${notation}」：花色 "${ch}" 前缺少数字`);
    }
    for (const d of buf) {
      tiles.push(makeTile(base, ch, d, notation));
    }
    buf = '';
  }

  if (buf !== '') {
    throw new Error(`无法解析「${notation}」：数字 "${buf}" 后缺少花色`);
  }
  return tiles;
}

function makeTile(base: number, suit: string, digit: string, notation: string): Tile {
  const n = Number(digit);
  if (suit === 'z') {
    if (n < 1 || n > 7) throw new Error(`无法解析「${notation}」：字牌只能是 1-7`);
    return { id: base + n - 1 };
  }
  if (n === 0) return { id: base + 4, red: true };
  if (n > 9) throw new Error(`无法解析「${notation}」：数字牌只能是 1-9`);
  return { id: base + n - 1 };
}

/** 按空白分组解析：`123m 456p 789s 55z 23s` → 5 组；空串返回 [] */
export function parseGroups(notation: string): Tile[][] {
  const parts = notation.trim().split(/\s+/).filter(Boolean);
  return parts.map((p) => parse(p));
}

/** 两张牌是否同种同色（id 与是否赤宝牌都相同） */
export function sameTile(a: Tile, b: Tile): boolean {
  return a.id === b.id && Boolean(a.red) === Boolean(b.red);
}

/** 排序：按牌种升序，同种时赤宝牌排后 */
export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort(
    (a, b) => a.id - b.id || Number(Boolean(a.red)) - Number(Boolean(b.red)),
  );
}

export function format(tiles: Tile[]): string {
  if (tiles.length === 0) return '';
  const sorted = sortTiles(tiles);
  let out = '';
  let suit = '';
  let digits = '';

  const flush = () => {
    if (digits !== '') out += digits + suit;
    digits = '';
  };

  for (const t of sorted) {
    const s = t.id < 9 ? 'm' : t.id < 18 ? 'p' : t.id < 27 ? 's' : 'z';
    const d = s === 'z' ? String(t.id - 26) : t.red ? '0' : String((t.id % 9) + 1);
    if (s !== suit) {
      flush();
      suit = s;
    }
    digits += d;
  }
  flush();
  return out;
}

/** 单张牌中文名：5万 / 东 / 赤5筒 */
export function tileName(id: number): string {
  if (!Number.isInteger(id) || id < 0 || id > 33) throw new Error(`非法牌 id：${id}`);
  if (id >= 27) return HONOR_NAMES[id - 27] ?? '?';
  const suit = id < 9 ? '万' : id < 18 ? '筒' : '索';
  return `${(id % 9) + 1}${suit}`;
}

export function tileLabel(tile: Tile): string {
  return tile.red ? `赤${tileName(tile.id)}` : tileName(tile.id);
}

/** 每种牌的张数统计（键为 id 0-33） */
export function countById(tiles: Tile[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const t of tiles) {
    if (t.id < 0 || t.id > 33 || !Number.isInteger(t.id)) throw new Error(`非法牌 id：${t.id}`);
    m.set(t.id, (m.get(t.id) ?? 0) + 1);
  }
  return m;
}
