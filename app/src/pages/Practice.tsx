import { useEffect, useRef, useState } from 'react';
import { DecompView } from '../components/DecompView';
import { MELD_LABEL } from '../components/MeldPad';
import { RulesBanner } from '../components/RulesBanner';
import { Tile } from '../components/Tile';
import { format, sameTile, sortTiles } from '../engine/tiles';
import { doraTileId } from '../engine/yaku';
import type { HandInput, LimitTier, Situation } from '../engine/types';
import {
  generateQuestion,
  makeRng,
  questionHasDora,
  type Difficulty,
  type HandQuestion,
  type PointsQuestion,
  type PracticeMode,
  type Question,
  type Rng,
} from '../practice/generate';
import {
  appendRecord,
  clearStoredHistory,
  formatRecordTime,
  loadHistory,
  saveHistory,
  summarizeHistory,
  type PracticeRecord,
} from '../practice/history';

const MODES: PracticeMode[] = ['han', 'fu', 'points'];
const MODE_LABEL: Record<PracticeMode, string> = { han: '判番', fu: '算符', points: '算点' };
const MODE_DESC: Record<PracticeMode, string> = {
  han: '给一副和牌，问合计几番（只算役，不计宝牌 / 赤宝牌）。',
  fu: '给一副 1–4 番的和牌，问这一手多少符（含进位）。',
  points: '给番数、符数和庄闲，问和牌者总共能得多少点（不含本场 / 供托）。',
};
const LEVELS: Difficulty[] = ['easy', 'hard'];
const LEVEL_LABEL: Record<Difficulty, string> = { easy: '基础', hard: '进阶' };
const LEVEL_DESC: Record<Difficulty, string> = {
  easy: '常见小牌：判番 1–2 番、算符门清 1–2 番、算点 1–3 番常见符。',
  hard: '进阶：3 番以上、副露 / 立直 / 暗杠、20 / 25 符与 60 符以上、满贯以上。',
};
const UNIT: Record<PracticeMode, string> = { han: '番', fu: '符', points: '点' };
const WIND_CHAR = ['东', '南', '西', '北'] as const;
const LIMIT_TEXT: Record<LimitTier, string> = {
  mangan: '满贯',
  haneman: '跳满',
  baiman: '倍满',
  sanbaiman: '三倍满',
  yakuman: '役满',
};

interface WrongEntry {
  question: Question;
  user: number;
}

function inputHasDora(input: HandInput): boolean {
  return Boolean(
    input.doraIndicators?.length ||
      input.concealed.some((t) => t.red) ||
      input.melds.some((m) => m.tiles.some((t) => t.red)),
  );
}

function SituationChips({ input }: { input: HandInput }) {
  const items: string[] = [
    input.winType === 'tsumo' ? '自摸' : '荣和',
    `自风 ${WIND_CHAR[input.seatWind]}`,
    `场风 ${WIND_CHAR[input.roundWind]}`,
  ];
  const sit = input.situation ?? {};
  const flags: [keyof Situation, string][] = [
    ['riichi', '立直'],
    ['doubleRiichi', '两立直'],
    ['ippatsu', '一发'],
    ['rinshan', '岭上开花'],
    ['chankan', '抢杠'],
    ['haitei', '海底摸月'],
    ['houtei', '河底捞鱼'],
    ['tenhou', '天和'],
    ['chiihou', '地和'],
  ];
  for (const [k, label] of flags) if (sit[k]) items.push(label);
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-full bg-stone-100 px-2.5 py-1 text-[13px] text-stone-600">
          {t}
        </span>
      ))}
    </div>
  );
}

function HandQuestionView({ q }: { q: HandQuestion }) {
  const hand = sortTiles(q.input.concealed);
  const winIdx = hand.findIndex((t) => sameTile(t, q.input.winTile));
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-medium text-stone-800">
          {q.mode === 'han' ? '这手牌合计几番？' : '这手牌多少符？'}
        </h2>
        <span className="text-xs text-stone-400">
          {inputHasDora(q.input) ? '含宝牌 / 赤宝牌，计入番数' : '不计宝牌 / 赤宝牌'}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-5">
        <div>
          <div className="mb-1.5 text-[13px] text-stone-500">手牌（含和牌张，红框标出）</div>
          <div className="flex flex-wrap gap-1">
            {hand.map((t, i) => (
              <div key={i} className="relative">
                <Tile tile={t} size="md" />
                {i === winIdx && (
                  <>
                    <span className="pointer-events-none absolute inset-0 rounded-[5px] ring-2 ring-crimson" />
                    <span className="pointer-events-none absolute -right-1.5 -top-1.5 rounded-full bg-crimson px-1 text-[10px] leading-4 text-white">
                      和
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {q.input.melds.length > 0 && (
          <div>
            <div className="mb-1.5 text-[13px] text-stone-500">副露</div>
            <div className="flex flex-wrap items-end gap-3">
              {q.input.melds.map((m, i) => (
                <div key={i} className="flex items-end gap-1">
                  <span className="mb-2 rounded bg-stone-800 px-1.5 py-0.5 text-[11px] text-white">
                    {MELD_LABEL[m.kind]}
                  </span>
                  <div className="flex gap-0.5">
                    {m.tiles.map((t, j) => (
                      <Tile key={j} tile={t} size="md" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-1.5 text-[13px] text-stone-500">场况</div>
        <SituationChips input={q.input} />
      </div>

      {q.input.doraIndicators && q.input.doraIndicators.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[13px] text-stone-500">宝牌指示牌（宝牌 = 下一张）</div>
          <div className="flex flex-wrap gap-1">
            {q.input.doraIndicators.map((t, i) => (
              <Tile key={i} tile={t} size="md" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HandExplanation({ q }: { q: HandQuestion }) {
  const r = q.result;
  const fuSum = r.fuItems.reduce((n, f) => n + f.value, 0);
  return (
    <div className="space-y-4 rounded-xl bg-stone-50 p-4">
      <section>
        <h4 className="text-[13px] font-medium text-stone-500">手牌分解</h4>
        <div className="mt-2">
          <DecompView text={r.decomposition} />
        </div>
      </section>
      <section>
        <h4 className="text-[13px] font-medium text-stone-500">役 · 合计 {r.hanTotal} 番</h4>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-700">
          {r.yaku.map((y, i) => (
            <li key={i}>
              {y.nameZh}
              <span className="ml-1 text-stone-400">{y.note ?? `${y.han} 番`}</span>
            </li>
          ))}
        </ul>
      </section>
      {(q.input.doraIndicators?.length ||
        r.yaku.some((y) => y.id === 'dora' || y.id === 'ura-dora' || y.id === 'aka-dora')) && (
        <section>
          <h4 className="text-[13px] font-medium text-stone-500">宝牌</h4>
          <ul className="mt-2 space-y-1 text-[13px] leading-6 text-stone-700">
            {(q.input.doraIndicators ?? []).map((t, i) => (
              <li key={i}>
                指示牌 {format([t])} → 宝牌 {format([{ id: doraTileId(t.id) }])}
              </li>
            ))}
            {r.yaku
              .filter((y) => y.id === 'dora' || y.id === 'ura-dora' || y.id === 'aka-dora')
              .map((y) => (
                <li key={y.id}>
                  {y.nameZh} {y.han} 张（+{y.han} 番）
                </li>
              ))}
          </ul>
        </section>
      )}
      {q.mode === 'fu' && (
        <section>
          <h4 className="text-[13px] font-medium text-stone-500">符</h4>
          <p className="mt-2 text-[13px] leading-6 text-stone-700">
            {r.fuItems.map((f) => `${f.label} ${f.value}`).join(' + ')}
            <span className="text-stone-500"> ＝ {fuSum} → </span>
            <span className="font-medium text-stone-900">{r.fuTotal} 符</span>
          </p>
        </section>
      )}
    </div>
  );
}

function PointsQuestionView({ q }: { q: PointsQuestion }) {
  return (
    <div>
      <h2 className="text-base font-medium text-stone-800">和牌者总共能得多少点？（不含本场 / 供托）</h2>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-[15px] text-stone-700">
        <span className="rounded-lg bg-stone-100 px-3 py-1.5">{q.dealer ? '庄家' : '闲家'}</span>
        <span className="rounded-lg bg-stone-100 px-3 py-1.5">{q.tsumo ? '自摸' : '荣和'}</span>
        <span className="rounded-lg bg-stone-100 px-3 py-1.5">
          {q.dora > 0 ? `役 ${q.han - q.dora} 番` : `${q.han} 番`}
        </span>
        {q.dora > 0 && (
          <span className="rounded-lg bg-amber-100 px-3 py-1.5 text-amber-800">宝牌 +{q.dora} 番</span>
        )}
        <span className="rounded-lg bg-stone-100 px-3 py-1.5">{q.fu} 符</span>
      </div>
    </div>
  );
}

function PointsExplanation({ q }: { q: PointsQuestion }) {
  const d = q.detail;
  const lines: string[] = [];
  if (q.dora > 0) {
    lines.push(`番数：役 ${q.han - q.dora} 番 + 宝牌 ${q.dora} 番 = ${q.han} 番`);
  }
  if (d.limit) {
    lines.push(`基本点封顶：${d.basic}（${LIMIT_TEXT[d.limit]}）`);
  } else {
    lines.push(`基本点 a = ${q.fu} × 2^(${q.han}+2) = ${d.basic}`);
  }
  if (!q.tsumo) {
    const mult = q.dealer ? 6 : 4;
    lines.push(`${q.dealer ? '庄家' : '闲家'}荣和：${mult}a = ${d.basic * mult} → 进位到百位 = ${d.ron ?? 0}`);
  } else if (q.dealer) {
    lines.push(`庄家自摸：每家付 2a → ${d.dealerShare}，三家共 ${d.total}`);
  } else {
    lines.push(`闲家自摸：庄家付 2a → ${d.dealerShare}，闲家各付 a → ${d.otherShare}，合计 ${d.total}`);
  }
  return (
    <div className="space-y-2 rounded-xl bg-stone-50 p-4 text-[13px] leading-6 text-stone-700">
      {lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </div>
  );
}

function questionSummary(q: Question): string {
  if (q.kind === 'points') {
    const hanText = q.dora > 0 ? `役 ${q.han - q.dora} 番 + 宝牌 ${q.dora} 番` : `${q.han} 番`;
    return `${q.dealer ? '庄家' : '闲家'}${q.tsumo ? '自摸' : '荣和'} · ${hanText} ${q.fu} 符`;
  }
  const melds = q.input.melds.map((m) => `${MELD_LABEL[m.kind]}${format(m.tiles)}`).join(' ');
  return `${format(q.input.concealed)}${melds ? ` · ${melds}` : ''} · ${q.input.winType === 'tsumo' ? '自摸' : '荣和'}`;
}

export function Practice() {
  const rngRef = useRef<Rng | null>(null);
  if (rngRef.current === null) rngRef.current = makeRng(Date.now() ^ 0x9e3779b9);

  const [mode, setMode] = useState<PracticeMode>('han');
  const [level, setLevel] = useState<Difficulty>('easy');
  const [withDora, setWithDora] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [judgement, setJudgement] = useState<{ user: number; correct: boolean } | null>(null);
  const [fromWrong, setFromWrong] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<PracticeMode, Set<string>>>(() => ({
    han: new Set<string>(),
    fu: new Set<string>(),
    points: new Set<string>(),
  }));
  const [wrongs, setWrongs] = useState<WrongEntry[]>([]);
  const [history, setHistory] = useState<PracticeRecord[]>([]);

  // 当前模式 + 难度下的累计统计；以及全部累计
  const cur = summarizeHistory(history, { mode, level });
  const all = summarizeHistory(history);

  const resetTransient = () => {
    setAnswerText('');
    setJudgement(null);
    setMsg(null);
    setFromWrong(false);
  };

  const next = (m: PracticeMode = mode, l: Difficulty = level, d: boolean = withDora) => {
    const rng = rngRef.current;
    if (!rng) return;
    const s = new Set(seen[m]);
    const q = generateQuestion(m, rng, s, l, d);
    setSeen((prev) => ({ ...prev, [m]: s }));
    if (!q) {
      setMsg('这档暂时没生出新题，再点一次试试。');
      return;
    }
    setMsg(null);
    setQuestion(q);
    setAnswerText('');
    setJudgement(null);
    setFromWrong(false);
  };

  // 进页面：读本机历史 + 自动出第一题（只在浏览器端跑，SSR 首屏是提示态）
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    setHistory(loadHistory());
    next('han', 'easy', false);
    // 只在挂载时跑一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () => {
    if (!question || judgement) return;
    const raw = answerText.trim();
    const user = Number(raw);
    if (raw === '' || !Number.isInteger(user) || user < 0) {
      setMsg('请填一个非负整数（只填数字）。');
      return;
    }
    const correct = user === question.answer;
    setMsg(null);
    setJudgement({ user, correct });

    const record: PracticeRecord = {
      at: Date.now(),
      mode: question.mode,
      level: question.level,
      summary: questionSummary(question),
      answer: question.answer,
      user,
      correct,
    };
    setHistory((prev) => {
      const nextHistory = appendRecord(prev, record);
      saveHistory(nextHistory);
      return nextHistory;
    });

    if (!correct) {
      setWrongs((prev) => [{ question, user }, ...prev.filter((w) => w.question.id !== question.id)]);
    } else if (fromWrong) {
      setWrongs((prev) => prev.filter((w) => w.question.id !== question.id));
    }
  };

  const replay = (q: Question) => {
    setMode(q.mode);
    setLevel(q.level);
    setWithDora(questionHasDora(q));
    setQuestion(q);
    setAnswerText('');
    setJudgement(null);
    setMsg(null);
    setFromWrong(true);
  };

  const replayRandomWrong = () => {
    const rng = rngRef.current;
    if (!rng || wrongs.length === 0) return;
    const w = wrongs[Math.floor(rng() * wrongs.length)];
    if (w) replay(w.question);
  };

  const switchMode = (m: PracticeMode) => {
    if (m === mode) return;
    setMode(m);
    resetTransient();
    next(m, level, withDora);
  };

  const switchLevel = (l: Difficulty) => {
    if (l === level) return;
    setLevel(l);
    resetTransient();
    next(mode, l, withDora);
  };

  const switchDora = (d: boolean) => {
    if (d === withDora) return;
    setWithDora(d);
    resetTransient();
    next(mode, level, d);
  };

  const clearHistory = () => {
    if (typeof window !== 'undefined' && !window.confirm('清空本机保存的答题历史？')) return;
    setHistory([]);
    clearStoredHistory();
  };

  const recent = history.slice(0, 20);

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900">练习</h1>
      <p className="mt-2 max-w-3xl text-[15px] leading-7 text-stone-500">
        题目由算点引擎实时生成：答完立刻给解析，做错的题会留在列表里，可以重练。答题历史会保存在本机。
      </p>
      <RulesBanner />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchMode(m)}
            className={[
              'rounded-lg px-4 py-2 text-[15px] transition-colors',
              mode === m
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50',
            ].join(' ')}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-stone-200" />
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => switchLevel(l)}
            className={[
              'rounded-lg px-3.5 py-1.5 text-[14px] transition-colors',
              level === l
                ? 'bg-jade text-white'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50',
            ].join(' ')}
          >
            {LEVEL_LABEL[l]}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-stone-200" />
        <button
          type="button"
          onClick={() => switchDora(false)}
          className={[
            'rounded-lg px-3.5 py-1.5 text-[14px] transition-colors',
            !withDora
              ? 'bg-amber-600 text-white'
              : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50',
          ].join(' ')}
        >
          不计宝牌
        </button>
        <button
          type="button"
          onClick={() => switchDora(true)}
          className={[
            'rounded-lg px-3.5 py-1.5 text-[14px] transition-colors',
            withDora
              ? 'bg-amber-600 text-white'
              : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50',
          ].join(' ')}
        >
          含宝牌
        </button>
        <span className="ml-1 text-[13px] text-stone-500">{MODE_DESC[mode]}</span>
      </div>
      <p className="mt-2 text-[13px] text-stone-500">{LEVEL_DESC[level]}</p>
      <p className="mt-1 text-[13px] text-stone-500">
        {mode === 'fu'
          ? '算符只问符数，宝牌不影响答案（「含宝牌」只作用于判番与算点）。'
          : withDora
            ? '宝牌计入番数：题面会出现宝牌指示牌或赤 5，记得把宝牌番数加到役番数上。'
            : '当前不计宝牌；切到「含宝牌」后题面会带宝牌指示牌或赤 5，番数里要加上宝牌。'}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-[13px] text-stone-600">
        <span>
          {LEVEL_LABEL[level]}·{MODE_LABEL[mode]} 已答 <b className="text-stone-900">{cur.total}</b>
        </span>
        <span>
          答对 <b className="text-stone-900">{cur.correct}</b>
        </span>
        <span>
          正确率 <b className="text-stone-900">{cur.rate === null ? '—' : `${cur.rate}%`}</b>
        </span>
        <span className="text-stone-300">|</span>
        <span>
          累计 <b className="text-stone-900">{all.total}</b> 题 · 正确率{' '}
          <b className="text-stone-900">{all.rate === null ? '—' : `${all.rate}%`}</b>
        </span>
        <span>
          错题 <b className="text-stone-900">{wrongs.length}</b> 道
        </span>
        <button
          type="button"
          onClick={replayRandomWrong}
          disabled={wrongs.length === 0}
          className="rounded-md border border-stone-200 px-3 py-1.5 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          重练错题
        </button>
      </div>

      {!question ? (
        <div className="mt-5 rounded-2xl border border-dashed border-stone-300 bg-white/70 p-8 text-center">
          <p className="text-[15px] text-stone-600">点下面按钮出第一题；同一档不会连续出重复的牌。</p>
          <button
            type="button"
            onClick={() => next()}
            className="mt-4 rounded-lg bg-stone-900 px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-stone-700"
          >
            开始出题
          </button>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-stone-900 px-2 py-0.5 text-xs text-white">
              {MODE_LABEL[question.mode]}
            </span>
            <span className="rounded-md bg-jade/10 px-2 py-0.5 text-xs text-jade">
              {LEVEL_LABEL[question.level]}
            </span>
            {fromWrong && (
              <span className="rounded-md bg-crimson/10 px-2 py-0.5 text-xs text-crimson">错题重练</span>
            )}
          </div>

          <div className="mt-4">
            {question.kind === 'hand' ? <HandQuestionView q={question} /> : <PointsQuestionView q={question} />}
          </div>

          {!judgement ? (
            <form
              className="mt-5 flex flex-wrap items-center gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <input
                autoFocus
                inputMode="numeric"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={`答案（${UNIT[question.mode]}）`}
                className="w-44 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-[15px] text-stone-800 outline-none placeholder:text-stone-400 focus:border-stone-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-stone-900 px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-stone-700"
              >
                提交
              </button>
              <button
                type="button"
                onClick={() => next()}
                className="rounded-lg border border-stone-200 px-4 py-2.5 text-[15px] text-stone-700 hover:bg-stone-50"
              >
                换一题
              </button>
            </form>
          ) : (
            <div className="mt-5">
              <div
                className={[
                  'flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-[15px]',
                  judgement.correct ? 'bg-jade/10 text-jade' : 'bg-crimson/10 text-crimson',
                ].join(' ')}
              >
                <span className="font-medium">{judgement.correct ? '答对了' : '答错了'}</span>
                <span>
                  你的答案 {judgement.user} {UNIT[question.mode]}
                  {judgement.correct ? '' : `，正确答案 ${question.answer} ${UNIT[question.mode]}`}
                </span>
              </div>

              <div className="mt-4">
                {question.kind === 'hand' ? (
                  <HandExplanation q={question} />
                ) : (
                  <PointsExplanation q={question} />
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => next()}
                  className="rounded-lg bg-stone-900 px-5 py-2.5 text-[15px] text-white transition-colors hover:bg-stone-700"
                >
                  下一题
                </button>
                {fromWrong && <span className="text-[13px] text-stone-400">答对就把它从错题里移除</span>}
              </div>
            </div>
          )}

          {msg && <p className="mt-3 rounded-lg bg-crimson/5 px-3 py-2 text-[13px] text-crimson">{msg}</p>}
        </div>
      )}

      {wrongs.length > 0 && (
        <div className="mt-8">
          <h2 className="text-base font-medium text-stone-800">错题（{wrongs.length}）</h2>
          <ul className="mt-3 space-y-2">
            {wrongs.map((w) => (
              <li
                key={w.question.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-stone-200 bg-white px-4 py-3"
              >
                <span className="rounded bg-stone-800 px-2 py-0.5 text-xs text-white">
                  {MODE_LABEL[w.question.mode]}
                </span>
                <span className="rounded bg-jade/10 px-2 py-0.5 text-xs text-jade">
                  {LEVEL_LABEL[w.question.level]}
                </span>
                <span className="font-mono text-[13px] text-stone-700">{questionSummary(w.question)}</span>
                <span className="text-xs text-stone-400">
                  你答 {w.user} {UNIT[w.question.mode]} · 正确 {w.question.answer} {UNIT[w.question.mode]}
                </span>
                <button
                  type="button"
                  onClick={() => replay(w.question)}
                  className="ml-auto rounded-md border border-stone-200 px-3 py-1.5 text-[13px] text-stone-700 hover:bg-stone-50"
                >
                  重练
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium text-stone-800">历史记录（累计 {all.total} 题）</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="rounded-md border border-stone-200 px-3 py-1.5 text-[13px] text-stone-600 hover:bg-stone-50"
            >
              清空历史
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="mt-2 text-[13px] leading-6 text-stone-400">
            还没有记录。答过的题会按时间倒序存在本机浏览器里（最多保留 300 条），刷新后还在。
          </p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {recent.map((r, i) => (
              <li
                key={`${r.at}-${i}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-[13px]"
              >
                <span className="font-mono text-xs text-stone-400">{formatRecordTime(r.at)}</span>
                <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                  {MODE_LABEL[r.mode]}·{LEVEL_LABEL[r.level]}
                </span>
                <span className="font-mono text-[13px] text-stone-700">{r.summary}</span>
                <span className="ml-auto text-xs text-stone-500">
                  {r.correct ? (
                    <span className="text-jade">
                      答对 {r.user} {UNIT[r.mode]}
                    </span>
                  ) : (
                    <span className="text-crimson">
                      你答 {r.user} / 正确 {r.answer} {UNIT[r.mode]}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {history.length > recent.length && (
          <p className="mt-2 text-xs text-stone-400">
            只显示最近 {recent.length} 条，本机共存 {history.length} 条。
          </p>
        )}
      </div>
    </div>
  );
}
