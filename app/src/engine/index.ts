/**
 * 算点引擎对外出口（计划 §5.2 第 3 条：页面只能从这里调 calculate）。
 */
export type {
  Tile,
  Wind,
  MeldType,
  Meld,
  Situation,
  HandInput,
  YakuHit,
  FuItem,
  LimitTier,
  ScoreResult,
  YakuDef,
} from './types';

export { calculate, calcPoints, limitOf, payFromBasic } from './score';
export {
  SITUATION_LABEL,
  situationBlockReason,
  validateSituation,
} from './yaku';
export type { SituationContext } from './yaku';
export { parse, parseGroups, format, tileName, tileLabel, sortTiles, countById } from './tiles';
export {
  DEFAULT_RULES,
  DOUBLE_YAKUMAN_CANDIDATES,
  getRules,
  setRules,
  resetRules,
  subscribeRules,
  isCustomRules,
} from './rules';
export type { RuleSettings } from './rules';
