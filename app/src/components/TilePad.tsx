import { useState } from 'react';
import type { DragEvent } from 'react';
import type { Tile as TileType } from '../engine/types';
import { format, sameTile, sortTiles } from '../engine/tiles';
import { Tile } from './Tile';

export const PAD_ROWS: { label: string; ids: number[] }[] = [
  { label: '万', ids: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { label: '筒', ids: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
  { label: '索', ids: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { label: '字', ids: [27, 28, 29, 30, 31, 32, 33] },
];

export const PAD_RED_IDS = [4, 13, 22];

/** 把 from 位置的牌移到 to 位置（其余顺移）；索引非法或原地移动时原样返回 */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to) return list;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item === undefined) return list;
  next.splice(to, 0, item);
  return next;
}

export interface TilePadProps {
  tiles: TileType[];
  onChange: (next: TileType[]) => void;
  /** 和牌张（必填场况）：默认取最后加入的一张，可在下方改选 */
  winTile: TileType | null;
  onWinTileChange: (t: TileType | null) => void;
  /** 手牌上限：14 − 3×副露组数（默认 14） */
  max?: number;
  /** 副露已占用的张数（按 id 索引，长度 34），用于限制同种合计 ≤ 4 张 */
  reserved?: number[];
  /** 是否显示赤 5 按钮（R01 赤宝牌关闭时隐藏） */
  allowRed?: boolean;
}

export function TilePad({
  tiles,
  onChange,
  winTile,
  onWinTileChange,
  max = 14,
  reserved,
  allowRed = true,
}: TilePadProps) {
  /** 正在拖动的牌下标 */
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  /** 拖动悬停的目标下标（用于画插入位置提示） */
  const [overIndex, setOverIndex] = useState<number | null>(null);

  /** 同种牌总数：手牌 + 副露 */
  const countOf = (id: number) =>
    tiles.reduce((n, t) => n + (t.id === id ? 1 : 0), 0) + (reserved?.[id] ?? 0);
  const full = tiles.length >= max;
  const notation = format(tiles);
  const winIdx = winTile ? tiles.findIndex((t) => sameTile(t, winTile)) : -1;

  /** 手牌里出现过的牌种（去重），用于选「和牌张」 */
  const distinct: TileType[] = [];
  for (const t of tiles) {
    if (!distinct.some((d) => sameTile(d, t))) distinct.push(t);
  }

  const add = (t: TileType) => {
    if (countOf(t.id) >= 4 || tiles.length >= max) return;
    onChange([...tiles, t]);
    if (!winTile) onWinTileChange(t);
  };

  /** 删除后若和牌张已不在手牌里，顺延到最后一张（没有则置空） */
  const afterRemove = (next: TileType[]) => {
    onChange(next);
    if (winTile && !next.some((x) => sameTile(x, winTile))) {
      onWinTileChange(next[next.length - 1] ?? null);
    }
  };

  const removeOne = (t: TileType) => {
    const i = tiles.findIndex((x) => sameTile(x, t));
    if (i === -1) return;
    afterRemove([...tiles.slice(0, i), ...tiles.slice(i + 1)]);
  };

  const removeLastById = (id: number) => {
    for (let i = tiles.length - 1; i >= 0; i--) {
      const t = tiles[i];
      if (t && t.id === id) {
        afterRemove([...tiles.slice(0, i), ...tiles.slice(i + 1)]);
        return;
      }
    }
  };

  const move = (from: number, to: number) => onChange(moveItem(tiles, from, to));

  const resetDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  const onItemDragStart = (e: DragEvent<HTMLDivElement>, i: number) => {
    setDragIndex(i);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(i));
  };

  const onItemDragOver = (e: DragEvent<HTMLDivElement>, i: number) => {
    if (dragIndex === null) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== i) setOverIndex(i);
  };

  const onItemDrop = (e: DragEvent<HTMLDivElement>, i: number) => {
    if (dragIndex === null) return;
    e.preventDefault();
    e.stopPropagation();
    move(dragIndex, i);
    resetDrag();
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-medium text-stone-700">牌盘（左键加一张，右键减一张）</h3>
        <div className="flex items-center gap-2.5 text-[13px] text-stone-500">
          <span>
            已选 <span className="font-medium text-stone-800">{tiles.length}</span> / {max}
          </span>
          <button
            type="button"
            onClick={() => onChange(sortTiles(tiles))}
            disabled={tiles.length < 2}
            className="rounded-md border border-stone-200 px-3 py-1.5 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            title="按万→筒→索→字升序排好"
          >
            排序
          </button>
          <button
            type="button"
            onClick={() => {
              onChange([]);
              onWinTileChange(null);
              resetDrag();
            }}
            className="rounded-md border border-stone-200 px-3 py-1.5 hover:bg-stone-50"
          >
            清空
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {PAD_ROWS.map((row) => (
          <div key={row.label} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-[13px] text-stone-400">{row.label}</span>
            <div className="flex flex-wrap gap-1.5">
              {row.ids.map((id) => (
                <Tile
                  key={id}
                  tile={{ id }}
                  size="md"
                  dimmed={countOf(id) >= 4 || full}
                  onClick={() => add({ id })}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    removeLastById(id);
                  }}
                />
              ))}
            </div>
          </div>
        ))}
        {allowRed && (
        <div className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-[13px] text-stone-400">赤</span>
          <div className="flex gap-1.5">
            {PAD_RED_IDS.map((id) => (
              <Tile
                key={`red-${id}`}
                tile={{ id, red: true }}
                size="md"
                dimmed={countOf(id) >= 4 || full}
                onClick={() => add({ id, red: true })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  removeLastById(id);
                }}
              />
            ))}
          </div>
        </div>
        )}
      </div>

      <div
        className="mt-5 min-h-[104px] rounded-xl border border-dashed border-stone-200 bg-stone-50 px-4 py-4"
        onDragOver={(e) => {
          if (dragIndex !== null) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (dragIndex !== null && tiles.length > 0) move(dragIndex, tiles.length - 1);
          resetDrag();
        }}
      >
        {tiles.length === 0 ? (
          <p className="text-[13px] leading-7 text-stone-400">
            还没有牌。点上方牌盘加入{max === 14 ? '' : `（这手共需 ${max} 张）`}；点这里的牌可移除，按住拖动可调整顺序。
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tiles.map((t, i) => {
              const dragging = dragIndex === i;
              const dropTarget = dragIndex !== null && overIndex === i && dragIndex !== i;
              const isWin = i === winIdx;
              return (
                <div
                  key={i}
                  draggable
                  title="按住拖动可调整顺序，点击移除"
                  onDragStart={(e) => onItemDragStart(e, i)}
                  onDragOver={(e) => onItemDragOver(e, i)}
                  onDrop={(e) => onItemDrop(e, i)}
                  onDragEnd={resetDrag}
                  className={[
                    'relative cursor-grab transition-opacity duration-75 active:cursor-grabbing',
                    dragging ? 'opacity-30' : '',
                  ].join(' ')}
                >
                  {dropTarget && (
                    <span className="pointer-events-none absolute -left-[4px] top-0 h-full w-[3px] rounded-full bg-jade" />
                  )}
                  <Tile tile={t} size="md" onClick={() => removeOne(t)} />
                  {isWin && (
                    <>
                      <span className="pointer-events-none absolute inset-0 rounded-[5px] ring-2 ring-crimson" />
                      <span className="pointer-events-none absolute -right-1.5 -top-1.5 rounded-full bg-crimson px-1 text-[10px] leading-4 text-white">
                        和
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="shrink-0 text-[13px] text-stone-500">和牌张</span>
        {tiles.length === 0 ? (
          <span className="text-xs text-stone-400">录入手牌后自动取最后一张，可在这里改选</span>
        ) : (
          <div className="flex flex-wrap items-end gap-1.5">
            {distinct.map((t) => {
              const active = winTile !== null && sameTile(t, winTile);
              return (
                <button
                  key={`${t.id}-${t.red ? 'r' : 'n'}`}
                  type="button"
                  onClick={() => onWinTileChange(t)}
                  title={active ? '当前和牌张' : '设为和牌张'}
                  className={[
                    'rounded-md p-0.5 transition-shadow',
                    active ? 'ring-2 ring-crimson' : 'hover:ring-2 hover:ring-stone-300',
                  ].join(' ')}
                >
                  <Tile tile={t} size="sm" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="shrink-0 text-[13px] text-stone-500">记法</span>
        <code className="rounded-md bg-stone-100 px-3 py-1.5 font-mono text-base text-stone-800">
          {notation || '—'}
        </code>
        <span className="text-xs text-stone-400">拖动已选的牌可调整顺序，点「排序」一键按牌种归位</span>
      </div>
    </div>
  );
}
