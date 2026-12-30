import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_RULES, DOUBLE_YAKUMAN_CANDIDATES, isCustomRules } from '../engine/rules';
import { applyRules, restoreDefaultRules, useRules } from '../state/rulePrefs';

function Seg<T extends string | number | boolean>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={[
            'rounded-md px-3.5 py-1.5 text-[13px] transition-colors',
            value === o.value ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
          ].join(' ')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function RuleCard({
  code,
  title,
  desc,
  children,
}: {
  code: string;
  title: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-500">{code}</span>
        <h2 className="text-base font-medium text-stone-900">{title}</h2>
      </div>
      <p className="mt-1.5 text-sm leading-7 text-stone-600">{desc}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const FIXED_RULES: { code: string; item: string; value: string; note: string }[] = [
  { code: 'R07', item: '包牌（责任支付）', value: '仅大三元 / 大四喜', note: '本工具只算牌型与点数，不做多人支付分摊' },
  { code: 'R08', item: '流局满贯', value: '有（5 番满贯）', note: '属牌局流程，计算器不涉及' },
  { code: 'R09', item: '国士无双抢暗杠', value: '有', note: '属对局流程，计算器不涉及' },
  { code: 'R10', item: '途中流局', value: '九种九牌 / 四风连打 / 四杠散了 / 四家立直', note: '属牌局流程，计算器不涉及' },
  { code: 'R13', item: '古役（燕返、杠振等）', value: 'v1 不启用', note: '友人战 / 比赛战可选，段位战不启用；数据里留了 legacy 标记' },
  { code: 'R14', item: '青天井（番数无上限）', value: '来源冲突，不启用', note: '第三方站点有夸大宣传；v1 未实现该计分分支' },
  { code: 'R15', item: '食替', value: '禁止', note: '属对局流程，计算器不涉及' },
];

export function Settings() {
  const rules = useRules();
  const custom = isCustomRules(rules);

  const toggleDouble = (id: string, checked: boolean) => {
    const next = checked
      ? [...new Set([...rules.doubleYakuman, id])]
      : rules.doubleYakuman.filter((x) => x !== id);
    applyRules({ doubleYakuman: next });
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">规则设置</h1>
          <p className="mt-2 max-w-3xl text-[15px] leading-7 text-stone-500">
            默认值取自计划文档 §3 的雀魂口径。下面的开关会立刻作用于「点数计算」和「练习」，并保存在本机浏览器里。
            把口径改成非雀魂时，结果会与游戏内不一致，只建议用来对照研究。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {custom ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-[13px] text-amber-800">当前：自定义</span>
          ) : (
            <span className="rounded-full bg-jade/10 px-3 py-1 text-[13px] text-jade">当前：雀魂默认</span>
          )}
          <button
            type="button"
            onClick={() => restoreDefaultRules()}
            disabled={!custom}
            className="rounded-lg border border-stone-200 px-4 py-2 text-[15px] text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            恢复雀魂默认
          </button>
        </div>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        <RuleCard code="R01" title="赤宝牌" desc="雀魂：5 万 / 5 筒 / 5 索 各 1 枚赤宝牌（共 3 枚），每枚 +1 番。关掉后输入面板会隐藏「赤」按钮，赤 5 也不计番。">
          <Seg<boolean>
            value={rules.akaDora}
            onChange={(v) => applyRules({ akaDora: v })}
            options={[
              { value: true, label: '3 枚（雀魂）' },
              { value: false, label: '无赤（0 枚）' },
            ]}
          />
        </RuleCard>

        <RuleCard code="R02" title="食断" desc="副露后的断幺九是否仍成立。雀魂有食断：吃碰之后断幺九照算 1 番；关掉后副露的断幺九形无役（只能靠别的役）。">
          <Seg<boolean>
            value={rules.kuitan}
            onChange={(v) => applyRules({ kuitan: v })}
            options={[
              { value: true, label: '有食断（雀魂）' },
              { value: false, label: '无食断' },
            ]}
          />
        </RuleCard>

        <RuleCard code="R03" title="连风牌雀头符数" desc="雀头同时是自风与场风时加几符。雀魂取 4 符；部分规则取 2 符。">
          <Seg<2 | 4>
            value={rules.doubleWindPairFu}
            onChange={(v) => applyRules({ doubleWindPairFu: v })}
            options={[
              { value: 4, label: '4 符（雀魂）' },
              { value: 2, label: '2 符' },
            ]}
          />
        </RuleCard>

        <RuleCard code="R04" title="切上满贯" desc="4 番 30 符、3 番 60 符是否直接记满贯。雀魂没有切上满贯：仍按 7700 / 11600 之类计算。">
          <Seg<boolean>
            value={rules.kiriageMangan}
            onChange={(v) => applyRules({ kiriageMangan: v })}
            options={[
              { value: false, label: '无（雀魂）' },
              { value: true, label: '有' },
            ]}
          />
        </RuleCard>

        <RuleCard code="R05" title="累计役满" desc="13 番以上（非役满牌型）怎么算。雀魂记累计役满、封顶单倍役满（闲家 32000 / 庄家 48000）；关掉则按三倍满。">
          <Seg<boolean>
            value={rules.kazoeYakuman}
            onChange={(v) => applyRules({ kazoeYakuman: v })}
            options={[
              { value: true, label: '记役满（雀魂）' },
              { value: false, label: '按三倍满' },
            ]}
          />
        </RuleCard>

        <RuleCard code="R06" title="双倍役满范围" desc="勾选的役满按双倍计算；多个役满同时成立时按成立个数累乘。雀魂默认四个双倍役满，四杠子只算单倍。">
          <ul className="space-y-2">
            {DOUBLE_YAKUMAN_CANDIDATES.map((c) => {
              const checked = rules.doubleYakuman.includes(c.id);
              return (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-0.5 hover:bg-stone-50">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleDouble(c.id, e.target.checked)}
                      className="h-4 w-4 accent-stone-800"
                    />
                    <span className="text-[15px] text-stone-800">{c.label}</span>
                    <span className="text-xs text-stone-400">{c.note}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </RuleCard>
      </div>

      <div className="mt-8">
        <h2 className="text-base font-medium text-stone-800">固定口径（不提供开关）</h2>
        <p className="mt-1 text-[13px] text-stone-500">
          这些项要么属于对局流程（计算器用不到），要么 v1 没有实现对应功能，仅在此登记，方便对照计划 §3 表。
        </p>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-[13px] text-stone-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">编号</th>
                <th className="px-4 py-2.5 font-medium">项</th>
                <th className="px-4 py-2.5 font-medium">雀魂口径</th>
                <th className="px-4 py-2.5 font-medium">说明</th>
              </tr>
            </thead>
            <tbody>
              {FIXED_RULES.map((r) => (
                <tr key={r.code} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-2.5 font-mono text-[12px] text-stone-400">{r.code}</td>
                  <td className="px-4 py-2.5 text-stone-800">{r.item}</td>
                  <td className="px-4 py-2.5 text-stone-600">{r.value}</td>
                  <td className="px-4 py-2.5 text-stone-500">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-7 rounded-2xl border border-dashed border-stone-300 bg-white/60 p-5 text-[13px] leading-7 text-stone-600">
        <p>
          设置保存在本机浏览器（localStorage，键名 <code className="font-mono text-[12px]">majsoul-rules-v1</code>），
          不会上传；换浏览器或清缓存会回到雀魂默认。完整口径与来源见{' '}
          <Link to="/yaku" className="text-jade hover:underline">
            番种图鉴
          </Link>{' '}
          与计划文档 §3。
        </p>
        <p className="mt-1 text-stone-400">
          默认口径：赤宝牌 {DEFAULT_RULES.akaDora ? '3 枚' : '无'} · 食断 {DEFAULT_RULES.kuitan ? '有' : '无'} ·
          连风 {DEFAULT_RULES.doubleWindPairFu} 符 · 切上满贯 {DEFAULT_RULES.kiriageMangan ? '有' : '无'} · 累计役满{' '}
          {DEFAULT_RULES.kazoeYakuman ? '记役满' : '按三倍满'} · 双倍役满 {DEFAULT_RULES.doubleYakuman.length} 项
        </p>
      </div>
    </div>
  );
}
