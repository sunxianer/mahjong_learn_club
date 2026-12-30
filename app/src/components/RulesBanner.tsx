import { Link } from 'react-router-dom';
import { isCustomRules } from '../engine/rules';
import { useRules } from '../state/rulePrefs';

/** 规则被改成非雀魂口径时的提示条（默认口径不渲染） */
export function RulesBanner() {
  const rules = useRules();
  if (!isCustomRules(rules)) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-[13px] leading-6 text-amber-900">
      <span className="font-medium">当前为自定义规则（与雀魂默认不同）</span>
      <Link to="/settings" className="underline underline-offset-2 hover:text-amber-700">
        去设置里核对
      </Link>
    </div>
  );
}
