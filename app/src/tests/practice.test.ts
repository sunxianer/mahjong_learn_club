import { describe, expect, it } from 'vitest';
import {
  generateHandQuestion,
  generatePointsQuestion,
  generateQuestion,
  makeRng,
  questionHasDora,
  randomHandInput,
  randomRoundWind,
} from '../practice/generate';
import { doraTileId } from '../engine/yaku';
import { parse } from '../engine/tiles';

describe('makeRng 可复现', () => {
  it('同一 seed 产生同一序列', () => {
    const a = makeRng(20261230);
    const b = makeRng(20261230);
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe('randomHandInput 结构合法', () => {
  it('手牌 + 3×副露 = 14，同种 ≤ 4 张，和牌张在手牌里', () => {
    const rng = makeRng(7);
    let checked = 0;
    for (let i = 0; i < 80; i++) {
      const input = randomHandInput(rng);
      if (!input) continue;
      checked++;
      expect(input.concealed.length + input.melds.length * 3).toBe(14);
      expect(input.concealed.some((t) => t.id === input.winTile.id)).toBe(true);
      const cnt = new Array<number>(34).fill(0);
      for (const t of [...input.concealed, ...input.melds.flatMap((m) => m.tiles)]) cnt[t.id]! += 1;
      expect(cnt.every((n) => n <= 4)).toBe(true);
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe('判番题', () => {
  it('答案 = 引擎合计番数，1–8 番，无警告、非役满', () => {
    const rng = makeRng(101);
    const seen = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const q = generateHandQuestion('han', rng, seen);
      expect(q, `第 ${i + 1} 题`).not.toBeNull();
      if (!q) continue;
      expect(q.result.warnings).toEqual([]);
      expect(q.result.yakumanMultiplier).toBe(0);
      expect(q.answer).toBe(q.result.hanTotal);
      expect(q.answer).toBeGreaterThanOrEqual(1);
      expect(q.answer).toBeLessThanOrEqual(8);
      expect(q.result.decomposition).not.toBe('');
    }
  });

  it('连续 10 题不重复', () => {
    const rng = makeRng(202);
    const seen = new Set<string>();
    const ids = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = generateHandQuestion('han', rng, seen);
      expect(q).not.toBeNull();
      if (q) ids.add(q.id);
    }
    expect(ids.size).toBe(10);
  });

  it('同一 seed 出一模一样的题', () => {
    const ra = makeRng(99);
    const rb = makeRng(99);
    const seqA: string[] = [];
    const seqB: string[] = [];
    for (let i = 0; i < 5; i++) {
      const a = generateHandQuestion('han', ra);
      const b = generateHandQuestion('han', rb);
      seqA.push(a?.id ?? '');
      seqB.push(b?.id ?? '');
    }
    expect(seqA).toEqual(seqB);
    expect(seqA.every((s) => s !== '')).toBe(true);
  });
});

describe('算符题', () => {
  it('答案 = 引擎符数，1–4 番，符数合法（10 的倍数或 25）', () => {
    const rng = makeRng(303);
    const seen = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const q = generateHandQuestion('fu', rng, seen);
      expect(q, `第 ${i + 1} 题`).not.toBeNull();
      if (!q) continue;
      expect(q.result.warnings).toEqual([]);
      expect(q.answer).toBe(q.result.fuTotal);
      expect(q.result.hanTotal).toBeGreaterThanOrEqual(1);
      expect(q.result.hanTotal).toBeLessThanOrEqual(4);
      expect(q.answer % 10 === 0 || q.answer === 25).toBe(true);
      expect(q.answer).toBeGreaterThanOrEqual(20);
    }
  });

  it('连续 10 题不重复', () => {
    const rng = makeRng(404);
    const seen = new Set<string>();
    const ids = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = generateHandQuestion('fu', rng, seen);
      if (q) ids.add(q.id);
    }
    expect(ids.size).toBe(10);
  });
});

describe('算点题', () => {
  const expectedBasic = (han: number): number | null => {
    if (han === 5) return 2000;
    if (han >= 6 && han <= 7) return 3000;
    if (han >= 8 && han <= 10) return 4000;
    if (han >= 11 && han <= 12) return 6000;
    if (han >= 13) return 8000;
    return null;
  };

  it('答案与分摊自洽；满贯以上基本点按档位封顶', () => {
    const rng = makeRng(505);
    const seen = new Set<string>();
    const pool = [
      ...Array.from({ length: 30 }, () => generatePointsQuestion(rng, seen, 'easy')),
      ...Array.from({ length: 40 }, () => generatePointsQuestion(rng, new Set<string>(), 'hard')),
    ];
    expect(pool.length).toBe(70);
    for (const q of pool) {
      if (q.tsumo) {
        if (q.dealer) {
          expect(q.answer).toBe((q.detail.dealerShare ?? 0) * 3);
        } else {
          expect(q.answer).toBe((q.detail.dealerShare ?? 0) + 2 * (q.detail.otherShare ?? 0));
        }
      } else {
        expect(q.answer).toBe(q.detail.ron);
      }
      if (q.fu === 20) expect(q.tsumo).toBe(true);
      const cap = expectedBasic(q.han);
      if (cap !== null) {
        expect(q.detail.basic).toBe(cap);
        expect(q.detail.limit).not.toBeNull();
      } else {
        expect(q.detail.basic).toBeLessThanOrEqual(2000);
      }
    }
  });

  it('连续 10 题不重复', () => {
    const rng = makeRng(606);
    const seen = new Set<string>();
    const ids = new Set<string>();
    for (let i = 0; i < 10; i++) {
      ids.add(generatePointsQuestion(rng, seen).id);
    }
    expect(ids.size).toBe(10);
  });

  it('generateQuestion 分发到对应模式', () => {
    const rng = makeRng(707);
    expect(generateQuestion('han', rng)?.mode).toBe('han');
    expect(generateQuestion('fu', rng)?.mode).toBe('fu');
    expect(generateQuestion('points', rng)?.mode).toBe('points');
  });
});

describe('难度分级', () => {
  it('randomHandInput 的 maxMelds / allowSituation 生效', () => {
    const rng = makeRng(11);
    let n = 0;
    for (let i = 0; i < 60; i++) {
      const input = randomHandInput(rng, { maxMelds: 0, allowSituation: false });
      if (!input) continue;
      n++;
      expect(input.melds).toHaveLength(0);
      expect(input.situation?.riichi ?? false).toBe(false);
    }
    expect(n).toBeGreaterThan(20);
  });

  it('判番：基础 1–2 番且无场面役，进阶 3–8 番', () => {
    const rng = makeRng(12);
    const seenE = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const q = generateHandQuestion('han', rng, seenE, 'easy');
      expect(q, `easy ${i}`).not.toBeNull();
      if (!q) continue;
      expect(q.level).toBe('easy');
      expect(q.answer).toBeGreaterThanOrEqual(1);
      expect(q.answer).toBeLessThanOrEqual(2);
      expect(q.result.hanTotal).toBe(q.answer);
      expect(q.input.situation?.riichi ?? false).toBe(false);
      expect(q.input.situation?.ippatsu ?? false).toBe(false);
    }
    const seenH = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const q = generateHandQuestion('han', rng, seenH, 'hard');
      expect(q, `hard ${i}`).not.toBeNull();
      if (!q) continue;
      expect(q.level).toBe('hard');
      expect(q.answer).toBeGreaterThanOrEqual(3);
      expect(q.answer).toBeLessThanOrEqual(8);
    }
  });

  it('算符：基础 = 门清 1–2 番无场面役；进阶 = 其余 1–4 番', () => {
    const rng = makeRng(13);
    const seenE = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = generateHandQuestion('fu', rng, seenE, 'easy');
      expect(q, `easy ${i}`).not.toBeNull();
      if (!q) continue;
      expect(q.result.hanTotal).toBeLessThanOrEqual(2);
      expect(q.input.melds).toHaveLength(0);
      expect(q.input.situation?.riichi ?? false).toBe(false);
    }
    const seenH = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const q = generateHandQuestion('fu', rng, seenH, 'hard');
      expect(q, `hard ${i}`).not.toBeNull();
      if (!q) continue;
      const easyLike =
        q.result.hanTotal <= 2 &&
        q.input.melds.length === 0 &&
        !(q.input.situation?.riichi ?? false) &&
        !(q.input.situation?.ippatsu ?? false);
      expect(easyLike).toBe(false);
    }
  });

  it('算点：基础 = 1–3 番且 30/40/50 符；进阶 = 其余', () => {
    const rng = makeRng(14);
    const seenE = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const q = generatePointsQuestion(rng, seenE, 'easy');
      expect(q.level).toBe('easy');
      expect(q.han).toBeLessThanOrEqual(3);
      expect([30, 40, 50]).toContain(q.fu);
    }
    const seenH = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const q = generatePointsQuestion(rng, seenH, 'hard');
      expect(q.level).toBe('hard');
      const easyLike = q.han <= 3 && [30, 40, 50].includes(q.fu);
      expect(easyLike).toBe(false);
    }
  });
});

describe('宝牌选项', () => {
  const hasDoraTile = (input: {
    doraIndicators?: { id: number }[];
    concealed: { id: number; red?: boolean }[];
    melds: { tiles: { id: number; red?: boolean }[] }[];
  }) =>
    Boolean(
      input.doraIndicators?.length ||
        input.concealed.some((t) => t.red) ||
        input.melds.some((m) => m.tiles.some((t) => t.red)),
    );

  it('randomHandInput(allowDora) 保证有宝牌来源，且指示牌确实指示手牌里的牌', () => {
    const rng = makeRng(21);
    let checked = 0;
    for (let i = 0; i < 40; i++) {
      const input = randomHandInput(rng, { allowDora: true });
      if (!input) continue;
      checked++;
      expect(hasDoraTile(input)).toBe(true);
      const allIds = [...input.concealed, ...input.melds.flatMap((m) => m.tiles)].map((t) => t.id);
      for (const ind of input.doraIndicators ?? []) {
        expect(allIds).toContain(doraTileId(ind.id));
      }
      // 同种 ≤ 4 且总数 14 仍然成立
      expect(input.concealed.length + input.melds.length * 3).toBe(14);
      const cnt = new Array<number>(34).fill(0);
      for (const id of allIds) cnt[id]! += 1;
      expect(cnt.every((n) => n <= 4)).toBe(true);
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('判番（含宝牌）：答案含宝牌番数，且确实有宝牌/赤宝牌计入', () => {
    const rng = makeRng(22);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const q = generateHandQuestion('han', rng, seen, 'easy', true);
      expect(q, `第 ${i + 1} 题`).not.toBeNull();
      if (!q) continue;
      expect(hasDoraTile(q.input)).toBe(true);
      expect(questionHasDora(q)).toBe(true);
      const ids = q.result.yaku.map((y) => y.id);
      expect(ids.includes('dora') || ids.includes('aka-dora')).toBe(true);
      expect(q.answer).toBe(q.result.hanTotal);
      expect(q.answer).toBeGreaterThanOrEqual(1);
      expect(q.answer).toBeLessThanOrEqual(2);
    }
  });

  it('算符忽略宝牌开关（符数不受宝牌影响）', () => {
    const rng = makeRng(23);
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = generateHandQuestion('fu', rng, seen, 'easy', true);
      expect(q).not.toBeNull();
      if (!q) continue;
      expect(hasDoraTile(q.input)).toBe(false);
      expect(questionHasDora(q)).toBe(false);
      expect(q.answer).toBe(q.result.fuTotal);
    }
  });

  it('算点（含宝牌）：宝牌番数 1–2 且客役番数至少 1，合计番数参与算点', () => {
    const rng = makeRng(24);
    const seenE = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const q = generatePointsQuestion(rng, seenE, 'easy', true);
      expect(questionHasDora(q)).toBe(true);
      expect(q.dora).toBeGreaterThanOrEqual(1);
      expect(q.dora).toBeLessThanOrEqual(2);
      expect(q.han - q.dora).toBeGreaterThanOrEqual(1);
      expect(q.han).toBeLessThanOrEqual(3);
      expect([30, 40, 50]).toContain(q.fu);
    }
    const seenH = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const q = generatePointsQuestion(rng, seenH, 'hard', true);
      expect(q.dora).toBeGreaterThanOrEqual(1);
      expect(q.han - q.dora).toBeGreaterThanOrEqual(1);
      const easyLike = q.han <= 3 && [30, 40, 50].includes(q.fu);
      expect(easyLike).toBe(false);
    }
  });

  it('generateQuestion 透传 withDora', () => {
    const rng = makeRng(25);
    const q = generateQuestion('points', rng, new Set<string>(), 'easy', true);
    expect(q?.kind).toBe('points');
    if (q && q.kind === 'points') expect(q.dora).toBeGreaterThanOrEqual(1);
    const q2 = generateQuestion('han', rng, new Set<string>(), 'easy', true);
    expect(q2 && questionHasDora(q2)).toBe(true);
    // 关掉时不带宝牌
    const q3 = generateQuestion('han', rng, new Set<string>(), 'easy', false);
    expect(q3 && questionHasDora(q3)).toBe(false);
  });

  it('doraTileId 与示例牌面一致（用于练习解析展示）', () => {
    expect(doraTileId(parse('3m')[0]!.id)).toBe(parse('4m')[0]!.id);
    expect(doraTileId(parse('9p')[0]!.id)).toBe(parse('1p')[0]!.id);
    expect(doraTileId(parse('4z')[0]!.id)).toBe(parse('1z')[0]!.id);
    expect(doraTileId(parse('7z')[0]!.id)).toBe(parse('5z')[0]!.id);
  });
});

describe('场风分布（雀魂四人南场口径）', () => {
  it('randomRoundWind：只有东 / 南 / 偶尔西入，绝不出北', () => {
    const rng = makeRng(9001);
    const cnt = [0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) cnt[randomRoundWind(rng)]! += 1;
    expect(cnt[3]).toBe(0);
    expect(cnt[0]).toBeGreaterThan(400);
    expect(cnt[1]).toBeGreaterThan(380);
    expect(cnt[2]).toBeLessThan(100);
    expect(cnt[0]! + cnt[1]!).toBeGreaterThan(900);
  });

  it('出题出来的牌局也不会有北场；东 / 南为主，西入很少', () => {
    const rng = makeRng(9002);
    const cnt = [0, 0, 0, 0];
    let n = 0;
    for (let i = 0; i < 1200; i++) {
      const input = randomHandInput(rng);
      if (!input) continue;
      cnt[input.roundWind]! += 1;
      n++;
    }
    expect(n).toBeGreaterThan(500);
    expect(cnt[3]).toBe(0);
    expect(cnt[0]! / n).toBeGreaterThan(0.35);
    expect(cnt[1]! / n).toBeGreaterThan(0.3);
    expect(cnt[2]! / n).toBeLessThan(0.12);
  });

  it('判番题里 roundWind 不会是 3', () => {
    const rng = makeRng(9003);
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const q = generateHandQuestion('han', rng, new Set(), i % 2 ? 'hard' : 'easy', i % 3 === 0);
      if (!q) continue;
      count++;
      expect(q.input.roundWind).not.toBe(3);
    }
    expect(count).toBeGreaterThan(10);
  });
});
