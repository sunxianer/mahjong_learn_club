import { describe, expect, it } from 'vitest';
import { moveItem } from '../components/TilePad';

describe('moveItem 拖动排序', () => {
  it('向后移动', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('向前移动', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('原地不动返回同一引用', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, 1, 1)).toBe(list);
  });

  it('越界不改动', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, 0, 5)).toBe(list);
    expect(moveItem(list, -1, 0)).toBe(list);
  });

  it('不修改原数组', () => {
    const list = ['a', 'b', 'c'];
    moveItem(list, 0, 2);
    expect(list).toEqual(['a', 'b', 'c']);
  });
});
