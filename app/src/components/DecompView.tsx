import type { Tile as TileType } from '../engine/types';
import { parse } from '../engine/tiles';
import { Tile } from './Tile';

/** 把引擎输出的分解串（`666s / 111z / 555z / 33z`、`国士无双`）渲染成小牌组 */
export function DecompView({ text }: { text: string }) {
  if (!text) return null;
  if (text === '国士无双') {
    return <span className="text-sm text-stone-700">国士无双（13 种幺九牌各一张 + 一对）</span>;
  }
  const groups = text.split(' / ');
  return (
    <div className="flex flex-wrap items-end gap-2.5">
      {groups.map((g, i) => {
        const kan = g.includes('（杠）');
        let tiles: TileType[] = [];
        try {
          tiles = parse(g.replace('（杠）', ''));
        } catch {
          tiles = [];
        }
        if (tiles.length === 0) return null;
        return (
          <div key={i} className="flex items-end gap-0.5">
            {tiles.map((t, j) => (
              <Tile key={j} tile={t} size="sm" />
            ))}
            {kan && (
              <span className="mb-0.5 rounded bg-stone-200 px-1 text-[10px] leading-4 text-stone-600">杠</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
