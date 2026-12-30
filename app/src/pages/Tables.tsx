import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { RulesBanner } from '../components/RulesBanner';
import {
  FU_ROWS,
  HAN_COLS,
  LIMIT_NAME,
  buildFuTable,
  buildLimitRows,
  tsumoTuple,
  type LimitRow,
  type TableCell,
  type TableRow,
} from '../data/scoreTables';
import { isCustomRules } from '../engine/rules';
import { useRules } from '../state/rulePrefs';

function CellView({ cell, dealer }: { cell: TableCell | null; dealer: boolean }) {
  if (!cell) return <span className="text-stone-300">—</span>;
  const capped = cell.limit !== null;
  return (
    <div className="flex flex-col items-center leading-tight">
      <span className={capped ? 'font-medium text-jade' : 'text-stone-800'}>
        {cell.ron === null ? '仅自摸' : cell.ron}
      </span>
      <span className="text-[11px] text-stone-400">{tsumoTuple(cell, dealer)}</span>
    </div>
  );
}

function FuPointsTable({ title, subtitle, dealer, rows }: { title: string; subtitle: string; dealer: boolean; rows: TableRow[] }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-medium text-stone-900">{title}</h3>
        <span className="text-xs text-stone-400">{subtitle}</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-center text-[13px]">
          <thead>
            <tr className="text-stone-500">
              <th className="py-2 pr-2 text-left font-medium">符 \ 番</th>
              {HAN_COLS.map((h) => (
                <th key={h} className="py-2 font-medium">
                  {h} 番
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.fu} className="border-t border-stone-100">
                <td className="py-1.5 pr-2 text-left font-mono text-stone-500">{row.fu} 符</td>
                {row.cells.map((cell, i) => (
                  <td key={i} className={['py-1.5', cell?.limit ? 'bg-jade/5' : ''].join(' ')}>
                    <CellView cell={cell} dealer={dealer} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-5 text-stone-400">
        大数字 = 荣和（放铳者支付）；小字 = 自摸（
        {dealer ? '庄家自摸：每家付' : '闲家自摸：闲家各付 / 庄家付'}）。绿色底 = 已封顶（满贯以上）。
      </p>
    </section>
  );
}

function LimitTable({ rows }: { rows: LimitRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse text-center text-[13px]">
        <thead className="text-stone-500">
          <tr>
            <th className="py-2 pr-2 text-left font-medium">档位</th>
            <th className="py-2 font-medium">番数</th>
            <th className="py-2 font-medium">亲家荣和</th>
            <th className="py-2 font-medium">亲家自摸（每家）</th>
            <th className="py-2 font-medium">子家荣和</th>
            <th className="py-2 font-medium">子家自摸（闲家 / 庄家）</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const name = row.dealer.limit ? LIMIT_NAME[row.dealer.limit] : row.name;
            const downgraded = row.key === 'yakuman' && row.dealer.limit !== 'yakuman';
            return (
              <tr key={row.key} className="border-t border-stone-100">
                <td className="py-2 pr-2 text-left font-medium text-stone-800">{name}</td>
                <td className="py-2 text-stone-600">
                  {row.range}
                  {downgraded && <span className="ml-1 text-xs text-amber-700">（当前设置按三倍满）</span>}
                </td>
                <td className="py-2 text-stone-800">{row.dealer.ron}</td>
                <td className="py-2 text-stone-800">{row.dealer.dealerShare}</td>
                <td className="py-2 text-stone-800">{row.nonDealer.ron}</td>
                <td className="py-2 text-stone-800">{tsumoTuple(row.nonDealer, false)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Tables() {
  const rules = useRules();

  // 表格由引擎按当前规则实时生成（切上满贯 / 累计役满改了这里跟着变）
  const dealerRows = useMemo(() => buildFuTable(true), [rules]);
  const nonDealerRows = useMemo(() => buildFuTable(false), [rules]);
  const limitRows = useMemo(() => buildLimitRows(), [rules]);
  const custom = isCustomRules(rules);

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">符点速查</h1>
      <p className="mt-2 max-w-3xl text-[15px] leading-7 text-stone-500">
        符数怎么数、点数怎么算、常见番符组合各是多少点。表格不是手抄的，而是由算点引擎按当前规则设置实时算出，
        与「点数计算」结果永远一致。
      </p>
      <RulesBanner />

      {/* 一、点数公式 */}
      <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-medium text-stone-900">基本点</h3>
          <p className="mt-2 font-mono text-[15px] text-stone-800">a = 符 × 2^(番 + 2)</p>
          <p className="mt-2 text-[13px] leading-6 text-stone-500">
            满贯起封顶：满贯 2000 · 跳满 3000 · 倍满 4000 · 三倍满 6000 · 役满 8000（× 役满倍数）。
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-medium text-stone-900">荣和</h3>
          <p className="mt-2 font-mono text-[15px] text-stone-800">庄 6a · 闲 4a</p>
          <p className="mt-2 text-[13px] leading-6 text-stone-500">放铳者支付，向上进位到百位。</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-medium text-stone-900">自摸</h3>
          <p className="mt-2 font-mono text-[15px] text-stone-800">庄 2a · 闲 2a / a</p>
          <p className="mt-2 text-[13px] leading-6 text-stone-500">
            庄家自摸：每家付 2a；闲家自摸：庄家付 2a、另两家闲家各付 a，各自进位到百位。
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-medium text-stone-900">本场 / 供托</h3>
          <p className="mt-2 font-mono text-[15px] text-stone-800">每本 +300 · 每根 +1000</p>
          <p className="mt-2 text-[13px] leading-6 text-stone-500">
            本场：荣和放铳者全付，自摸每家各付 100 × 本场。立直棒归和牌者（上表不含本场与供托）。
          </p>
        </div>
      </section>

      {/* 二、符数计算规则 */}
      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">符数计算规则</h2>
        <p className="mt-1 text-[13px] text-stone-500">默认雀魂口径；连风符数跟随「规则设置」里的开关（当前 {rules.doubleWindPairFu} 符）。</p>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-medium text-stone-900">固定加符</h3>
            <ul className="mt-3 divide-y divide-stone-100 text-[14px]">
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">符底</span>
                <span className="font-mono text-stone-900">20 符</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">门前清荣和</span>
                <span className="font-mono text-stone-900">+10 符</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">自摸</span>
                <span className="font-mono text-stone-900">+2 符</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">听牌形：单骑 / 嵌张 / 边张</span>
                <span className="font-mono text-stone-900">+2 符（两面 0）</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">雀头：三元牌 / 场风 / 自风</span>
                <span className="font-mono text-stone-900">+2 符</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-stone-700">雀头：连风牌（自风 = 场风）</span>
                <span className="font-mono text-stone-900">+{rules.doubleWindPairFu} 符</span>
              </li>
            </ul>
            <p className="mt-2 text-xs leading-5 text-stone-400">雀头同时是自风与场风时按连风计（不叠加自风 +2）。</p>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-medium text-stone-900">刻子与杠</h3>
            <div className="mt-3 overflow-hidden rounded-xl border border-stone-200">
              <table className="w-full text-center text-[14px]">
                <thead className="bg-stone-50 text-[13px] text-stone-500">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">面子</th>
                    <th className="px-3 py-2 font-medium">中张（2–8）</th>
                    <th className="px-3 py-2 font-medium">幺九牌 / 字牌</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['明刻', '2 符', '4 符'],
                    ['暗刻', '4 符', '8 符'],
                    ['明杠（含加杠）', '8 符', '16 符'],
                    ['暗杠', '16 符', '32 符'],
                  ].map(([name, mid, term]) => (
                    <tr key={name} className="border-t border-stone-100">
                      <td className="px-3 py-2 text-left text-stone-700">{name}</td>
                      <td className="px-3 py-2 font-mono text-stone-900">{mid}</td>
                      <td className="px-3 py-2 font-mono text-stone-900">{term}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs leading-5 text-stone-400">
              荣和完成的刻子按明刻计；暗杠不破门清；顺子 0 符。
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-medium text-stone-900">特殊牌型与进位</h3>
            <ul className="mt-3 space-y-2 text-[14px] leading-6 text-stone-700">
              <li>
                · <span className="font-medium">七对子</span>：固定 <span className="font-mono">25 符</span>（不再加符、不进位）
              </li>
              <li>
                · <span className="font-medium">平和自摸</span>：固定 <span className="font-mono">20 符</span>
              </li>
              <li>
                · <span className="font-medium">有副露的平和形</span>（食下平和形）：按 <span className="font-mono">30 符</span> 计
              </li>
              <li>
                · 其余牌型把各项加完后 <span className="font-medium">向上进位到十位</span>；不足 30 符按{' '}
                <span className="font-mono">30 符</span> 计（七对子 25 符除外）
              </li>
            </ul>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-medium text-stone-900">算一个例子</h3>
            <p className="mt-3 text-[14px] leading-7 text-stone-700">
              门清 · 荣和 · 中张明刻一组、役牌雀头、嵌张听牌：
            </p>
            <p className="mt-2 font-mono text-[13px] leading-7 text-stone-600">
              符底 20 + 门前清荣和 10 + 嵌张 2 + 雀头 2 + 明刻 2 = 36 → 进位 <span className="font-medium text-stone-900">40 符</span>
            </p>
            <p className="mt-3 text-[13px] leading-6 text-stone-500">
              再按「番数 + 符数」查下面的表，或到{' '}
              <Link to="/calculator" className="text-jade hover:underline">
                点数计算
              </Link>{' '}
              输入具体手牌看完整展开。
            </p>
          </div>
        </div>
      </section>

      {/* 三、点数速查表 */}
      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight text-stone-900">点数速查表（1–4 番 × 20–110 符）</h2>
          <span className="text-[13px] text-stone-400">共 {FU_ROWS.length} 行 × {HAN_COLS.length} 列 × 庄闲两表</span>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <FuPointsTable title="亲家（庄家）点数表" subtitle="荣和（自摸：每家付）" dealer rows={dealerRows} />
          <FuPointsTable title="子家（闲家）点数表" subtitle="荣和（自摸：闲家各付 / 庄家付）" dealer={false} rows={nonDealerRows} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs leading-5 text-stone-400">
          <span>「—」= 该组合不成立：20 符只有平和自摸（2 番起、仅自摸）；25 符为七对子（2 番起）。</span>
          <span>
            满贯线：4 番 40 符、3 番 70 符；{rules.kiriageMangan ? '当前开了切上满贯：4 番 30 符、3 番 60 符也记满贯。' : '当前无切上满贯：4 番 30 符 仍记 7700 / 11600。'}
          </span>
        </div>
      </section>

      {/* 四、满贯以上 */}
      <section className="mt-8">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">满贯以上（只看番数，与符无关）</h2>
        <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <LimitTable rows={limitRows} />
          <p className="mt-3 text-xs leading-5 text-stone-400">
            役满之间的复合按成立个数累乘（双倍役满名单见{' '}
            <Link to="/settings" className="text-jade hover:underline">
              规则设置
            </Link>
            ）。当前口径：{rules.doubleYakuman.length} 项双倍役满 · 累计役满
            {rules.kazoeYakuman ? '开启（13 番以上封顶单倍役满）' : '关闭（13 番以上按三倍满）'}。
          </p>
        </div>
      </section>

      <p className="mt-6 text-[13px] leading-6 text-stone-400">
        表格与说明均按{isCustomRules(rules) ? '当前自定义规则' : '雀魂默认口径'}生成
        {custom && (
          <>
            （与雀魂默认不同，
            <Link to="/settings" className="text-jade hover:underline">
              去设置里核对
            </Link>
            ）
          </>
        )}
        。完整规则来源与复核记录见计划文档 §3 与参考图 `日麻点数表.png`。
      </p>
    </div>
  );
}
