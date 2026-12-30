import { describe, expect, it } from 'vitest';
import { YAKU, TIER_LABELS, hanLabel, yakuTier } from '../data/yaku';
import { countById, parse, parseGroups } from '../engine/tiles';
import { DEFAULT_RULES } from '../engine/rules';

describe('番种表结构', () => {
  it('id 唯一', () => {
    const ids = YAKU.map((y) => y.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('共 44 条：役牌拆 3 条后的 43 条和牌役 + 流局满贯', () => {
    expect(YAKU).toHaveLength(44);
  });

  it('字段齐全且番数自洽', () => {
    for (const y of YAKU) {
      expect(y.nameZh.length).toBeGreaterThan(0);
      expect(y.nameJa.length).toBeGreaterThan(0);
      expect(y.nameEn.length).toBeGreaterThan(0);
      expect(y.desc.length).toBeGreaterThan(0);
      expect(y.aliases.length).toBeGreaterThan(0);
      expect(y.tags.length).toBeGreaterThan(0);

      if (y.yakuman > 0) {
        expect([1, 2]).toContain(y.yakuman);
        expect(y.hanClosed).toBe(0);
        expect(y.hanOpen).toBe(0);
        expect(y.tags).toContain('役满');
      } else {
        expect(y.hanClosed).toBeGreaterThan(0);
        expect(y.hanOpen).toBeLessThanOrEqual(y.hanClosed);
        if (y.hanOpen === 0) expect(y.tags).toContain('门清');
      }
    }
  });

  it('双倍役满名单与 DEFAULT_RULES.doubleYakuman 一致（R06）', () => {
    const fromData = YAKU.filter((y) => y.yakuman === 2).map((y) => y.id).sort();
    expect(fromData).toEqual([...DEFAULT_RULES.doubleYakuman].sort());
  });

  it('档位与 tag 对应', () => {
    for (const y of YAKU) {
      const tier = yakuTier(y);
      expect(TIER_LABELS[tier]).toBeTruthy();
      if (y.yakuman === 2) expect(y.tags).toContain('双倍役满');
      if (y.yakuman === 1) expect(y.tags).toContain('役满');
    }
  });

  it('hanLabel 文案', () => {
    const byId = new Map(YAKU.map((y) => [y.id, y]));
    expect(hanLabel(byId.get('riichi')!)).toBe('门清 1 番（仅门清）');
    expect(hanLabel(byId.get('tanyao')!)).toBe('1 番');
    expect(hanLabel(byId.get('honitsu')!)).toBe('门清 3 番 / 食下 2 番');
    expect(hanLabel(byId.get('daisuushii')!)).toBe('双倍役满');
  });
});

describe('示例牌型自洽', () => {
  it('每个示例：13 张手牌 + 和牌张 + 3×副露 = 14，同种不超过 4 张', () => {
    for (const y of YAKU) {
      if (!y.example) continue;
      const hand = parse(y.example.hand);
      const melds = (y.example.melds ?? []).map((m) => parse(m));
      const winTiles = y.example.winTile ? parse(y.example.winTile) : [];

      expect(winTiles, `${y.id} 必须有单张 winTile`).toHaveLength(1);
      expect(hand.length + winTiles.length + 3 * melds.length, `${y.id} 张数`).toBe(14);

      const all = [...hand, ...winTiles, ...melds.flat()];
      for (const [id, n] of countById(all)) {
        expect(n, `${y.id} 的牌 id=${id}`).toBeLessThanOrEqual(4);
      }

      for (const m of melds) {
        expect([3, 4], `${y.id} 副露张数`).toContain(m.length);
      }

      const groups = parseGroups(y.example.hand);
      expect(groups.length, `${y.id} 分组数`).toBeGreaterThanOrEqual(1);
    }
  });

  it('手牌不含和牌张的重复张（和牌张单独列出）', () => {
    const riichi = YAKU.find((y) => y.id === 'riichi')!;
    const hand = parse(riichi.example!.hand);
    const winTile = parse(riichi.example!.winTile!)[0]!;
    // 立直示例：手牌 123m 456p 789s 55z 23s，和牌张 4s 不在手牌中
    expect(hand.some((t) => t.id === winTile.id)).toBe(false);
    expect(hand.length).toBe(13);
  });

  it('除流局满贯外都有示例', () => {
    for (const y of YAKU) {
      if (y.id === 'nagashi-mangan') continue;
      expect(y.example, `${y.id} 缺示例`).toBeTruthy();
    }
  });
});
