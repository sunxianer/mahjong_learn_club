import type { Difficulty, PracticeMode } from './generate';

/** 一条答题记录（存本机 localStorage，最多保留 MAX_RECORDS 条） */
export interface PracticeRecord {
  /** 毫秒时间戳 */
  at: number;
  mode: PracticeMode;
  level: Difficulty;
  /** 题面摘要 */
  summary: string;
  /** 正确答案 */
  answer: number;
  /** 你的答案 */
  user: number;
  correct: boolean;
}

export const HISTORY_KEY = 'majsoul-practice-history-v1';
export const MAX_RECORDS = 300;

const MODES: PracticeMode[] = ['han', 'fu', 'points'];
const LEVELS: Difficulty[] = ['easy', 'hard'];

function isValidRecord(v: unknown): v is PracticeRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<PracticeRecord>;
  return (
    typeof r.at === 'number' &&
    typeof r.mode === 'string' &&
    MODES.includes(r.mode as PracticeMode) &&
    typeof r.level === 'string' &&
    LEVELS.includes(r.level as Difficulty) &&
    typeof r.summary === 'string' &&
    typeof r.answer === 'number' &&
    typeof r.user === 'number' &&
    typeof r.correct === 'boolean'
  );
}

/** 读历史；没存过或数据损坏返回空数组（SSR / 无 localStorage 也安全） */
export function loadHistory(): PracticeRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isValidRecord).slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

export function saveHistory(records: PracticeRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    /* 写不进就算了（隐身模式 / 配额满） */
  }
}

export function clearStoredHistory(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

/** 追加一条到最前（不修改入参），超出上限从尾部截断 */
export function appendRecord(records: PracticeRecord[], rec: PracticeRecord): PracticeRecord[] {
  return [rec, ...records].slice(0, MAX_RECORDS);
}

export interface HistorySummary {
  total: number;
  correct: number;
  /** 0–100 的整数百分比；没答过返回 null */
  rate: number | null;
}

/** 按模式 / 难度筛选后统计（不传筛选 = 全部） */
export function summarizeHistory(
  records: PracticeRecord[],
  filter: { mode?: PracticeMode; level?: Difficulty } = {},
): HistorySummary {
  const list = records.filter(
    (r) => (filter.mode === undefined || r.mode === filter.mode) && (filter.level === undefined || r.level === filter.level),
  );
  const correct = list.filter((r) => r.correct).length;
  return {
    total: list.length,
    correct,
    rate: list.length === 0 ? null : Math.round((correct / list.length) * 100),
  };
}

/** 本地时间 MM-DD HH:mm */
export function formatRecordTime(at: number): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
