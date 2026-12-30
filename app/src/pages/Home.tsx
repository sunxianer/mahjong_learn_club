import { Link } from 'react-router-dom';
import { Tile } from '../components/Tile';
import { YAKU } from '../data/yaku';

const GROUPS: { label: string; tiles: { id: number; red?: boolean }[] }[] = [
  { label: '万', tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id })) },
  { label: '筒', tiles: [9, 10, 11, 12, 13, 14, 15, 16, 17].map((id) => ({ id })) },
  { label: '索', tiles: [18, 19, 20, 21, 22, 23, 24, 25, 26].map((id) => ({ id })) },
  { label: '字', tiles: [27, 28, 29, 30, 31, 32, 33].map((id) => ({ id })) },
  { label: '赤', tiles: [4, 13, 22].map((id) => ({ id, red: true })) },
];

const CARDS = [
  {
    to: '/yaku',
    title: '番种图鉴',
    status: '数据结构已就绪',
    desc: `${YAKU.length} 条役（含役满与双倍役满），支持按名称、别称、番数检索，每条带示例牌型与易错点。`,
  },
  {
    to: '/calculator',
    title: '点数计算',
    status: '可用 · 已接入引擎',
    desc: '牌盘 + 副露 + 和牌张 + 场况，实时给出分解、役、符、点数、本场供托与完整算式。',
  },
  {
    to: '/practice',
    title: '练习判卷',
    status: '可用 · 自动出题',
    desc: '判番、算符、算点三档，基础 / 进阶两种难度，可选计入宝牌；作答即判并给解析，错题重练，历史存本机。',
  },
  {
    to: '/tables',
    title: '符点速查',
    status: '可用 · 规则与速查表',
    desc: '符数怎么数（符底、雀头、刻杠、听牌形、特殊牌型与进位）+ 亲家 / 子家点数速查表与满贯以上档位，由引擎按当前规则实时生成。',
  },
  {
    to: '/settings',
    title: '规则设置',
    status: '可用 · 雀魂默认',
    desc: '赤宝牌、食断、连风符数、切上满贯、累计役满、双倍役满范围都能开关，改完对计算器与练习立刻生效。',
  },
];

export function Home() {
  return (
    <div className="space-y-16">
      <section className="pt-2">
        <p className="text-xs font-medium tracking-[0.22em] text-jade">RIICHI MAHJONG · 雀魂口径</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
          查番种、算点数，顺便把符算明白
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-stone-600">
          本地运行的日麻工具站。刻意只做算分这一件事：
          <span className="text-stone-900">手牌分解 → 役种判定 → 符数计算 → 点数换算</span>
          ，一条引擎供图鉴、计算器、练习三处复用，结果页会把每一步展开给你看。
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to="/yaku"
            className="rounded-lg bg-stone-900 px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-stone-700"
          >
            先看番种图鉴
          </Link>
          <Link
            to="/calculator"
            className="rounded-lg border border-stone-300 px-5 py-2.5 text-[15px] text-stone-700 transition-colors hover:bg-white"
          >
            去牌盘点两下
          </Link>
        </div>
      </section>

      <section>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => (
            <Link
              key={c.to}
              to={c.to}
              className="group rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:shadow"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-medium text-stone-900">{c.title}</h3>
                <span className="text-stone-300 transition-colors group-hover:text-stone-500">→</span>
              </div>
              <p className="mt-1.5 text-xs text-jade">{c.status}</p>
              <p className="mt-3 text-sm leading-7 text-stone-600">{c.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-medium text-stone-900">牌面 · 34 种 + 赤 5</h2>
            <span className="text-[13px] text-stone-400">自绘 SVG，三种尺寸复用</span>
          </div>
          <div className="mt-5 flex flex-col gap-2.5">
            {GROUPS.map((g) => (
              <div key={g.label} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-[13px] text-stone-400">{g.label}</span>
                <div className="flex flex-wrap gap-1.5">
                  {g.tiles.map((t) => (
                    <Tile key={`${t.id}-${t.red ? 'r' : 'n'}`} tile={t} size="lg" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-6 text-sm leading-7 text-stone-600">
          <p className="font-medium text-stone-800">当前进度：P0–P4 完成 + 上线准备（SEO 预渲染 / 规则开关 / 练习难度与历史）</p>
          <p className="mt-1">
            已完成：{YAKU.length} 条番种图鉴（可检索、按档位与门清/食下筛选）、算点引擎（分解 → 役 → 符 → 点数，213 条测试）、
            计算器（牌盘 + 副露 + 和牌张 + 场况 → 实时结果与完整算式）、练习（判番 / 算符 / 算点 × 基础 / 进阶，错题重练、历史存本机）、
            规则设置（差异项开关，即时生效）、SEO 预渲染（每条番种独立页面 + sitemap / robots，可静态托管）。
          </p>
        </div>
      </section>
    </div>
  );
}
