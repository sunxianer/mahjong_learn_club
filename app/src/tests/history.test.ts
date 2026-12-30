import { describe, expect, it } from 'vitest';
import {
  MAX_RECORDS,
  appendRecord,
  clearStoredHistory,
  formatRecordTime,
  loadHistory,
  saveHistory,
  summarizeHistory,
  type PracticeRecord,
} from '../practice/history';

const rec = (over: Partial<PracticeRecord> = {}): PracticeRecord => ({
  at: 1_700_000_000_000,
  mode: 'han',
  level: 'easy',
  summary: '123m 456p 789s 55z',
  answer: 2,
  user: 2,
  correct: true,
  ...over,
});

describe('appendRecord 追加与上限', () => {
  it('新记录放最前，不修改原数组', () => {
    const list = [rec({ at: 1 })];
    const next = appendRecord(list, rec({ at: 2 }));
    expect(next.map((r) => r.at)).toEqual([2, 1]);
    expect(list).toHaveLength(1);
  });

  it('超出 MAX_RECORDS 从尾部截断', () => {
    let list: PracticeRecord[] = [];
    for (let i = 0; i < MAX_RECORDS + 25; i++) list = appendRecord(list, rec({ at: i }));
    expect(list).toHaveLength(MAX_RECORDS);
    expect(list[0]?.at).toBe(MAX_RECORDS + 24);
    expect(list[list.length - 1]?.at).toBe(25);
  });
});

describe('summarizeHistory 统计', () => {
  const list: PracticeRecord[] = [
    rec({ mode: 'han', level: 'easy', correct: true }),
    rec({ mode: 'han', level: 'easy', correct: false }),
    rec({ mode: 'han', level: 'hard', correct: true }),
    rec({ mode: 'points', level: 'easy', correct: false }),
  ];

  it('不传筛选 = 全部', () => {
    expect(summarizeHistory(list)).toEqual({ total: 4, correct: 2, rate: 50 });
  });

  it('按模式 / 难度筛选', () => {
    expect(summarizeHistory(list, { mode: 'han' })).toEqual({ total: 3, correct: 2, rate: 67 });
    expect(summarizeHistory(list, { mode: 'han', level: 'easy' })).toEqual({ total: 2, correct: 1, rate: 50 });
    expect(summarizeHistory(list, { mode: 'fu' })).toEqual({ total: 0, correct: 0, rate: null });
  });
});

describe('本地存储安全（无 localStorage 的 node 环境）', () => {
  it('load 返回空数组、save/clear 不抛错', () => {
    expect(loadHistory()).toEqual([]);
    expect(() => saveHistory([rec()])).not.toThrow();
    expect(() => clearStoredHistory()).not.toThrow();
  });

  it('formatRecordTime 输出 MM-DD HH:mm', () => {
    const s = formatRecordTime(new Date(2026, 11, 30, 9, 5).getTime());
    expect(s).toBe('12-30 09:05');
  });
});
