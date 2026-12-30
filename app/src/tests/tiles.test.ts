import { describe, expect, it } from 'vitest';
import { countById, format, parse, parseGroups, tileLabel, tileName } from '../engine/tiles';

describe('parse 记法解析', () => {
  it('解析 13 张手牌', () => {
    const tiles = parse('123m456p789s1234z');
    expect(tiles).toHaveLength(13);
    expect(tiles[0]).toEqual({ id: 0 });
    expect(tiles[12]).toEqual({ id: 30 });
  });

  it('0 表示赤 5', () => {
    expect(parse('0m')).toEqual([{ id: 4, red: true }]);
    expect(parse('0p')).toEqual([{ id: 13, red: true }]);
    expect(parse('0s')).toEqual([{ id: 22, red: true }]);
  });

  it('忽略空白与大小写', () => {
    expect(parse(' 123M 456p ')).toHaveLength(6);
  });

  it('字牌只接受 1-7', () => {
    expect(parse('1234567z')).toHaveLength(7);
    expect(() => parse('8z')).toThrow();
    expect(() => parse('0z')).toThrow();
  });

  it('非法输入抛错', () => {
    expect(() => parse('12')).toThrow();
    expect(() => parse('m')).toThrow();
    expect(() => parse('1x')).toThrow();
  });
});

describe('parseGroups 分组解析', () => {
  it('按空格切成面子组', () => {
    const groups = parseGroups('123m 456p 789s 55z 23s');
    expect(groups.map((g) => g.length)).toEqual([3, 3, 3, 2, 2]);
    expect(groups[4]).toEqual([{ id: 19 }, { id: 20 }]);
  });

  it('单组与空串', () => {
    expect(parseGroups('1112345678999m')).toHaveLength(1);
    expect(parseGroups('   ')).toEqual([]);
  });
});

describe('format 输出', () => {
  it('按花色分组并排序', () => {
    expect(format(parse('456p123m'))).toBe('123m456p');
    expect(format(parse('1z9m1s'))).toBe('9m1s1z');
  });

  it('空数组输出空串', () => {
    expect(format([])).toBe('');
  });

  it('赤 5 输出为 0，排在同种普通牌之后', () => {
    expect(format(parse('50m'))).toBe('50m');
    expect(format(parse('05m'))).toBe('50m');
  });

  it('格式化后再解析语义不变', () => {
    for (const s of ['123m456p789s11z', '11223344556677z', '19m19p19s12345677z', '05m', '1112345678999m5m']) {
      const once = format(parse(s));
      expect(format(parse(once))).toBe(once);
    }
  });
});

describe('牌名与统计', () => {
  it('tileName 覆盖数牌与字牌', () => {
    expect(tileName(0)).toBe('1万');
    expect(tileName(4)).toBe('5万');
    expect(tileName(9)).toBe('1筒');
    expect(tileName(21)).toBe('4索');
    expect(tileName(27)).toBe('东');
    expect(tileName(33)).toBe('中');
    expect(() => tileName(34)).toThrow();
  });

  it('tileLabel 标出赤宝牌', () => {
    expect(tileLabel({ id: 4, red: true })).toBe('赤5万');
    expect(tileLabel({ id: 4 })).toBe('5万');
  });

  it('countById 统计同种张数（赤 5 计入 5）', () => {
    const m = countById(parse('055m123p'));
    expect(m.get(4)).toBe(3);
    expect(m.get(9)).toBe(1);
  });
});
