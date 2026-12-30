import { useState } from 'react';
import type { Meld, MeldType, Tile as TileType } from '../engine/types';
import { format, parse, tileName } from '../engine/tiles';
import { Tile } from './Tile';
import { PAD_RED_IDS, PAD_ROWS } from './TilePad';

/** 最多 4 组副露（手牌最少剩 2 张） */
export const MAX_MELDS = 4;

/** 赤 5 的牌种 id（万 / 筒 / 索 5） */
const RED_IDS: ReadonlySet<number> = new Set(PAD_RED_IDS);

export const MELD_KINDS: { kind: MeldType; label: string; hint: string }[] = [
  { kind: 'chi', label: '吃', hint: '同花色连续三张，点一下顺子即加入' },
  { kind: 'pon', label: '碰', hint: '同种三张；要带赤 5 就点最下面「赤」那一张' },
  { kind: 'minkan', label: '明杠', hint: '同种四张（含加杠；4 张全用完，5 的杠必然带赤 5）' },
  { kind: 'ankan', label: '暗杠', hint: '同种四张，不破门清' },
  { kind: 'kakan', label: '加杠', hint: '碰后再补第四张，计分同明杠' },
];

export const MELD_LABEL: Record<MeldType, string> = {
  chi: '吃',
  pon: '碰',
  minkan: '明杠',
  ankan: '暗杠',
  kakan: '加杠',
};

/** 手牌上限：14 − 3×副露组数 */
export function handLimit(meldCount: number): number {
  return 14 - 3 * meldCount;
}

/** 副露占用的张数（按 id 索引，长度 34） */
export function meldCounts(melds: Meld[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const m of melds) {
    for (const t of m.tiles) {
      if (t.id >= 0 && t.id < 34) c[t.id] = (c[t.id] ?? 0) + 1;
    }
  }
  return c;
}

/** 碰 / 杠：同种若干张；杠把 4 张全用完，所以 5 的杠必然带赤 5（allowRed=false 时不带） */
export function buildTripletMeld(
  kind: Exclude<MeldType, 'chi'>,
  tile: TileType,
  allowRed = true,
): Meld {
  const id = tile.id;
  const isRedFive = allowRed && RED_IDS.has(id);
  if (kind === 'pon') {
    const tiles: TileType[] =
      isRedFive && tile.red ? [{ id, red: true }, { id }, { id }] : [{ id }, { id }, { id }];
    return { kind, tiles };
  }
  const tiles: TileType[] = isRedFive
    ? [{ id, red: true }, { id }, { id }, { id }]
    : [{ id }, { id }, { id }, { id }];
  return { kind, tiles };
}

/** 吃：startId 为顺子最小的一张（同花色 1–7） */
export function buildChiMeld(startId: number, withRed = false): Meld {
  const tiles: TileType[] = [];
  for (let d = 0; d < 3; d++) {
    const id = startId + d;
    tiles.push(withRed && RED_IDS.has(id) ? { id, red: true } : { id });
  }
  return { kind: 'chi', tiles };
}

/** 副露本身是否合法：吃 = 同花色连续三张；碰 3 张同种；杠 4 张同种 */
export function isValidMeld(m: Meld): boolean {
  const ids = m.tiles.map((t) => t.id).sort((a, b) => a - b);
  if (m.kind === 'chi') {
    if (ids.length !== 3) return false;
    const a = ids[0];
    const b = ids[1];
    const c = ids[2];
    if (a === undefined || b === undefined || c === undefined) return false;
    return a < 27 && Math.floor(a / 9) === Math.floor(c / 9) && b === a + 1 && c === a + 2;
  }
  const need = m.kind === 'pon' ? 3 : 4;
  return ids.length === need && new Set(ids).size === 1;
}

export interface MeldCheck {
  ok: boolean;
  reason?: string;
}

/** 能否加入一组副露：先按加入后的手牌上限裁手牌，再检查同种 ≤ 4 张 */
export function checkAddMeld(melds: Meld[], hand: TileType[], candidate: Meld): MeldCheck {
  if (!isValidMeld(candidate)) return { ok: false, reason: '副露不合法' };
  if (melds.length >= MAX_MELDS) {
    return { ok: false, reason: `最多 ${MAX_MELDS} 组副露（手牌最少剩 2 张）` };
  }
  const limit = handLimit(melds.length + 1);
  const counts = new Array<number>(34).fill(0);
  for (const t of hand.slice(0, Math.max(0, limit))) {
    if (t.id >= 0 && t.id < 34) counts[t.id] = (counts[t.id] ?? 0) + 1;
  }
  for (const m of [...melds, candidate]) {
    for (const t of m.tiles) {
      if (t.id >= 0 && t.id < 34) counts[t.id] = (counts[t.id] ?? 0) + 1;
    }
  }
  const over = counts.findIndex((n) => n > 4);
  if (over !== -1) return { ok: false, reason: `${tileName(over)} 合计超过 4 张` };
  return { ok: true };
}

/** 副露写成 URL 串：`pon:555z` / `chi:123m` */
export function meldToParam(m: Meld): string {
  return `${m.kind}:${format(m.tiles)}`;
}

/** 解析 `?melds=chi:123m,pon:555z`；任意一项不合法返回 null */
export function parseMeldsParam(src: string): Meld[] | null {
  const parts = src
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > MAX_MELDS) return null;
  const out: Meld[] = [];
  for (const part of parts) {
    const idx = part.indexOf(':');
    if (idx <= 0) return null;
    const kind = part.slice(0, idx) as MeldType;
    if (!(kind in MELD_LABEL)) return null;
    let tiles: TileType[];
    try {
      tiles = parse(part.slice(idx + 1));
    } catch {
      return null;
    }
    const meld: Meld = { kind, tiles };
    if (!isValidMeld(meld)) return null;
    out.push(meld);
  }
  return out;
}

export interface MeldPadProps {
  melds: Meld[];
  /** 当前手牌（用于判断同种合计 ≤ 4 张） */
  hand: TileType[];
  onChange: (next: Meld[]) => void;
  /** 是否允许赤 5（R01 赤宝牌关闭时：不显示赤按钮、不吃进赤 5、杠也不自动带赤） */
  allowRed?: boolean;
}

export function MeldPad({ melds, hand, onChange, allowRed = true }: MeldPadProps) {
  const [kind, setKind] = useState<MeldType | null>(null);
  const [withRed, setWithRed] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const active = MELD_KINDS.find((k) => k.kind === kind) ?? null;

  const tryAdd = (candidate: Meld) => {
    const chk = checkAddMeld(melds, hand, candidate);
    if (!chk.ok) {
      setMsg(chk.reason ?? '不能加入这组副露');
      return;
    }
    setMsg(null);
    onChange([...melds, candidate]);
    if (melds.length + 1 >= MAX_MELDS) setKind(null);
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-medium text-stone-700">副露（吃 / 碰 / 杠）</h3>
        <span className="text-[13px] text-stone-500">
          已加 <span className="font-medium text-stone-800">{melds.length}</span> / {MAX_MELDS} 组 · 手牌需{' '}
          {handLimit(melds.length)} 张
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {MELD_KINDS.map((k) => {
          const on = kind === k.kind;
          const disabled = melds.length >= MAX_MELDS;
          return (
            <button
              key={k.kind}
              type="button"
              disabled={disabled}
              onClick={() => {
                setMsg(null);
                setKind(on ? null : k.kind);
              }}
              className={[
                'rounded-lg border px-3 py-1.5 text-[13px] transition-colors',
                on
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-200 text-stone-700 hover:bg-stone-50',
                disabled ? 'cursor-not-allowed opacity-40' : '',
              ].join(' ')}
            >
              ＋ {k.label}
            </button>
          );
        })}
        <span className="text-xs text-stone-400">点类型后在下方挑牌，点一下就加入；每组算 3 张</span>
      </div>

      {msg && <p className="mt-2 rounded-lg bg-crimson/5 px-3 py-1.5 text-[13px] text-crimson">{msg}</p>}

      {active && kind && (
        <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          {kind === 'chi' ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] text-stone-600">{active.hint}</span>
                {allowRed && (
                  <label className="inline-flex items-center gap-1.5 text-[13px] text-stone-600">
                    <input
                      type="checkbox"
                      checked={withRed}
                      onChange={(e) => setWithRed(e.target.checked)}
                      className="accent-stone-800"
                    />
                    吃进的那张 5 是赤宝牌
                  </label>
                )}
              </div>
              {PAD_ROWS.slice(0, 3).map((row) => {
                const base = row.ids[0];
                if (base === undefined) return null;
                return (
                  <div key={row.label} className="flex items-start gap-2">
                    <span className="w-4 shrink-0 pt-1 text-[11px] text-stone-400">{row.label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: 7 }, (_, start) => {
                        const meld = buildChiMeld(base + start, withRed && allowRed);
                        return (
                          <button
                            key={start}
                            type="button"
                            onClick={() => tryAdd(meld)}
                            title={`吃 ${format(meld.tiles)}`}
                            className="flex gap-0.5 rounded-md p-0.5 hover:ring-2 hover:ring-jade/60"
                          >
                            {meld.tiles.map((t, j) => (
                              <Tile key={j} tile={t} size="sm" />
                            ))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] text-stone-600">{active.hint}</span>
              {PAD_ROWS.map((row) => (
                <div key={row.label} className="flex items-center gap-2">
                  <span className="w-4 shrink-0 text-[11px] text-stone-400">{row.label}</span>
                  <div className="flex flex-wrap gap-1">
                    {row.ids.map((id) => (
                      <Tile
                        key={id}
                        tile={{ id }}
                        size="sm"
                        onClick={() => tryAdd(buildTripletMeld(kind, { id }, allowRed))}
                      />
                    ))}
                  </div>
                </div>
              ))}
              {kind === 'pon' && allowRed && (
                <div className="flex items-center gap-2">
                  <span className="w-4 shrink-0 text-[11px] text-stone-400">赤</span>
                  <div className="flex gap-1">
                    {PAD_RED_IDS.map((id) => (
                      <Tile
                        key={`red-${id}`}
                        tile={{ id, red: true }}
                        size="sm"
                        onClick={() => tryAdd(buildTripletMeld('pon', { id, red: true }, allowRed))}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {melds.length === 0 ? (
          <p className="text-[13px] leading-6 text-stone-400">
            还没有副露。14 张 = 手牌 + 3 × 副露组数；暗杠不算破门清，吃 / 碰 / 明杠 / 加杠破门清。
          </p>
        ) : (
          melds.map((m, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2"
            >
              <span className="w-11 shrink-0 rounded-md bg-stone-800 py-1 text-center text-xs text-white">
                {MELD_LABEL[m.kind]}
              </span>
              <div className="flex items-end gap-0.5">
                {m.tiles.map((t, j) => (
                  <Tile key={j} tile={t} size="md" />
                ))}
              </div>
              <code className="font-mono text-xs text-stone-400">{meldToParam(m)}</code>
              <button
                type="button"
                onClick={() => {
                  setMsg(null);
                  onChange(melds.filter((_, j) => j !== i));
                }}
                className="ml-auto rounded-md border border-stone-200 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50"
              >
                移除
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
