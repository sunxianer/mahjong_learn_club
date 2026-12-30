/**
 * 规则差异项（计划 §3 口径表 / §5.2 第 6 条）。
 * 默认值 = 雀魂口径；可在 /settings 改（只影响本机浏览器），改完立刻对计算器与练习生效。
 * 改动顺序固定：改 §3 表 → 改默认值 → 补一条测试用例。
 *
 * 引擎内部一律读 `getRules()`，不直接读常量，这样设置界面改完即时生效。
 */

export interface RuleSettings {
  /** R01 赤宝牌：每种 5 各 1 枚（共 3 枚）；关 = 无赤，赤 5 不计番 */
  akaDora: boolean;
  /** R02 食断：副露后的断幺九仍成立 */
  kuitan: boolean;
  /** R03 连风牌雀头符数：雀魂取 4 */
  doubleWindPairFu: 2 | 4;
  /** R04 切上满贯：4 番 30 符 / 3 番 60 符记满贯；雀魂无 */
  kiriageMangan: boolean;
  /** R05 累计役满：13 番以上记役满（封顶单倍）；关 = 按三倍满 */
  kazoeYakuman: boolean;
  /** R06 双倍役满范围（雀魂：四暗刻单骑 / 国士十三面 / 纯正九莲 / 大四喜，不含四杠子） */
  doubleYakuman: string[];
}

/** 雀魂默认口径 */
export const DEFAULT_RULES: RuleSettings = {
  akaDora: true,
  kuitan: true,
  doubleWindPairFu: 4,
  kiriageMangan: false,
  kazoeYakuman: true,
  doubleYakuman: ['suuankou-tanki', 'kokushi-13', 'junsei-chuuren', 'daisuushii'],
};

/** 可勾选进「双倍役满」的役满（设置界面用） */
export const DOUBLE_YAKUMAN_CANDIDATES: { id: string; label: string; note: string }[] = [
  { id: 'suuankou-tanki', label: '四暗刻单骑', note: '雀魂：双倍役满' },
  { id: 'kokushi-13', label: '国士无双十三面', note: '雀魂：双倍役满' },
  { id: 'junsei-chuuren', label: '纯正九莲宝灯', note: '雀魂：双倍役满' },
  { id: 'daisuushii', label: '大四喜', note: '雀魂：双倍役满' },
  { id: 'suukantsu', label: '四杠子', note: '雀魂：单倍役满（不计双倍）' },
];

let current: RuleSettings = DEFAULT_RULES;
const listeners = new Set<() => void>();

/** 当前生效的规则（引擎内部读这个） */
export function getRules(): RuleSettings {
  return current;
}

export function subscribeRules(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 改其中几项（其余保持当前值） */
export function setRules(patch: Partial<RuleSettings>): void {
  const next: RuleSettings = {
    ...current,
    ...patch,
    doubleYakuman: [...(patch.doubleYakuman ?? current.doubleYakuman)],
  };
  current = next;
  for (const fn of listeners) fn();
}

/** 恢复雀魂默认 */
export function resetRules(): void {
  current = DEFAULT_RULES;
  for (const fn of listeners) fn();
}

/** 是否与雀魂默认不同（用于页面提示「当前为自定义规则」） */
export function isCustomRules(rules: RuleSettings = current): boolean {
  const d = DEFAULT_RULES;
  if (
    rules.akaDora !== d.akaDora ||
    rules.kuitan !== d.kuitan ||
    rules.doubleWindPairFu !== d.doubleWindPairFu ||
    rules.kiriageMangan !== d.kiriageMangan ||
    rules.kazoeYakuman !== d.kazoeYakuman
  ) {
    return true;
  }
  const a = [...rules.doubleYakuman].sort().join(',');
  const b = [...d.doubleYakuman].sort().join(',');
  return a !== b;
}
