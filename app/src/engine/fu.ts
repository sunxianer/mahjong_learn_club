import type { FuItem } from './types';
import { getRules } from './rules';

export type WaitType = 'tanki' | 'kanchan' | 'penchan' | 'ryanmen' | 'shanpon';

export interface FuSetInfo {
  kind: 'shuntsu' | 'koutsu';
  kan: boolean;
  /** 暗刻 / 暗杠（已按荣和调整） */
  concealed: boolean;
  terminalOrHonor: boolean;
}

export interface FuInput {
  chiitoi: boolean;
  pinfu: boolean;
  tsumo: boolean;
  menzen: boolean;
  wait: WaitType;
  pair: number;
  seatWind: number;
  roundWind: number;
  sets: FuSetInfo[];
}

export function pairFuValue(
  pair: number,
  seatWind: number,
  roundWind: number,
): { label: string; value: number } | null {
  if (pair >= 31 && pair <= 33) return { label: '雀头·三元牌', value: 2 };
  if (pair >= 27 && pair <= 30) {
    const w = pair - 27;
    const seat = w === seatWind;
    const round = w === roundWind;
    if (seat && round) return { label: '雀头·连风牌', value: getRules().doubleWindPairFu };
    if (seat) return { label: '雀头·自风', value: 2 };
    if (round) return { label: '雀头·场风', value: 2 };
  }
  return null;
}

/** 按参考图与雀魂口径计算符数（进位到十位；20 符形按 30 符） */
export function computeFu(input: FuInput): { items: FuItem[]; total: number } {
  if (input.chiitoi) return { items: [{ label: '七对子固定', value: 25 }], total: 25 };
  if (input.pinfu && input.tsumo) return { items: [{ label: '平和自摸固定', value: 20 }], total: 20 };

  const items: FuItem[] = [{ label: '符底', value: 20 }];
  if (input.menzen && !input.tsumo) items.push({ label: '门前清荣和', value: 10 });
  if (input.tsumo) items.push({ label: '自摸', value: 2 });

  if (input.wait === 'tanki') items.push({ label: '单骑', value: 2 });
  else if (input.wait === 'kanchan') items.push({ label: '嵌张', value: 2 });
  else if (input.wait === 'penchan') items.push({ label: '边张', value: 2 });

  const pf = pairFuValue(input.pair, input.seatWind, input.roundWind);
  if (pf) items.push(pf);

  for (const s of input.sets) {
    if (s.kind !== 'koutsu') continue;
    const base = s.terminalOrHonor ? 2 : 1;
    const mult = s.kan ? (s.concealed ? 16 : 8) : s.concealed ? 4 : 2;
    items.push({
      label: `${s.concealed ? '暗' : '明'}${s.kan ? '杠' : '刻'}·${s.terminalOrHonor ? '幺九' : '中张'}`,
      value: base * mult,
    });
  }

  const sum = items.reduce((n, it) => n + it.value, 0);
  const rounded = Math.ceil(sum / 10) * 10;
  return { items, total: Math.max(30, rounded) };
}
