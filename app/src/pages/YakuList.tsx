import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { YakuDef } from '../engine/types';
import { TIER_LABELS, TIER_ORDER, YAKU, hanLabel, yakuTier, type YakuTier } from '../data/yaku';

function matches(y: YakuDef, q: string): boolean {
  if (q === '') return true;
  const hay = [y.nameZh, y.nameJa, y.nameEn, y.id, ...y.aliases, ...y.tags].join(' ').toLowerCase();
  return hay.includes(q);
}

type Filter = 'all' | YakuTier;

type Mode = 'all' | 'menzen' | 'open';

const MODE_LABEL: Record<Mode, string> = { all: '不限', menzen: '仅门清', open: '食下可' };

export function YakuList() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [mode, setMode] = useState<Mode>('all');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return YAKU.filter((y) => {
      if (filter !== 'all' && yakuTier(y) !== filter) return false;
      if (mode === 'menzen' && !(y.yakuman === 0 && y.hanOpen === 0)) return false;
      if (mode === 'open' && y.hanOpen === 0) return false;
      return matches(y, q);
    });
  }, [query, filter, mode]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">番种图鉴</h1>
          <p className="mt-2 text-[15px] leading-7 text-stone-500">
            雀魂采用 42 项（役牌合一计）；本表把役牌拆成自风 / 场风 / 三元 3 条、并含流局满贯，共 {YAKU.length} 条。
          </p>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜名称 / 日文 / 别称，如 断幺、タンヤオ、七对子"
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-[15px] text-stone-800 outline-none placeholder:text-stone-400 focus:border-stone-500 sm:w-96"
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>
          全部
        </FilterChip>
        {TIER_ORDER.map((t) => (
          <FilterChip key={t} active={filter === t} onClick={() => setFilter(t)}>
            {TIER_LABELS[t]}
          </FilterChip>
        ))}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-stone-500">门清 / 食下</span>
        {(['all', 'menzen', 'open'] as Mode[]).map((m) => (
          <FilterChip key={m} active={mode === m} onClick={() => setMode(m)}>
            {MODE_LABEL[m]}
          </FilterChip>
        ))}
      </div>

      <p className="mt-5 text-[13px] text-stone-400">共 {list.length} 条</p>

      {list.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 py-16 text-center text-sm text-stone-500">
          没有匹配的番种。换个关键词试试。
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((y) => (
            <Link
              key={y.id}
              to={`/yaku/${y.id}`}
              className="group flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-medium text-stone-900">{y.nameZh}</h2>
                  <p className="mt-0.5 text-[13px] text-stone-400">
                    {y.nameJa}
                    {y.nameJa !== y.nameEn ? ` · ${y.nameEn}` : ''}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-stone-100 px-2 py-1 text-xs text-stone-600">
                  {hanLabel(y)}
                </span>
              </div>
              <p className="mt-3 line-clamp-2 flex-1 text-sm leading-6 text-stone-600">{y.desc}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {y.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="rounded bg-jade/10 px-2 py-0.5 text-xs text-jade">
                    {tag}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'rounded-full px-3.5 py-1.5 text-[13px] transition-colors',
        active ? 'bg-stone-900 text-white' : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
