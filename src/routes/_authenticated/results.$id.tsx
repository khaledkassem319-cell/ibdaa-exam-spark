import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { SiteFrame } from "@/components/SiteFrame";
import { getAttemptResult } from "@/lib/attempts.functions";
import {
  difficultyLabels,
  difficultyStyles,
  fmtDate,
  fmtDuration,
  optionLetters,
  predictScore,
  scoreTone,
} from "@/lib/format";

const searchSchema = z.object({
  f: z.enum(["all", "wrong", "skipped", "flagged"]).optional(),
});

const resultQueryOptions = (attemptId: number) =>
  queryOptions({
    queryKey: ["attempt-result", attemptId],
    queryFn: () => getAttemptResult({ data: { attemptId } }),
  });

export const Route = createFileRoute("/_authenticated/results/$id")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "نتيجة الاختبار | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "تقرير النتيجة التفصيلي ومراجعة الإجابات مع الشرح والتوصيات." },
      { property: "og:title", content: "نتيجة الاختبار" },
      { property: "og:description", content: "تقرير الأداء ومراجعة الإجابات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const attemptId = Number(params.id);
    if (!Number.isInteger(attemptId) || attemptId <= 0) throw notFound();
    const res = await context.queryClient.ensureQueryData(resultQueryOptions(attemptId));
    if (res.state === "not_found") throw notFound();
    if (res.state === "in_progress") {
      throw redirect({ to: "/attempt/$id", params: { id: String(res.attemptId) } });
    }
    return { attemptId };
  },
  component: ResultPage,
});

function ResultPage() {
  const { attemptId } = Route.useLoaderData();
  const { f } = Route.useSearch();
  const filter = f ?? "all";
  const { data } = useSuspenseQuery(resultQueryOptions(attemptId));
  if (data.state !== "ready") return null;

  const { attempt: att, items } = data;
  const wrongCount = items.filter((i) => i.status === "wrong").length;
  const skippedCount = items.filter((i) => i.status === "skipped").length;
  const pct = att.scorePercent;
  const tone = scoreTone(pct);
  const passed = att.passPercent != null ? pct >= att.passPercent : null;
  const scaled = items[0]?.scoreScale === "scaled";

  const secAgg = new Map<number, { name: string; slug: string; total: number; correct: number }>();
  for (const i of items) {
    const cur = secAgg.get(i.sectionId) ?? { name: i.sectionName, slug: i.trackSlug, total: 0, correct: 0 };
    cur.total++;
    if (i.status === "correct") cur.correct++;
    secAgg.set(i.sectionId, cur);
  }
  const secList = [...secAgg.entries()].map(([sid, v]) => ({ sid, ...v, acc: v.correct / v.total }));
  const weak = secList.filter((s) => s.acc < 0.6).sort((a, b) => a.acc - b.acc);
  const shown = items.filter((i) =>
    filter === "all" ? true : filter === "flagged" ? i.flagged : i.status === filter,
  );

  const R = 70;
  const C = 2 * Math.PI * R;
  const tabs = [
    { k: "all" as const, l: "الكل", n: items.length },
    { k: "wrong" as const, l: "الخاطئة", n: wrongCount },
    { k: "skipped" as const, l: "بدون إجابة", n: skippedCount },
    { k: "flagged" as const, l: "المعلّمة", n: items.filter((i) => i.flagged).length },
  ];

  return (
    <SiteFrame>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="hero-bg relative overflow-hidden rounded-3xl p-8 text-primary-foreground sm:p-10">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative grid items-center gap-8 md:grid-cols-[auto_1fr]">
            <div className="relative mx-auto h-44 w-44">
              <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
                <circle cx="90" cy="90" r={R} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="14" />
                <circle
                  cx="90"
                  cy="90"
                  r={R}
                  fill="none"
                  stroke={pct >= 50 ? "#f9c846" : "#fb7185"}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={`${(pct / 100) * C} ${C}`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-black">{Math.round(pct)}%</span>
                <span className="text-xs font-bold text-brand-200">{tone.label}</span>
              </div>
            </div>
            <div>
              <span className="badge bg-white/15 text-primary-foreground">
                {att.mode === "exam" ? "اختبار محاكٍ" : "تدريب"}
              </span>
              <h1 className="mt-2 text-2xl font-black leading-snug sm:text-3xl">{att.title}</h1>
              <p className="mt-1 text-sm text-brand-200">{fmtDate(att.submittedAt)}</p>
              {passed !== null && (
                <div className={`mt-3 inline-block rounded-xl px-4 py-1.5 text-sm font-black ${passed ? "bg-emerald-500" : "bg-rose-500"}`}>
                  {passed ? "✓ ناجح" : "✗ لم يجتز"} — درجة النجاح {att.passPercent}%
                </div>
              )}
              {scaled && (
                <p className="mt-3 text-sm text-brand-100">
                  الدرجة التقديرية في هذا النموذج:{" "}
                  <b className="text-lg text-gold-400">{predictScore(pct / 100, "scaled")}</b> / 100
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { l: "إجابات صحيحة", v: att.correct, c: "text-emerald-600" },
            { l: "إجابات خاطئة", v: wrongCount, c: "text-rose-600" },
            { l: "بدون إجابة", v: skippedCount, c: "text-amber-600" },
            { l: "الوقت المستغرق", v: fmtDuration(att.timeSpentSeconds), c: "text-brand-800" },
          ].map((s) => (
            <div key={s.l} className="card p-5 text-center">
              <div className={`text-2xl font-black ${s.c}`}>{s.v}</div>
              <div className="text-xs font-bold text-slate-500">{s.l}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="mb-4 text-lg font-black text-brand-900">الأداء حسب القسم</h2>
            <div className="space-y-4">
              {secList.map((s) => {
                const t = scoreTone(s.acc * 100);
                return (
                  <div key={s.sid}>
                    <div className="mb-1 flex justify-between text-sm font-bold">
                      <span className="text-brand-900">{s.name}</span>
                      <span className={t.text}>{s.correct}/{s.total} · {Math.round(s.acc * 100)}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-brand-100">
                      <div className="h-full rounded-full" style={{ width: `${s.acc * 100}%`, background: t.stroke }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="card p-6">
            <h2 className="mb-4 text-lg font-black text-brand-900">التوصيات</h2>
            {weak.length === 0 ? (
              <p className="text-sm leading-7 text-slate-600">
                🌟 أداء رائع! لا توجد أقسام ضعيفة في هذه المحاولة. واصل التدريب لتحافظ على مستواك وجرّب مستوى صعوبة أعلى.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">ركّز على هذه الأقسام لرفع درجتك:</p>
                {weak.map((s) => (
                  <div key={s.sid} className="flex items-center justify-between gap-3 rounded-xl bg-rose-50 p-3">
                    <div>
                      <div className="font-bold text-brand-900">{s.name}</div>
                      <div className="text-xs text-rose-600">{Math.round(s.acc * 100)}% فقط</div>
                    </div>
                    <Link to="/training" search={{ track: s.slug, section: s.sid }} className="btn btn-primary btn-sm">
                      تدرّب
                    </Link>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2 border-t border-brand-50 pt-4">
              <Link to="/dashboard" className="btn btn-outline btn-sm">لوحتي</Link>
              {att.examId && (
                <Link to="/exams/$id" params={{ id: String(att.examId) }} className="btn btn-outline btn-sm">
                  إعادة الاختبار
                </Link>
              )}
              <Link to="/training" className="btn btn-blue btn-sm">تدريب جديد</Link>
            </div>
          </div>
        </div>

        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-black text-brand-900">مراجعة الإجابات</h2>
          <div className="mb-5 flex flex-wrap gap-2">
            {tabs.map((t) => (
              <Link
                key={t.k}
                to="/results/$id"
                params={{ id: String(att.id) }}
                search={{ f: t.k }}
                className={`badge px-4 py-2 text-sm ${filter === t.k ? "bg-brand-900 text-primary-foreground" : "bg-brand-100 text-brand-800 hover:bg-brand-200"}`}
              >
                {t.l} ({t.n})
              </Link>
            ))}
          </div>
          <div className="space-y-4">
            {shown.length === 0 && <div className="card p-8 text-center text-slate-500">لا توجد عناصر في هذا التصنيف.</div>}
            {shown.map(({ idx, snap, question, sectionName, chosen, status, flagged }) => (
              <article
                key={snap.id}
                className={`card border-s-4 p-5 sm:p-6 ${status === "correct" ? "border-s-emerald-500" : status === "wrong" ? "border-s-rose-500" : "border-s-amber-400"}`}
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-brand-900 px-2 text-sm font-black text-primary-foreground">
                    {idx + 1}
                  </span>
                  <span className="badge bg-brand-50 text-brand-700">{sectionName}</span>
                  <span className={`badge ${difficultyStyles[question.difficulty]}`}>{difficultyLabels[question.difficulty]}</span>
                  {flagged && <span className="badge bg-amber-100 text-amber-800">🚩 معلّم</span>}
                  <span
                    className={`badge ms-auto ${status === "correct" ? "bg-emerald-100 text-emerald-700" : status === "wrong" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}
                  >
                    {status === "correct" ? "صحيحة" : status === "wrong" ? "خاطئة" : "بدون إجابة"}
                  </span>
                </div>
                {question.passage && <div className="mb-3 rounded-xl bg-brand-50 p-4 text-sm leading-8">{question.passage}</div>}
                <p className="whitespace-pre-line text-base font-extrabold leading-8 text-brand-950">{question.text}</p>
                <ul className="mt-4 space-y-2">
                  {snap.order.map((oi, pos) => {
                    const isRight = oi === question.correctIndex;
                    const isChosen = chosen === oi;
                    return (
                      <li
                        key={oi}
                        className={`flex items-center gap-3 rounded-xl border-2 p-3 text-sm font-bold ${
                          isRight ? "border-emerald-400 bg-emerald-50 text-emerald-900" : isChosen ? "border-rose-400 bg-rose-50 text-rose-900" : "border-brand-50 text-slate-700"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                            isRight ? "bg-emerald-500 text-primary-foreground" : isChosen ? "bg-rose-500 text-primary-foreground" : "bg-brand-100 text-brand-800"
                          }`}
                        >
                          {optionLetters[pos]}
                        </span>
                        <span className="whitespace-pre-line">{question.options[oi]}</span>
                        <span className="ms-auto shrink-0 text-xs">
                          {isRight && "✓ الصحيحة"}
                          {isChosen && !isRight && "إجابتك"}
                          {isChosen && isRight && " · إجابتك"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {question.explanation && (
                  <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm leading-7">
                    <b className="text-brand-700">💡 الشرح: </b>
                    {question.explanation}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </SiteFrame>
  );
}