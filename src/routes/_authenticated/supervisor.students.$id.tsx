import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { getSupervisorStudentReport } from "@/lib/supervisor.functions";
import { downloadStudentReportPdf } from "@/lib/report-pdf";
import { fmtDate, scoreTone } from "@/lib/format";

const reportQuery = (studentId: string) =>
  queryOptions({
    queryKey: ["supervisor-student-report", studentId],
    queryFn: () => getSupervisorStudentReport({ data: { studentId } }),
  });

export const Route = createFileRoute("/_authenticated/supervisor/students/$id")({
  head: () => ({
    meta: [
      { title: "تقرير مستوى الطالب | لوحة مشرف المادة" },
      {
        name: "description",
        content:
          "تقرير مفصل عن مستوى الطالب ومهاراته ونقاط القوة والتحسين، قابل للطباعة والتنزيل والمشاركة.",
      },
      { property: "og:title", content: "تقرير مستوى الطالب" },
      { property: "og:description", content: "تقرير مهارات الطالب المفصل." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const report = await context.queryClient.ensureQueryData(reportQuery(params.id));
    if (!report) throw notFound();
  },
  component: StudentReportPage,
});

function StudentReportPage() {
  const { id } = Route.useParams();
  const { data: report } = useSuspenseQuery(reportQuery(id));
  const reportRef = useRef<HTMLElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  if (!report) return null;
  const overallAccuracy = report.perf.totalPresented
    ? Math.round((report.perf.totalCorrect / report.perf.totalPresented) * 100)
    : 0;
  const shareText = `تقرير الطالب ${report.student.name}\nمتوسط النتائج: ${Math.round(report.perf.avgScore)}%\nدقة الإجابات: ${overallAccuracy}%\nعدد الأسئلة: ${report.perf.totalPresented}\nأبرز نقاط القوة: ${report.strengths.map((s) => s.name).join("، ") || "تظهر بعد المزيد من التدريب"}\nمهارات تحتاج تطويراً: ${report.weaknesses.map((s) => s.name).join("، ") || "لا توجد حالياً"}`;

  async function downloadPdf() {
    if (!report) return;
    setDownloading(true);
    setError("");
    try {
      if (!reportRef.current) throw new Error("Report is not ready");
      await downloadStudentReportPdf(report, reportRef.current);
      setNotice("تم تنزيل تقرير PDF بنجاح.");
    } catch {
      setError("تعذر إنشاء ملف PDF. يمكنك استخدام زر الطباعة واختيار «حفظ بتنسيق PDF».");
    } finally {
      setDownloading(false);
    }
  }
  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `تقرير الطالب ${report?.student.name ?? ""}`,
          text: shareText,
        });
        return;
      } catch {
        return;
      }
    }
    await navigator.clipboard.writeText(shareText);
    setNotice("تم نسخ ملخص التقرير؛ يمكنك لصقه في أي تطبيق.");
  }
  const socialUrl = (kind: "whatsapp" | "telegram" | "x") => {
    const text = encodeURIComponent(shareText);
    if (kind === "whatsapp") return `https://wa.me/?text=${text}`;
    if (kind === "telegram")
      return `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${text}`;
    return `https://twitter.com/intent/tweet?text=${text}`;
  };

  return (
    <div className="report-page mx-auto max-w-5xl">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/supervisor" className="text-sm font-bold text-brand-600">
          → العودة إلى طلابي
        </Link>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
            🖨 طباعة
          </button>
          <button
            type="button"
            disabled={downloading}
            className="btn btn-primary btn-sm"
            onClick={() => void downloadPdf()}
          >
            {downloading ? "جارٍ إنشاء PDF..." : "⬇ تنزيل PDF"}
          </button>
          <button type="button" className="btn btn-gold btn-sm" onClick={() => void nativeShare()}>
            مشاركة
          </button>
        </div>
      </div>
      {notice && (
        <div
          role="status"
          className="no-print mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="no-print mb-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}
      <article ref={reportRef} className="report-document card overflow-hidden">
        <header className="hero-bg p-7 text-primary-foreground">
          <p className="text-sm text-brand-200">تقرير مستوى ومهارات الطالب</p>
          <h1 className="mt-2 text-3xl font-black">{report.student.name}</h1>
          <p className="mt-2 text-sm text-brand-100">
            {report.student.grade ?? "طالب"} · أعدّه {report.supervisorName} ·{" "}
            {fmtDate(report.generatedAt)}
          </p>
        </header>
        <div className="space-y-7 p-6 sm:p-8">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["متوسط النتائج", `${Math.round(report.perf.avgScore)}%`],
              ["دقة الإجابات", `${overallAccuracy}%`],
              ["محاولات مكتملة", report.perf.attemptCount],
              ["أسئلة محلولة", report.perf.totalPresented],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-brand-50 p-4 text-center">
                <div className="text-2xl font-black text-brand-900">{value}</div>
                <div className="mt-1 text-xs font-bold text-slate-500">{label}</div>
              </div>
            ))}
          </section>
          <section>
            <h2 className="mb-3 text-xl font-black text-brand-900">المستوى حسب المسار</h2>
            {!report.perf.perTrack.length && (
              <p className="text-sm text-slate-500">لا توجد نتائج مكتملة بعد.</p>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {report.perf.perTrack.map((track) => {
                const tone = scoreTone(track.predicted);
                return (
                  <div key={track.trackId} className="rounded-2xl border border-brand-100 p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-brand-900">
                        {track.icon} {track.name}
                      </h3>
                      <span className={`badge ${tone.bg} ${tone.text}`}>{tone.label}</span>
                    </div>
                    <div className="mt-3 text-3xl font-black text-brand-900">
                      {track.predicted}
                      {track.scoreScale === "scaled" ? " / 100" : "%"}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {track.correct} إجابة صحيحة من {track.presented} · ثقة{" "}
                      {track.confidence === "high"
                        ? "عالية"
                        : track.confidence === "medium"
                          ? "متوسطة"
                          : "مبدئية"}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-black text-brand-900">تحليل المهارات والأقسام</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th className="th">المهارة / القسم</th>
                    <th className="th">المسار</th>
                    <th className="th">الصحيح</th>
                    <th className="th">الإتقان</th>
                    <th className="th">التقدير</th>
                  </tr>
                </thead>
                <tbody>
                  {report.perf.perSection.map((section) => {
                    const percent = Math.round(section.accuracy * 100);
                    const tone = scoreTone(percent);
                    return (
                      <tr key={section.sectionId}>
                        <td className="td font-bold text-brand-900">{section.name}</td>
                        <td className="td">{section.trackShort}</td>
                        <td className="td">
                          {section.correct}/{section.presented}
                        </td>
                        <td className="td font-black">{percent}%</td>
                        <td className="td">
                          <span className={`badge ${tone.bg} ${tone.text}`}>{tone.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <div className="grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl bg-emerald-50 p-5">
              <h2 className="text-lg font-black text-emerald-800">نقاط القوة</h2>
              <ul className="mt-3 list-inside list-disc space-y-2 text-sm text-emerald-900">
                {report.strengths.length ? (
                  report.strengths.map((s) => (
                    <li key={s.sectionId}>
                      {s.name} — {Math.round(s.accuracy * 100)}%
                    </li>
                  ))
                ) : (
                  <li>تظهر بعد إكمال المزيد من الأسئلة.</li>
                )}
              </ul>
            </section>
            <section className="rounded-2xl bg-amber-50 p-5">
              <h2 className="text-lg font-black text-amber-800">مهارات تحتاج تطويراً</h2>
              <ul className="mt-3 list-inside list-disc space-y-2 text-sm text-amber-900">
                {report.weaknesses.length ? (
                  report.weaknesses.map((s) => (
                    <li key={s.sectionId}>
                      {s.name} — {Math.round(s.accuracy * 100)}%
                    </li>
                  ))
                ) : (
                  <li>لا توجد مهارات منخفضة حالياً.</li>
                )}
              </ul>
            </section>
          </div>
          {report.recommendations.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-black text-brand-900">توصيات المشرف</h2>
              <ol className="list-inside list-decimal space-y-2 text-sm leading-7 text-slate-700">
                {report.recommendations.map((recommendation) => (
                  <li key={recommendation}>{recommendation}</li>
                ))}
              </ol>
            </section>
          )}
          <section>
            <h2 className="mb-3 text-xl font-black text-brand-900">سجل الاختبارات والتدريبات</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th className="th">العنوان</th>
                    <th className="th">التاريخ</th>
                    <th className="th">الإجابات</th>
                    <th className="th">النتيجة</th>
                  </tr>
                </thead>
                <tbody>
                  {report.attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="td font-bold text-brand-900">{attempt.title}</td>
                      <td className="td text-xs">
                        {attempt.submittedAt ? fmtDate(attempt.submittedAt) : "—"}
                      </td>
                      <td className="td">
                        {attempt.correct}/{attempt.total}
                      </td>
                      <td className="td font-black">{Math.round(attempt.scorePercent)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </article>
      <div className="no-print mt-5 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-50 p-4">
        <span className="text-sm font-bold text-brand-900">مشاركة ملخص التقرير:</span>
        <a
          className="btn btn-outline btn-sm"
          href={socialUrl("whatsapp")}
          target="_blank"
          rel="noreferrer"
        >
          واتساب
        </a>
        <a
          className="btn btn-outline btn-sm"
          href={socialUrl("telegram")}
          target="_blank"
          rel="noreferrer"
        >
          تيليجرام
        </a>
        <a
          className="btn btn-outline btn-sm"
          href={socialUrl("x")}
          target="_blank"
          rel="noreferrer"
        >
          إكس
        </a>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            void navigator.clipboard
              .writeText(shareText)
              .then(() => setNotice("تم نسخ ملخص التقرير."))
          }
        >
          نسخ الملخص
        </button>
      </div>
    </div>
  );
}
