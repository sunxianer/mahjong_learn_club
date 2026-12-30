import { afterEach, describe, expect, it } from 'vitest';
import {
  FU_ROWS,
  HAN_COLS,
  buildCell,
  buildFuTable,
  buildLimitRows,
  isCellValid,
  tsumoTuple,
} from '../data/scoreTables';
import { resetRules, setRules } from '../engine/rules';

afterEach(() => resetRules());

describe('速查表尺寸与合法性', () => {
  it('行 = 20–110 符 11 行，列 = 1–4 番 4 列', () => {
    expect([...FU_ROWS]).toEqual([20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
    expect([...HAN_COLS]).toEqual([1, 2, 3, 4]);
    expect(buildFuTable(false)).toHaveLength(11);
    expect(buildFuTable(false)[0]?.cells).toHaveLength(4);
  });

  it('不存在的组合标空：20 符 1 番、25 符 1 番、35 符', () => {
    expect(isCellValid(1, 20)).toBe(false);
    expect(isCellValid(2, 20)).toBe(true);
    expect(isCellValid(1, 25)).toBe(false);
    expect(isCellValid(2, 25)).toBe(true);
    expect(isCellValid(1, 35)).toBe(false);
    expect(buildCell(1, 20, false)).toBeNull();
    expect(buildCell(1, 25, false)).toBeNull();
  });

  it('20 符只有自摸形：荣和为空、自摸各付', () => {
    const cell = buildCell(2, 20, false)!;
    expect(cell.ron).toBeNull();
    expect(cell.dealerShare).toBe(700);
    expect(cell.otherShare).toBe(400);
    expect(tsumoTuple(cell, false)).toBe('400/700');
    const dealerCell = buildCell(2, 20, true)!;
    expect(dealerCell.dealerShare).toBe(700);
    expect(tsumoTuple(dealerCell, true)).toBe('700');
  });
});

describe('点数与参考表 / 引擎一致（雀魂口径：无切上满贯）', () => {
  it('常见格子', () => {
    // 子家 1 番 30 符：荣和 1000，自摸 闲 300 / 庄 500
    expect(buildCell(1, 30, false)).toMatchObject({ ron: 1000, dealerShare: 500, otherShare: 300 });
    expect(buildCell(1, 30, false)?.limit).toBeNull();
    // 亲家 1 番 30 符：荣和 1500，自摸每家 500
    expect(buildCell(1, 30, true)).toMatchObject({ ron: 1500, dealerShare: 500 });
    // 子家 2 番 25 符（七对子）：荣和 1600，自摸 400/800
    expect(buildCell(2, 25, false)).toMatchObject({ ron: 1600, dealerShare: 800, otherShare: 400 });
    // 子家 4 番 40 符：满贯 8000，自摸 2000/4000
    expect(buildCell(4, 40, false)).toMatchObject({ ron: 8000, dealerShare: 4000, otherShare: 2000, limit: 'mangan' });
    // 亲家 4 番 40 符：满贯 12000，自摸每家 4000
    expect(buildCell(4, 40, true)).toMatchObject({ ron: 12000, dealerShare: 4000, limit: 'mangan' });
  });

  it('4 番 30 符 / 3 番 60 符 默认不切上：7700 与 11600', () => {
    expect(buildCell(4, 30, false)).toMatchObject({ ron: 7700, limit: null });
    expect(buildCell(4, 30, true)).toMatchObject({ ron: 11600, limit: null });
    expect(buildCell(3, 60, false)).toMatchObject({ ron: 7700, limit: null });
  });

  it('打开切上满贯后这两格变满贯', () => {
    setRules({ kiriageMangan: true });
    expect(buildCell(4, 30, false)).toMatchObject({ ron: 8000, limit: 'mangan' });
    expect(buildCell(3, 60, false)).toMatchObject({ ron: 8000, limit: 'mangan' });
    expect(buildCell(4, 30, true)).toMatchObject({ ron: 12000, limit: 'mangan' });
  });
});

describe('满贯以上档位表', () => {
  it('默认值：满贯 / 跳满 / 倍满 / 三倍满 / 役满', () => {
    const rows = buildLimitRows();
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by.mangan?.nonDealer).toMatchObject({ ron: 8000, dealerShare: 4000, otherShare: 2000, limit: 'mangan' });
    expect(by.mangan?.dealer).toMatchObject({ ron: 12000, dealerShare: 4000 });
    expect(by.haneman?.nonDealer).toMatchObject({ ron: 12000, dealerShare: 6000, otherShare: 3000, limit: 'haneman' });
    expect(by.haneman?.dealer).toMatchObject({ ron: 18000, dealerShare: 6000 });
    expect(by.baiman?.nonDealer).toMatchObject({ ron: 16000, dealerShare: 8000, otherShare: 4000 });
    expect(by.sanbaiman?.nonDealer).toMatchObject({ ron: 24000, dealerShare: 12000, otherShare: 6000 });
    expect(by.yakuman?.nonDealer).toMatchObject({ ron: 32000, dealerShare: 16000, otherShare: 8000, limit: 'yakuman' });
    expect(by.yakuman?.dealer).toMatchObject({ ron: 48000, dealerShare: 16000 });
  });

  it('关闭累计役满后：13 番以上按三倍满', () => {
    setRules({ kazoeYakuman: false });
    const rows = buildLimitRows();
    const last = rows.find((r) => r.key === 'yakuman')!;
    expect(last.nonDealer).toMatchObject({ ron: 24000, limit: 'sanbaiman' });
    expect(last.dealer).toMatchObject({ ron: 36000, limit: 'sanbaiman' });
  });
});
