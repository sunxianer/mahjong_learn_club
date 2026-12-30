import { Link, useParams } from 'react-router-dom';
import { Tile } from '../components/Tile';
import { findYaku, hanLabel } from '../data/yaku';
import { parse, parseGroups } from '../engine/tiles';
import type { YakuDef } from '../engine/types';

function ExampleView({ example }: { example: NonNullable<YakuDef['example']> }) {
  const groups = parseGroups(example.hand);
  const handCount = groups.reduce((n, g) => n + g.length, 0);
  const melds = (example.melds ?? []).map((m) => parse(m));
  const winTile = example.winTile ? parse(example.winTile)[0] : undefined;

  return (
    <div className="flex flex-wrap items-end gap-6">
      <div>
        <div className="mb-2 text-[13px] text-stone-500">手牌（{handCount} 张 · 按面子分组）</div>
        <div className="flex flex-wrap items-end gap-3.5">
          {groups.map((group, i) => (
            <div key={i} className="flex gap-1">
              {group.map((t, j) => (
                <Tile key={j} tile={t} size="lg" />
              ))}
            </div>
          ))}
        </div>
      </div>

      {melds.length > 0 && (
        <div>
          <div className="mb-2 text-[13px] text-stone-500">副露</div>
          <div className="flex flex-wrap items-end gap-3.5">
            {melds.map((group, i) => (
              <div key={i} className="flex gap-1">
                {group.map((t, j) => (
                  <Tile key={j} tile={t} size="lg" />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {winTile && (
        <div>
          <div className="mb-2 text-[13px] text-stone-500">和牌张</div>
          <Tile tile={winTile} size="lg" />
        </div>
      )}
    </div>
  );
}

export function YakuDetail() {
  const { id } = useParams();
  const yaku = id ? findYaku(id) : undefined;

  if (!yaku) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-stone-500">没有这条番种。</p>
        <Link to="/yaku" className="mt-4 inline-block text-sm text-jade hover:underline">
          返回图鉴
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-5xl">
      <Link to="/yaku" className="text-xs text-stone-500 hover:text-stone-800">
        ← 番种图鉴
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">{yaku.nameZh}</h1>
          <p className="mt-2 text-[15px] text-stone-500">
            {yaku.nameJa} · {yaku.nameEn}
          </p>
        </div>
        <span className="rounded-lg bg-stone-900 px-3.5 py-2 text-[15px] text-white">{hanLabel(yaku)}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {yaku.tags.map((tag) => (
          <span key={tag} className="rounded bg-jade/10 px-2 py-0.5 text-[11px] text-jade">
            {tag}
          </span>
        ))}
      </div>

      <p className="mt-6 text-base leading-8 text-stone-700 max-w-3xl">{yaku.desc}</p>

      {yaku.example && (
        <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-medium text-stone-800">示例牌型</h2>
            <code className="font-mono text-[13px] text-stone-400">
              {yaku.example.hand} ＋ 和牌 {yaku.example.winTile ?? '—'}
            </code>
          </div>
          <div className="mt-4">
            <ExampleView example={yaku.example} />
          </div>
          <p className="mt-4 text-xs text-stone-400">示例仅示牌型结构；是否成立还看副露与否、和牌方式等条件。</p>
        </section>
      )}

      {yaku.pitfalls && yaku.pitfalls.length > 0 && (
        <section className="mt-6">
          <h2 className="text-base font-medium text-stone-800">易错点</h2>
          <ul className="mt-2 space-y-1.5">
            {yaku.pitfalls.map((p) => (
              <li key={p} className="flex gap-2.5 text-[15px] leading-7 text-stone-600">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-crimson" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {yaku.aliases.length > 0 && (
        <section className="mt-6 text-xs leading-6 text-stone-400">
          别称：{yaku.aliases.join(' / ')}
        </section>
      )}
    </article>
  );
}
