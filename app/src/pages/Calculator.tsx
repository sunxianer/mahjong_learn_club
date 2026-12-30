import { useEffect, useMemo, useState } from 'react';
import { calculate } from '../engine/score';
import { situationBlockReason } from '../engine/yaku';
import { parse, sameTile } from '../engine/tiles';
import type {
  HandInput,
  LimitTier,
  Meld,
  ScoreResult,
  Situation,
  Tile as TileType,
  Wind,
} from '../engine/types';
import { Tile } from '../components/Tile';
import { DecompView } from '../components/DecompView';
import { PAD_RED_IDS, PAD_ROWS, TilePad } from '../components/TilePad';
import { MeldPad, handLimit, meldCounts, parseMeldsParam } from '../components/MeldPad';
import { RulesBanner } from '../components/RulesBanner';
import { useRules } from '../state/rulePrefs';

const WINDS: { value: Wind; label: string }[] = [
  { value: 0, label: '东' },
  { value: 1, label: '南' },
  { value: 2, label: '西' },
  { value: 3, label: '北' },
];

const WIN_TYPE_OPTIONS: { value: 'ron' | 'tsumo'; label: string }[] = [
  { value: 'ron', label: '荣和' },
  { value: 'tsumo', label: '自摸' },
];

const LIMIT_TEXT: Record<LimitTier, string> = {
  mangan: '满贯',
  haneman: '跳满',
  baiman: '倍满',
  sanbaiman: '三倍满',
  yakuman: '役满',
};

/** 互斥的场面项：选了一个就要取消另一个 */
const SIT_CONFLICTS: Partial<Record<keyof Situation, (keyof Situation)[]>> = {
  riichi: ['doubleRiichi'],
  doubleRiichi: ['riichi'],
  ippatsu: ['rinshan'],
  rinshan: ['haitei', 'ippatsu'],
  haitei: ['rinshan'],
};

const SIT_FLAGS: { key: keyof Situation; label: string }[] = [
  { key: 'riichi', label: '立直' },
  { key: 'doubleRiichi', label: '两立直' },
  { key: 'ippatsu', label: '一发' },
  { key: 'rinshan', label: '岭上开花' },
  { key: 'chankan', label: '抢杠' },
  { key: 'haitei', label: '海底摸月' },
  { key: 'houtei', label: '河底捞鱼' },
  { key: 'tenhou', label: '天和' },
  { key: 'chiihou', label: '地和' },
];

function Seg<T extends string | number>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={[
            'rounded-md px-3 py-1 text-[13px] transition-colors',
            value === o.value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
          ].join(' ')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  max: number;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-stone-500">
      {label}
      <span className="inline-flex items-center overflow-hidden rounded-lg border border-stone-200 bg-white">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="px-2 py-1 text-stone-500 hover:bg-stone-50"
          aria-label={`${label}减一`}
        >
          −
        </button>
        <span className="w-7 text-center text-[13px] text-stone-800">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          className="px-2 py-1 text-stone-500 hover:bg-stone-50"
          aria-label={`${label}加一`}
        >
          ＋
        </button>
      </span>
    </span>
  );
}

function IndicatorPicker({
  value,
  onChange,
  allowRed = true,
  label = '宝牌指示牌',
  disabled = false,
  disabledHint,
}: {
  value: TileType[];
  onChange: (v: TileType[]) => void;
  allowRed?: boolean;
  label?: string;
  disabled?: boolean;
  disabledHint?: string;
}) {
  const [open, setOpen] = useState(false);

  const add = (t: TileType) => {
    if (value.length >= 5) return;
    onChange([...value, t]);
  };
  const removeLastById = (id: number) => {
    for (let i = value.length - 1; i >= 0; i--) {
      const t = value[i];
      if (t && t.id === id) {
        onChange([...value.slice(0, i), ...value.slice(i + 1)]);
        return;
      }
    }
  };

  if (disabled) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="shrink-0 text-[13px] text-stone-400">{label}</span>
        <span className="text-[13px] text-stone-400">{disabledHint ?? '当前不可选'}</span>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="shrink-0 text-[13px] text-stone-500">{label}</span>
        {value.map((t, i) => (
          <button
            key={i}
            type="button"
            title="点击移除"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="rounded-md p-0.5 hover:ring-2 hover:ring-crimson/50"
          >
            <Tile tile={t} size="sm" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md border border-stone-200 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50"
        >
          {open ? '收起' : value.length > 0 ? '继续添加' : '选指示牌'}
        </button>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-md border border-stone-200 px-2.5 py-1 text-xs text-stone-600 hover:bg-stone-50"
          >
            清空
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2 flex flex-col gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-3">
          {PAD_ROWS.map((row) => (
            <div key={row.label} className="flex items-center gap-1.5">
              <span className="w-4 shrink-0 text-[11px] text-stone-400">{row.label}</span>
              <div className="flex flex-wrap gap-1">
                {row.ids.map((id) => (
                  <Tile
                    key={id}
                    tile={{ id }}
                    size="sm"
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
            <div className="flex items-center gap-1.5">
              <span className="w-4 shrink-0 text-[11px] text-stone-400">赤</span>
              <div className="flex gap-1">
                {PAD_RED_IDS.map((id) => (
                  <Tile
                    key={`red-${id}`}
                    tile={{ id, red: true }}
                    size="sm"
                    onClick={() => add({ id, red: true })}
                  />
                ))}
              </div>
            </div>
          )}
          <p className="text-[11px] text-stone-400">左键添加、右键减少，最多 5 张</p>
        </div>
      )}
    </div>
  );
}

export function ResultPanel({
  result,
  dealer,
  missing,
  need,
  hasWin,
  honba,
  sticks,
}: {
  result: ScoreResult | null;
  dealer: boolean;
  missing: number;
  need: number;
  hasWin: boolean;
  honba: number;
  sticks: number;
}) {
  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-6">
        <h3 className="text-base font-medium text-stone-800">结果</h3>
        <p className="mt-2 text-sm leading-7 text-stone-500">
          {missing > 0 ? `还差 ${missing} 张牌（这手牌需 ${need} 张，含和牌张）。` : ''}
          {hasWin ? '' : '还没有选和牌张。'}
          {missing === 0 && hasWin ? '正在计算…' : ''}
        </p>
        <ul className="mt-3 space-y-1 text-[13px] leading-6 text-stone-400">
          <li>· 手牌分解：哪几张组成哪个面子 / 雀头</li>
          <li>· 役与番数逐条列出，宝牌单列</li>
          <li>· 符：逐项相加后进位到十位</li>
          <li>· 点数：庄闲 × 荣和 / 自摸</li>
        </ul>
      </div>
    );
  }

  if (result.yaku.length === 0) {
    return (
      <div className="rounded-2xl border border-crimson/30 bg-white p-6 shadow-sm">
        <h3 className="text-base font-medium text-stone-800">结果</h3>
        <ul className="mt-3 space-y-1.5">
          {result.warnings.map((w) => (
            <li key={w} className="rounded-lg bg-crimson/5 px-3 py-2 text-[13px] leading-6 text-crimson">
              {w}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const kindText = result.payment.kind === 'tsumo' ? '自摸' : '荣和';
  const seatText = dealer ? '庄家' : '闲家';
  const fuSum = result.fuItems.reduce((n, f) => n + f.value, 0);
  /** 牌型本身点数（不含本场、供托）：本场每本共 +300、供托每根 +1000 */
  const baseTotal = Math.max(0, result.payment.total - 300 * honba - 1000 * sticks);
  const hasExtra = honba > 0 || sticks > 0;

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-[13px] text-stone-500">
            {seatText}
            {kindText}
            <span className="text-stone-400">（牌型点数）</span>
          </p>
          <p className="mt-0.5 flex items-baseline gap-1">
            <span className="text-4xl font-semibold tracking-tight text-stone-900">
              {baseTotal.toLocaleString()}
            </span>
            <span className="text-base text-stone-500">点</span>
          </p>
        </div>
        {result.limit && (
          <span className="shrink-0 rounded-md bg-stone-900 px-2.5 py-1 text-xs text-white">
            {LIMIT_TEXT[result.limit]}
          </span>
        )}
      </div>

      {result.payment.kind === 'tsumo' && result.payment.perPlayer && (
        <p className="mt-1 text-xs text-stone-500">
          {(honba > 0
            ? result.payment.perPlayer.map((p) => ({ seat: p.seat, amount: p.amount - 100 * honba }))
            : result.payment.perPlayer
          )
            .map((p) => `${p.seat === 0 ? '庄家' : '闲家'} ${p.amount}`)
            .join(' · ')}
        </p>
      )}

      {hasExtra && (
        <div className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-[13px] leading-6 text-stone-600">
          <p>
            牌型 <span className="font-medium text-stone-900">{baseTotal.toLocaleString()}</span> 点
            {honba > 0 && <> · 本场 {honba} 本 +{300 * honba}</>}
            {sticks > 0 && <> · 供托 {sticks} 根 +{1000 * sticks}</>}
            {' = '}
            <span className="font-medium text-stone-900">
              实收 {result.payment.total.toLocaleString()} 点
            </span>
          </p>
          {honba > 0 && result.payment.kind === 'ron' && (
            <p className="text-xs text-stone-400">本场费荣和时由放铳者全付：300 × {honba}</p>
          )}
          {honba > 0 && result.payment.kind === 'tsumo' && (
            <p className="text-xs text-stone-400">
              本场费自摸时每家各付 100 × {honba}（庄家、闲家各多 {100 * honba}）
            </p>
          )}
        </div>
      )}

      {result.warnings.length > 0 && (
        <div className="mt-3 space-y-1">
          {result.warnings.map((w) => (
            <p key={w} className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] leading-6 text-amber-800">
              {w}
            </p>
          ))}
        </div>
      )}

      <div className="mt-5 space-y-4">
        <section>
          <h4 className="text-[13px] font-medium text-stone-500">手牌分解</h4>
          <div className="mt-2">
            <DecompView text={result.decomposition} />
          </div>
        </section>

        <section>
          <h4 className="text-[13px] font-medium text-stone-500">役</h4>
          <ul className="mt-2 space-y-1">
            {result.yaku.map((y, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-stone-800">{y.nameZh}</span>
                <span className="shrink-0 text-stone-500">{y.note ?? `${y.han} 番`}</span>
              </li>
            ))}
          </ul>
        </section>

        {result.fuItems.length > 0 && (
          <section>
            <h4 className="text-[13px] font-medium text-stone-500">符</h4>
            <p className="mt-2 text-[13px] leading-6 text-stone-700">
              {result.fuItems.map((f) => `${f.label} ${f.value}`).join(' + ')}
              <span className="text-stone-500"> ＝ {fuSum} → </span>
              <span className="font-medium text-stone-900">{result.fuTotal} 符</span>
            </p>
          </section>
        )}

        <details className="rounded-xl bg-stone-50 px-3 py-2">
          <summary className="cursor-pointer text-[13px] text-stone-600">完整算式</summary>
          <div className="mt-2 space-y-1 font-mono text-[12px] leading-6 text-stone-600">
            {result.breakdown.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}

interface InitialState {
  tiles: TileType[];
  winTile: TileType | null;
  melds: Meld[];
  winType: 'ron' | 'tsumo';
  seatWind: Wind;
  roundWind: Wind;
  honba: number;
  sticks: number;
}

function intParam(v: string | null, min: number, max: number, fallback: number): number {
  if (v === null) return fallback;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

function windParam(v: string | null, fallback: Wind): Wind {
  const n = intParam(v, 0, 3, -1);
  return n === -1 ? fallback : (n as Wind);
}

/**
 * 从 URL 读初始手牌与场况，方便分享/复现一手牌：
 * ?hand=666s111z33z&win=6s&melds=pon:555z,pon:777z&type=tsumo&seat=2&round=0&honba=1&sticks=0
 */
function initFromUrl(): InitialState {
  const empty: InitialState = {
    tiles: [],
    winTile: null,
    melds: [],
    winType: 'ron',
    seatWind: 1,
    roundWind: 0,
    honba: 0,
    sticks: 0,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const p = new URLSearchParams(window.location.search);
    const sit = {
      winType: p.get('type') === 'tsumo' ? ('tsumo' as const) : ('ron' as const),
      seatWind: windParam(p.get('seat'), 1 as Wind),
      roundWind: windParam(p.get('round'), 0 as Wind),
      honba: intParam(p.get('honba'), 0, 10, 0),
      sticks: intParam(p.get('sticks'), 0, 10, 0),
    };
    const meldsParam = p.get('melds');
    const melds = meldsParam ? parseMeldsParam(meldsParam) : [];
    if (melds === null) return { ...empty, ...sit };
    const hand = p.get('hand');
    if (!hand) return { ...empty, ...sit, melds };
    const tiles = parse(hand);
    if (tiles.length !== handLimit(melds.length)) return { ...empty, ...sit, melds };
    const w = p.get('win');
    const fromUrl: TileType | null = w ? (parse(w)[0] ?? null) : null;
    const winTile: TileType | null =
      fromUrl && tiles.some((t) => sameTile(t, fromUrl)) ? fromUrl : (tiles[tiles.length - 1] ?? null);
    return { ...sit, tiles, winTile, melds };
  } catch {
    return empty;
  }
}

export function Calculator() {
  const initial = useMemo(() => initFromUrl(), []);
  const [tiles, setTiles] = useState<TileType[]>(initial.tiles);
  const [winTile, setWinTile] = useState<TileType | null>(initial.winTile);
  const [melds, setMelds] = useState<Meld[]>(initial.melds);
  const [winType, setWinType] = useState<'ron' | 'tsumo'>(initial.winType);
  const [seatWind, setSeatWind] = useState<Wind>(initial.seatWind);
  const [roundWind, setRoundWind] = useState<Wind>(initial.roundWind);
  const [indicators, setIndicators] = useState<TileType[]>([]);
  const [uraIndicators, setUraIndicators] = useState<TileType[]>([]);
  const [honba, setHonba] = useState(initial.honba);
  const [sticks, setSticks] = useState(initial.sticks);
  const [sit, setSit] = useState<Partial<Record<keyof Situation, boolean>>>({});
  /** 规则开关（设置页改完即时重算） */
  const rules = useRules();
  /** 已选立直 / 两立直：里宝牌只有这时才能选、才计入 */
  const riichiOn = Boolean(sit.riichi || sit.doubleRiichi);

  // 取消立直后，已选的里宝牌指示牌自动清空
  useEffect(() => {
    if (!riichiOn && uraIndicators.length > 0) setUraIndicators([]);
  }, [riichiOn, uraIndicators.length]);

  /** 手牌上限：14 − 3×副露组数 */
  const limit = handLimit(melds.length);
  const reserved = useMemo(() => meldCounts(melds), [melds]);
  const missing = Math.max(0, limit - tiles.length);

  /** 增删副露：手牌超出新上限时从末尾裁掉（和牌张若被裁则顺延） */
  const changeMelds = (next: Meld[]) => {
    setMelds(next);
    const nextLimit = handLimit(next.length);
    if (tiles.length > nextLimit) {
      const trimmed = tiles.slice(0, nextLimit);
      setTiles(trimmed);
      if (winTile && !trimmed.some((t) => sameTile(t, winTile))) {
        setWinTile(trimmed[trimmed.length - 1] ?? null);
      }
    }
  };

  const result = useMemo<ScoreResult | null>(() => {
    if (tiles.length !== limit || !winTile) return null;
    const situation: Situation = {};
    for (const f of SIT_FLAGS) if (sit[f.key]) situation[f.key] = true;
    const input: HandInput = {
      concealed: tiles,
      melds,
      winTile,
      winType,
      seatWind,
      roundWind,
      situation,
      ...(indicators.length > 0 ? { doraIndicators: indicators } : {}),
      ...(riichiOn && uraIndicators.length > 0 ? { uraDoraIndicators: uraIndicators } : {}),
      ...(honba > 0 ? { honba } : {}),
      ...(sticks > 0 ? { riichiSticks: sticks } : {}),
    };
    return calculate(input);
  }, [
    tiles,
    melds,
    limit,
    winTile,
    winType,
    seatWind,
    roundWind,
    indicators,
    uraIndicators,
    riichiOn,
    honba,
    sticks,
    sit,
    rules,
  ]);

  /** 当前场况上下文（给校验函数用）：只依赖和牌方式、副露、自风与已勾的项 */
  const sitCtx = { melds, winType, seatWind, situation: sit as Situation };

  /** 点了标签：已勾的取消；未勾的先看前置条件，满足才勾，并清掉互斥项 */
  const toggleSit = (k: keyof Situation) => {
    if (sit[k]) {
      setSit((prev) => ({ ...prev, [k]: false }));
      return;
    }
    const base: Partial<Record<keyof Situation, boolean>> = { ...sit };
    for (const c of SIT_CONFLICTS[k] ?? []) base[c] = false;
    if (situationBlockReason({ melds, winType, seatWind, situation: base as Situation }, k)) return;
    setSit({ ...base, [k]: true });
  };

  // 和牌方式 / 副露 / 自风 改了以后，已经不成立的场况自动取消
  // （例：勾了岭上开花后又把最后一张杠移掉、或把自摸切成荣和）
  useEffect(() => {
    setSit((prev) => {
      let next: Partial<Record<keyof Situation, boolean>> | null = null;
      for (const f of SIT_FLAGS) {
        if (!prev[f.key]) continue;
        const working = (next ?? prev) as Situation;
        const reason = situationBlockReason({ melds, winType, seatWind, situation: working }, f.key);
        if (!reason) continue;
        if (!next) next = { ...prev };
        next[f.key] = false;
      }
      return next ?? prev;
    });
  }, [melds, winType, seatWind]);

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">点数计算</h1>
      <p className="mt-2 max-w-3xl text-[15px] leading-7 text-stone-500">
        点满手牌（含和牌张），选好和牌方式与场况，结果会按「分解 → 役 → 符 → 点数」逐项展开。规则以雀魂为准。
        有吃 / 碰 / 杠时在下方「副露」里加上，手牌上限会相应变成 14 − 3 × 副露组数。
      </p>
      <RulesBanner />

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <TilePad
            tiles={tiles}
            onChange={setTiles}
            winTile={winTile}
            onWinTileChange={setWinTile}
            max={limit}
            reserved={reserved}
            allowRed={rules.akaDora}
          />

          <MeldPad melds={melds} hand={tiles} onChange={changeMelds} allowRed={rules.akaDora} />

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-medium text-stone-700">场况</h3>
              <span className="text-xs text-stone-400">和牌方式 / 和牌张 / 自风 / 场风 缺一不可</span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[13px] text-stone-500">和牌方式</p>
                <Seg value={winType} onChange={setWinType} options={WIN_TYPE_OPTIONS} />
              </div>
              <div>
                <p className="mb-1.5 text-[13px] text-stone-500">自风</p>
                <Seg value={seatWind} onChange={setSeatWind} options={WINDS} />
              </div>
              <div>
                <p className="mb-1.5 text-[13px] text-stone-500">场风</p>
                <Seg value={roundWind} onChange={setRoundWind} options={WINDS} />
              </div>
              <div>
                <p className="mb-1.5 text-[13px] text-stone-500">本场 / 供托</p>
                <div className="flex flex-wrap items-center gap-3">
                  <NumField label="本场" value={honba} onChange={setHonba} max={10} />
                  <NumField label="立直棒" value={sticks} onChange={setSticks} max={10} />
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <IndicatorPicker value={indicators} onChange={setIndicators} allowRed={rules.akaDora} />
              <IndicatorPicker
                value={uraIndicators}
                onChange={setUraIndicators}
                allowRed={rules.akaDora}
                label="里宝牌指示牌"
                disabled={!riichiOn}
                disabledHint="仅立直 / 两立直时翻开（先在下方「场面」里选立直）"
              />
            </div>

            <div className="mt-4">
              <p className="text-[13px] text-stone-500">场面（选填）：立直 / 岭上 / 海底 等计数用</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SIT_FLAGS.map((f) => {
                  const checked = Boolean(sit[f.key]);
                  const reason = checked ? null : situationBlockReason(sitCtx, f.key);
                  const blocked = !checked && reason !== null;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => toggleSit(f.key)}
                      disabled={blocked}
                      title={reason ?? undefined}
                      className={[
                        'rounded-full px-3 py-1 text-[13px] transition-colors',
                        checked
                          ? 'bg-stone-900 text-white'
                          : blocked
                            ? 'cursor-not-allowed bg-white text-stone-300 ring-1 ring-stone-200'
                            : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100',
                      ].join(' ')}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const blocked = SIT_FLAGS.filter(
                  (f) => !sit[f.key] && situationBlockReason(sitCtx, f.key) !== null,
                );
                if (blocked.length === 0) return null;
                return (
                  <p className="mt-2 text-xs leading-5 text-stone-400">
                    灰色项当前不成立，鼠标悬停可看原因（例如「岭上开花」需要自摸且至少一组杠）。
                  </p>
                );
              })()}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-20">
          <ResultPanel
            result={result}
            dealer={seatWind === 0}
            missing={missing}
            need={limit}
            hasWin={winTile !== null}
            honba={honba}
            sticks={sticks}
          />
        </div>
      </div>
    </div>
  );
}
