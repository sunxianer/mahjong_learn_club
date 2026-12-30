import { useSyncExternalStore } from 'react';
import {
  DOUBLE_YAKUMAN_CANDIDATES,
  getRules,
  resetRules,
  setRules,
  subscribeRules,
  type RuleSettings,
} from '../engine/rules';

/**
 * 规则开关的浏览器侧接线：负责 localStorage 读写 + 给 React 提供订阅。
 * 引擎本体（engine/rules.ts）不碰浏览器 API；这里才是 UI 层。
 */

const STORAGE_KEY = 'majsoul-rules-v1';
const VALID_DOUBLE_IDS = new Set(DOUBLE_YAKUMAN_CANDIDATES.map((c) => c.id));

/** 启动时调用一次：把上次保存的自定义规则读回来（字段逐个校验，坏数据忽略） */
export function loadStoredRules(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as Partial<RuleSettings> | null;
    if (!data || typeof data !== 'object') return;
    const patch: Partial<RuleSettings> = {};
    if (typeof data.akaDora === 'boolean') patch.akaDora = data.akaDora;
    if (typeof data.kuitan === 'boolean') patch.kuitan = data.kuitan;
    if (data.doubleWindPairFu === 2 || data.doubleWindPairFu === 4) {
      patch.doubleWindPairFu = data.doubleWindPairFu;
    }
    if (typeof data.kiriageMangan === 'boolean') patch.kiriageMangan = data.kiriageMangan;
    if (typeof data.kazoeYakuman === 'boolean') patch.kazoeYakuman = data.kazoeYakuman;
    if (Array.isArray(data.doubleYakuman)) {
      patch.doubleYakuman = data.doubleYakuman.filter(
        (id): id is string => typeof id === 'string' && VALID_DOUBLE_IDS.has(id),
      );
    }
    if (Object.keys(patch).length > 0) setRules(patch);
  } catch {
    /* 坏数据就当没存过 */
  }
}

function persist(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(getRules()));
  } catch {
    /* 隐身模式或配额满，写不进就算了 */
  }
}

/** 改规则并保存到本机 */
export function applyRules(patch: Partial<RuleSettings>): void {
  setRules(patch);
  persist();
}

/** 恢复雀魂默认并清掉本机保存 */
export function restoreDefaultRules(): void {
  resetRules();
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** 订阅当前规则（设置页、计算器、练习都会随开关变化重新渲染） */
export function useRules(): RuleSettings {
  return useSyncExternalStore(subscribeRules, getRules, getRules);
}
