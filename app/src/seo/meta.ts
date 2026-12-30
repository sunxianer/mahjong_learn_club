import { YAKU, findYaku, hanLabel } from '../data/yaku';

export const SITE_NAME = '日麻学习社';
export const SITE_DESC = '日麻番种图鉴、点数计算器与算点练习。规则以雀魂为准，本地运行。';

export interface PageMeta {
  title: string;
  description: string;
}

/** 给某个路径生成 title / description：预渲染脚本与客户端路由切换共用同一份 */
export function metaForPath(pathname: string): PageMeta {
  const p = pathname.replace(/\/+$/, '') || '/';

  if (p === '/') {
    return {
      title: `${SITE_NAME} · 日麻番种图鉴与点数计算（雀魂口径）`,
      description: `日麻（立直麻将）番种图鉴、点数计算器与判番 / 算符 / 算点练习。${YAKU.length} 条役带示例牌型与易错点，算点结果展开手牌分解、符算式与逐条番数。`,
    };
  }
  if (p === '/yaku') {
    return {
      title: `番种图鉴 · ${YAKU.length} 条日麻役种（含役满与双倍役满）· ${SITE_NAME}`,
      description: `雀魂口径的 ${YAKU.length} 条日麻番种：番数、门清 / 食下、示例牌型与易错点，支持中文名、日文名、英文名与别称检索。`,
    };
  }
  if (p.startsWith('/yaku/')) {
    let id = p.slice('/yaku/'.length);
    try {
      id = decodeURIComponent(id);
    } catch {
      /* 保留原样，交给 findYaku 找不到 */
    }
    const y = findYaku(id);
    if (y) {
      const ex = y.example ? ` 示例：${y.example.hand}` : '';
      return {
        title: `${y.nameZh}（${y.nameJa}）· ${hanLabel(y)} · 日麻番种图鉴 · ${SITE_NAME}`,
        description: `${y.desc}${ex}`,
      };
    }
    return { title: `没有这条番种 · ${SITE_NAME}`, description: SITE_DESC };
  }
  if (p === '/tables') {
    return {
      title: `符点速查 · 符数计算规则与点数速查表 · ${SITE_NAME}`,
      description: '日麻符数计算规则（符底、门前清荣和、听牌形、雀头、刻子与杠、七对子与平和自摸、进位）与亲家 / 子家点数速查表（1–4 番 × 20–110 符）及满贯以上档位表，按当前规则实时生成。',
    };
  }
  if (p === '/calculator') {
    return {
      title: `点数计算器 · 日麻算点（雀魂口径）· ${SITE_NAME}`,
      description: '输入手牌、副露与场况（和牌张、自风场风、本场、宝牌），即时算出番数、符数与点数，并逐项展开手牌分解、符算式和完整算式。',
    };
  }
  if (p === '/practice') {
    return {
      title: `练习判卷 · 判番 / 算符 / 算点 · ${SITE_NAME}`,
      description: '题目由算点引擎实时生成：判番、算符、算点三档，基础与进阶两种难度，作答即判并展开解析，错题可重练，历史存在本机。',
    };
  }
  if (p === '/settings') {
    return {
      title: `规则设置 · 日麻差异项开关 · ${SITE_NAME}`,
      description: '赤宝牌、食断、连风雀头符数、切上满贯、累计役满、双倍役满范围的开关，默认雀魂口径，改完即时生效。',
    };
  }
  return { title: `没有这个页面 · ${SITE_NAME}`, description: SITE_DESC };
}

/** 需要预渲染的全部路径（首页 / 图鉴 / 每条番种详情 / 计算器 / 练习 / 设置） */
export function routePaths(): string[] {
  return [
    '/',
    '/yaku',
    ...YAKU.map((y) => `/yaku/${y.id}`),
    '/tables',
    '/calculator',
    '/practice',
    '/settings',
  ];
}
