import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFrame } from "@/components/SiteFrame";
import { getDashboardData } from "@/lib/attempts.functions";
import { fmtDate, scoreTone } from "@/lib/format";
import { sessionQueryOptions } from "@/lib/queries";

const dashboardQueryOptions = queryOptions({
  queryKey: ["student-dashboard"],
  queryFn: () => getDashboardData(),
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحتي | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "تابع تقدمك ودرجتك المتوقعة وآخر محاولاتك ونقاط التركيز." },
      { property: "og:title", content: "لوحتي | منصة مدرسة ريادة الأعمال" },
      { property: "og:description", content: "لوحة أداء الطالب والدرجة المتوقعة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(dashboardQueryOptions);
  },
  component: DashboardPage,
});

function DashboardPage() {
  const { data: user } = useSuspenseQuery(sessionQueryOptions);
  const { data } = useSuspenseQuery(dashboardQueryOptions);
  const { perf, recent } = data;
  const inProgress = recent.filter(
    (a) => a.status === "in_progress" && (!a.deadlineAt || new Date(a.deadlineAt).getTime() > Date.now()),
  );
  const weak = perf.perSection.filter((s) => s.accuracy < 0.7).slice(0, 4);
  const overallAcc = perf.totalPresented ? (perf.totalCorrect / perf.totalPresented) * 100 : 0;

  return (
    <SiteFrame>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="hero-bg relative mb-8 overflow-hidden rounded-3xl p-8 text-primary-foreground">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-brand-200">مرحباً بك،</p>
              <h1 className="text-3xl font-black">{user?.name ?? "طالب"}</h1>
              {user?.grade && <p className="mt-1 text-sm text-brand-200">{user.grade}</p>}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/training" className="btn btn-gold">🎯 تدريب جديد</Link>
              <Link to="/exams" className="btn border-2 border-white/30 text-primary-foreground hover:bg-white/10">
                🖥️ اختبار محاكٍ
              </Link>
            </div>
          </div>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { l: "محاولات مكتملة", v: perf.attemptCount, i: "✅" },
            { l: "متوسط النتائج", v: `${Math.round(perf.avgScore)}%`, i: "📊" },
            { l: "أسئلة تم حلها", v: perf.totalPresented, i: "📝" },
            { l: "نسبة الإجابات الصحيحة", v: `${Math.round(overallAcc)}%`, i: "🎯" },
          ].map((c) => (
            <div key={c.l} className="card p-5">
              <div className="text-2xl">{c.i}</div>
              <div className="mt-2 text-3xl font-black text-brand-900">{c.v}</div>
              <div className="text-xs font-bold text-slate-500">{c.l}</div>
            </div>
          ))}
        </div>

        {inProgress.length > 0 && (
          <div className="mb-8 rounded-2xl border border-gold-400 bg-gold-300/20 p-5">
            <h2 className="mb-3 font-black text-brand-900">⏳ اختبارات غير مكتملة</h2>
            <div className="space-y-2">
              {inProgress.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-card p-3">
                  <div>
                    <div className="font-bold text-brand-900">{a.title}</div>
                    <div className="text-xs text-slate-500">بدأ في {fmtDate(a.startedAt)}</div>
                  </div>
                  <Link to="/attempt/$id" params={{ id: String(a.id) }} className="btn btn-primary btn-sm">
                    متابعة
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <section className="mb-10">
          <h2 className="mb-1 text-2xl font-black text-brand-900">📈 الدرجة المتوقعة</h2>
          <p className="mb-4 text-sm text-slate-500">
            تقدير استرشادي مبني على أدائك الأخير في كل مسار، ويزداد دقة كلما حللت أسئلة أكثر.
          </p>
          {perf.perTrack.length === 0 ? (
            <div className="card p-8 text-center text-slate-500">
              أكمل أول اختبار أو تدريب لتظهر هنا درجتك المتوقعة.{" "}
              <Link to="/training" className="font-bold text-brand-600 hover:underline">
                ابدأ الآن
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {perf.perTrack.map((t) => {
                const tone = scoreTone(t.scoreScale === "scaled" ? (t.predicted - 50) * 2 : t.predicted);
                return (
                  <div key={t.trackId} className="card p-6">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-brand-900">{t.icon} {t.shortName}</h3>
                      <span className={`badge ${tone.bg} ${tone.text}`}>{tone.label}</span>
                    </div>
                    <div className="mt-4 flex items-end gap-2">
                      <span className={`text-5xl font-black ${tone.text}`}>{t.predicted}</span>
                      <span className="pb-1 text-sm font-bold text-slate-500">
                        {t.scoreScale === "scaled" ? "/ 100" : "% إتقان"}
                      </span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-brand-100">
                      <div className="h-full rounded-full" style={{ width: `${Math.round(t.accuracy * 100)}%`, background: tone.stroke }} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-slate-500">
                      <span>دقة الإجابات {Math.round(t.accuracy * 100)}%</span>
                      <span>
                        {t.presented} سؤال · ثقة {t.confidence === "high" ? "عالية" : t.confidence === "medium" ? "متوسطة" : "مبدئية"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {weak.length > 0 && (
          <section className="mb-10">
            <h2 className="mb-4 text-2xl font-black text-brand-900">🧭 أقسام تحتاج تركيزاً</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {weak.map((s) => (
                <div key={s.sectionId} className="card p-5">
                  <div className="text-xs font-bold text-slate-500">{s.trackShort}</div>
                  <div className="font-black text-brand-900">{s.name}</div>
                  <div className="mt-2 text-2xl font-black text-rose-600">{Math.round(s.accuracy * 100)}%</div>
                  <Link
                    to="/training"
                    search={{ track: s.trackSlug, section: s.sectionId }}
                    className="btn btn-primary btn-sm mt-3 w-full"
                  >
                    تدرّب على القسم
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-4 text-2xl font-black text-brand-900">🕘 آخر المحاولات</h2>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr>
                  <th className="th">العنوان</th>
                  <th className="th">النوع</th>
                  <th className="th">التاريخ</th>
                  <th className="th">النتيجة</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr>
                    <td colSpan={5} className="td py-10 text-center text-slate-500">لا توجد محاولات بعد.</td>
                  </tr>
                )}
                {recent.map((a) => {
                  const tone = scoreTone(a.scorePercent);
                  return (
                    <tr key={a.id}>
                      <td className="td font-bold text-brand-900">{a.title}</td>
                      <td className="td">{a.mode === "exam" ? "اختبار محاكٍ" : "تدريب"}</td>
                      <td className="td text-slate-500">{fmtDate(a.startedAt)}</td>
                      <td className="td">
                        {a.status === "submitted" ? (
                          <span className={`badge ${tone.bg} ${tone.text}`}>
                            {Math.round(a.scorePercent)}% ({a.correct}/{a.total})
                          </span>
                        ) : (
                          <span className="badge bg-amber-100 text-amber-800">قيد التنفيذ</span>
                        )}
                      </td>
                      <td className="td text-end">
                        {a.status === "submitted" ? (
                          <Link to="/results/$id" params={{ id: String(a.id) }} className="btn btn-outline btn-sm">
                            عرض التقرير
                          </Link>
                        ) : (
                          <Link to="/attempt/$id" params={{ id: String(a.id) }} className="btn btn-outline btn-sm">
                            متابعة
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </SiteFrame>
  );
}