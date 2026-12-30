# mahjong_learn_club · 日麻学习社

日麻工具站，只做算分这一件事：手牌分解 → 役种判定 → 符数计算 → 点数换算，一条引擎供图鉴、计算器、练习三处复用，结果页会把每一步展开给你看。规则口径以**雀魂**为准。

在线地址：<https://sunxianer.github.io/mahjong_learn_club/>

## 功能模块

| 页面 | 路径 | 说明 |
|---|---|---|
| 首页 | `/` | 站内入口与牌面一览 |
| 番种图鉴 | `/yaku` | 44 条番种：描述、番数、示例牌型、易错点；可按档位与门清 / 食下筛选 |
| 符点速查 | `/tables` | 符数计算规则 + 亲家 / 子家点数速查表 + 满贯以上档位表 |
| 点数计算 | `/calculator` | 牌盘 + 副露 + 和牌张 + 场况（含表 / 里宝牌、本场、供托）→ 实时分解、役、符、点数与完整算式 |
| 练习 | `/practice` | 引擎自动出题：判番 / 算符 / 算点，基础 / 进阶两档，可选宝牌；即时判分、解析、错题重练、历史记录 |
| 规则设置 | `/settings` | 差异项开关（赤宝牌、食断、连风符、切上满贯、累计役满、双倍役满范围），默认雀魂口径 |

所有计算与出题都在浏览器本地完成，无后端、无数据库；设置与练习历史存在访客自己的 `localStorage`。

## 技术栈

Vite 7 · React 19 · TypeScript 5 · React Router 7 · Tailwind CSS 4 · Vitest 3

```
app/
├─ src/engine/        纯函数算点引擎（tiles / decompose / yaku / fu / score / rules）
├─ src/data/          番种数据、速查表数据
├─ src/components/    牌面 SVG、牌盘、副露录入、分解视图等
├─ src/pages/         首页 / 图鉴 / 符点速查 / 计算器 / 练习 / 设置
├─ src/practice/      练习出题与历史记录
├─ src/seo/           每路由 title / description
├─ src/entry-server.tsx + scripts/prerender.mjs   预渲染 50 个静态页面
└─ src/tests/         Vitest 用例
```

完整的规划、规则口径与决策记录见 [riichi-mahjong-plan.md](./riichi-mahjong-plan.md)。

## 本地开发

```bash
cd app
npm install
npm run dev        # 开发服务器 http://localhost:5173
npm test           # 单元测试
npm run build      # 类型检查 → 客户端包 → SSR 入口 → 预渲染静态页面
npm run preview    # 本地预览构建产物 http://localhost:4173
```

Windows 下根目录另有 `start-dev.bat` / `stop-dev.bat` 可双击启停开发服务器。

## 部署

推送到 `main` 分支后，`.github/workflows/deploy.yml` 会自动构建并发布到 GitHub Pages（普通项目仓库子路径 `/<仓库名>/`，由 `BASE_PATH` 环境变量控制）。
