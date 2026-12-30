import type { MouseEvent } from 'react';
import type { Tile as TileType } from '../engine/types';
import { tileLabel } from '../engine/tiles';

export type TileSize = 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<TileSize, string> = {
  sm: 'w-7 h-[39px]',
  md: 'w-10 h-14',
  lg: 'w-14 h-[78px]',
};

const FACE = '#fdfaf1';
const BORDER = '#c9bfa5';
const INNER = '#e7dfcc';
const INK = '#1c1917';
const JADE = '#1f6b4a';
const JADE_DARK = '#15543a';
const CRIMSON = '#b3261e';
const INDIGO = '#2a4a8a';
const DOT_DARK = '#262626';
const SERIF = "'Songti SC', 'Noto Serif SC', 'SimSun', 'Yu Mincho', serif";

type Pt = readonly [number, number];

/** 筒子点阵：按常用牌面排布（1 大圆 / 2 竖排 / 3 斜排 / 4 四角 / 5 四角+中 / 6 两列三行 / 7 斜三+方四 / 8 两列四行 / 9 三行三列） */
const DOT_LAYOUT: Record<number, { r: number; pts: readonly Pt[] }> = {
  1: { r: 8.6, pts: [[20, 28]] },
  2: { r: 5.6, pts: [[20, 16], [20, 40]] },
  3: { r: 4.6, pts: [[11, 14], [20, 28], [29, 42]] },
  4: { r: 4.8, pts: [[13, 16], [27, 16], [13, 40], [27, 40]] },
  5: { r: 4.0, pts: [[12, 15], [28, 15], [20, 28], [12, 41], [28, 41]] },
  6: { r: 4.4, pts: [[13, 13], [27, 13], [13, 28], [27, 28], [13, 43], [27, 43]] },
  7: { r: 4.0, pts: [[11.5, 12.5], [20, 18.5], [28.5, 24.5], [13.5, 34.5], [26.5, 34.5], [13.5, 45], [26.5, 45]] },
  8: { r: 3.6, pts: [[13, 11], [27, 11], [13, 22.5], [27, 22.5], [13, 34], [27, 34], [13, 45.5], [27, 45.5]] },
  9: { r: 3.8, pts: [[11, 13], [20, 13], [29, 13], [11, 28], [20, 28], [29, 28], [11, 43], [20, 43], [29, 43]] },
};

/** 索子竹节：1 索为鸟，2-9 索按常用牌面排布（6 索三列两行 / 7 索一上六下 / 8 索四角长竹 + 中间上下两对短竹 / 9 索三行三列） */
const STICK_LAYOUT: Record<number, { w: number; h: number; pts: readonly Pt[] }> = {
  1: { w: 0, h: 0, pts: [] },
  2: { w: 4.2, h: 16, pts: [[20, 15], [20, 41]] },
  3: { w: 4.0, h: 13, pts: [[20, 12], [13, 38], [27, 38]] },
  4: { w: 4.2, h: 13, pts: [[13, 16], [27, 16], [13, 40], [27, 40]] },
  5: { w: 3.8, h: 12, pts: [[12, 14], [28, 14], [20, 28], [12, 42], [28, 42]] },
  6: { w: 3.2, h: 12, pts: [[11, 15], [20, 15], [29, 15], [11, 41], [20, 41], [29, 41]] },
  7: { w: 3.0, h: 11, pts: [[20, 11], [11, 27], [20, 27], [29, 27], [11, 43], [20, 43], [29, 43]] },
  9: { w: 3.0, h: 11, pts: [[11, 13], [20, 13], [29, 13], [11, 28], [20, 28], [29, 28], [11, 43], [20, 43], [29, 43]] },
};

const MAN_NUMERALS = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'] as const;

const HONOR_CHAR: Record<number, string> = {
  27: '東',
  28: '南',
  29: '西',
  30: '北',
  32: '發',
  33: '中',
};

function ManFace({ n, red }: { n: number; red: boolean }) {
  return (
    <>
      <text
        x="20"
        y="23"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="25"
        fontWeight="600"
        fill={red ? CRIMSON : INK}
        fontFamily={SERIF}
      >
        {MAN_NUMERALS[n - 1]}
      </text>
      <text
        x="20"
        y="44"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="16"
        fontWeight="500"
        fill={CRIMSON}
        fontFamily={SERIF}
      >
        萬
      </text>
    </>
  );
}

function Dot({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r * 0.46} fill={FACE} />
      <circle cx={x} cy={y} r={r * 0.2} fill={color} />
    </g>
  );
}

/** 筒子着色（照参考图）：1 大深环红心 / 2、4、8 全深 / 3 中红 / 5 中心红 / 6 上二深下四红 / 7 上三深下四红 / 9 中行红；赤 5 筒整张转红 */
function pinColor(n: number, i: number, red: boolean): string {
  if (red) return CRIMSON;
  if (n === 3) return i === 1 ? CRIMSON : DOT_DARK;
  if (n === 5) return i === 2 ? CRIMSON : DOT_DARK;
  if (n === 6) return i < 2 ? DOT_DARK : CRIMSON;
  if (n === 7) return i < 3 ? DOT_DARK : CRIMSON;
  if (n === 9) return i >= 3 && i <= 5 ? CRIMSON : DOT_DARK;
  return DOT_DARK;
}

function PinFace({ n, red }: { n: number; red: boolean }) {
  if (n === 1) {
    return (
      <>
        <circle cx="20" cy="28" r="9.2" fill={DOT_DARK} />
        <circle cx="20" cy="28" r="5.9" fill={FACE} />
        <circle cx="20" cy="28" r="3.6" fill={CRIMSON} />
        <circle cx="20" cy="28" r="1.3" fill={FACE} />
      </>
    );
  }
  const layout = DOT_LAYOUT[n];
  if (!layout) return null;
  return (
    <>
      {layout.pts.map(([x, y], i) => (
        <Dot key={i} x={x} y={y} r={layout.r} color={pinColor(n, i, red)} />
      ))}
    </>
  );
}

function Stick({ x, y, w, h, color, rot = 0 }: { x: number; y: number; w: number; h: number; color: string; rot?: number }) {
  return (
    <g transform={rot ? `rotate(${rot} ${x} ${y})` : undefined}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={w / 2} fill={color} />
      <rect x={x - w / 2 - 0.7} y={y - 1.1} width={w + 1.4} height={2.2} rx={1.1} fill={color} />
      <rect
        x={x - w / 2 + 0.7}
        y={y - h / 2 + 1.5}
        width={w - 1.4}
        height={h * 0.16}
        rx={0.6}
        fill={FACE}
        opacity={0.4}
      />
    </g>
  );
}

/** 8 索：四角四根长竹节，中间两对短竹节上下相交（上排 ∧ 即倒 M，下排 ∨ 即 M） */
function EightSouFace() {
  return (
    <g>
      <Stick x={12.8} y={16} w={3.2} h={16} color={JADE} />
      <Stick x={27.2} y={16} w={3.2} h={16} color={JADE} />
      <Stick x={12.8} y={40} w={3.2} h={16} color={JADE} />
      <Stick x={27.2} y={40} w={3.2} h={16} color={JADE} />
      <Stick x={17.3} y={15.75} w={2.7} h={11} color={JADE} rot={30} />
      <Stick x={22.7} y={15.75} w={2.7} h={11} color={JADE} rot={-30} />
      <Stick x={17.3} y={40.25} w={2.7} h={11} color={JADE} rot={-30} />
      <Stick x={22.7} y={40.25} w={2.7} h={11} color={JADE} rot={30} />
    </g>
  );
}

/** 1 索：孔雀（简化造型，保留鸟身、头冠、尾羽特征） */
function BirdFace() {
  return (
    <g>
      <path d="M15.5 30 C 9.5 35.5 6.8 43 8.2 50 C 12 46 15 40.5 18 35 Z" fill={JADE} />
      <path d="M19.5 31 C 15.5 39.5 14.6 46 15.6 52 C 19 46 21 40 22.4 34 Z" fill={CRIMSON} />
      <path d="M23.2 30.5 C 22.4 39 23.2 46 25 51 C 27.2 45 27.2 38 26 32 Z" fill={JADE} />
      <ellipse cx="21" cy="29" rx="6.6" ry="8.6" transform="rotate(-20 21 29)" fill={JADE} />
      <ellipse cx="20" cy="30" rx="3.2" ry="5.2" transform="rotate(-20 20 30)" fill={JADE_DARK} />
      <circle cx="25.4" cy="17.6" r="4.4" fill={JADE} />
      <circle cx="24.2" cy="13.1" r="1.5" fill={CRIMSON} />
      <circle cx="26.4" cy="13.9" r="1.2" fill={CRIMSON} />
      <path d="M29.3 16.7 L34.8 18.4 L29.5 20.3 Z" fill={CRIMSON} />
      <circle cx="26.5" cy="17" r="1.1" fill={INK} />
      <circle cx="26.2" cy="16.7" r="0.35" fill={FACE} />
    </g>
  );
}

/** 索子着色（照参考图）：5 索中柱红 / 7 索顶柱红 / 9 索中列红 / 其余玉绿；赤 5 索整张转红 */
function souColor(n: number, i: number, red: boolean): string {
  if (red) return CRIMSON;
  if (n === 5) return i === 2 ? CRIMSON : JADE;
  if (n === 7) return i === 0 ? CRIMSON : JADE;
  if (n === 9) return i === 1 || i === 4 || i === 7 ? CRIMSON : JADE;
  return JADE;
}

function SouFace({ n, red }: { n: number; red: boolean }) {
  if (n === 1) return <BirdFace />;
  if (n === 8) return <EightSouFace />;
  const layout = STICK_LAYOUT[n];
  if (!layout) return null;
  return (
    <>
      {layout.pts.map(([x, y], i) => (
        <Stick key={i} x={x} y={y} w={layout.w} h={layout.h} color={souColor(n, i, red)} />
      ))}
    </>
  );
}

function HonorFace({ id }: { id: number }) {
  if (id === 31) {
    return <rect x="10" y="13" width="20" height="30" rx="3" fill="none" stroke={INDIGO} strokeWidth="1.4" />;
  }
  const ch = HONOR_CHAR[id];
  if (!ch) return null;
  const color = id === 33 ? CRIMSON : id === 32 ? JADE : INK;
  return (
    <text
      x="20"
      y="29"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="24"
      fontWeight="600"
      fill={color}
      fontFamily={SERIF}
    >
      {ch}
    </text>
  );
}

function Face({ tile }: { tile: TileType }) {
  const red = Boolean(tile.red);
  if (tile.id < 9) return <ManFace n={tile.id + 1} red={red} />;
  if (tile.id < 18) return <PinFace n={tile.id - 8} red={red} />;
  if (tile.id < 27) return <SouFace n={tile.id - 17} red={red} />;
  return <HonorFace id={tile.id} />;
}

export interface TileProps {
  tile: TileType;
  size?: TileSize;
  onClick?: () => void;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
  dimmed?: boolean;
  title?: string;
  className?: string;
}

export function Tile({ tile, size = 'md', onClick, onContextMenu, dimmed, title, className }: TileProps) {
  const label = tileLabel(tile);
  const interactive = Boolean(onClick || onContextMenu);
  return (
    <div
      title={title ?? label}
      aria-label={label}
      onClick={onClick}
      onContextMenu={onContextMenu}
      className={[
        SIZE_CLASS[size],
        'relative shrink-0 select-none',
        interactive ? 'cursor-pointer transition-transform duration-75 hover:-translate-y-0.5 active:translate-y-0' : '',
        dimmed ? 'opacity-35' : '',
        className ?? '',
      ].join(' ')}
    >
      <svg viewBox="0 0 40 56" className="h-full w-full" role="img" aria-hidden={interactive}>
        <rect x="0.75" y="0.75" width="38.5" height="54.5" rx="5" fill={FACE} stroke={BORDER} strokeWidth="1.5" />
        <rect x="2.6" y="2.6" width="34.8" height="50.8" rx="3.6" fill="none" stroke={INNER} strokeWidth="0.9" />
        <Face tile={tile} />
      </svg>
    </div>
  );
}

/** 只显示背面（未翻开的指示牌等场景） */
export function TileBack({ size = 'md', className }: { size?: TileSize; className?: string }) {
  return (
    <div className={[SIZE_CLASS[size], 'shrink-0 select-none', className ?? ''].join(' ')}>
      <svg viewBox="0 0 40 56" className="h-full w-full">
        <rect x="0.75" y="0.75" width="38.5" height="54.5" rx="5" fill="#2f5d50" stroke="#1f4438" strokeWidth="1.5" />
        <rect x="5" y="5" width="30" height="46" rx="3" fill="none" stroke="#3f7a68" strokeWidth="1" />
      </svg>
    </div>
  );
}
