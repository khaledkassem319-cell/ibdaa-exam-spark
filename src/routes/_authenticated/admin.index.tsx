import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getAdminOverview } from "@/lib/admin.functions";
import { fmtDate, scoreTone } from "@/lib/format";
import { catalogQueryOptions } from "@/lib/queries";

const adminOverviewQueryOptions = queryOptions({
  queryKey: ["admin-overview"],
  queryFn: () => getAdminOverview(),
});

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "نظرة عامة على الأسئلة والطلاب والاختبارات والنتائج." },
      { property: "og:title", content: "لوحة الإدارة" },
      { property: "og:description", content: "إدارة منصة مدرسة ريادة الأعمال." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminOverviewQueryOptions),
      context.queryClient.ensureQueryData(catalogQueryOptions),
    ]);
  },
  component: AdminHome,
});

function AdminHome() {
  const { data } = useSuspenseQuery(adminOverviewQueryOptions);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const { counts, recent } = data;

  const cards = [
    { l: "الأسئلة", v: counts.questions, i: "🏦", to: "/admin/questions" as const },
    { l: "الطلاب", v: counts.students, i: "👥", to: "/admin/students" as const },
    { l: "الاختبارات", v: counts.exams, i: "🖥️", to: "/admin/exams" as const },
    { l: "محاولات مكتملة", v: counts.attempts, i: "🧾", to: "/admin/results" as const },
    { l: "الإعلانات", v: counts.announcements, i: "📢", to: "/admin/announcements" as const },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-black text-brand-900">نظرة عامة</h1>
      <p className="mb-6 mt-1 text-slate-500">ملخص سريع لحالة المنصة.</p>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((c) => (
          <Link key={c.l} to={c.to} className="card p-5 transition hover:-translate-y-1 hover:shadow-lg">
            <div className="text-2xl">{c.i}</div>
            <div className="mt-2 text-3xl font-black text-brand-900">{c.v}</div>
            <div className="text-xs font-bold text-slate-500">{c.l}</div>
          </Link>
        ))}
      </div>

      <div className="mb-8 flex flex-wrap gap-3">
        <Link to="/admin/questions/$id" params={{ id: "new" }} className="btn btn-primary">+ سؤال جديد</Link>
        <Link to="/admin/questions/import" className="btn btn-outline">استيراد أسئلة</Link>
        <Link to="/admin/exams/$id" params={{ id: "new" }} className="btn btn-outline">+ اختبار جديد</Link>
        <Link to="/admin/announcements" className="btn btn-gold">+ إعلان / إنجاز</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-black text-brand-900">توزيع الأسئلة على المسارات</h2>
          <div className="space-y-3">
            {catalog.map((t) => (
              <div key={t.id}>
                <div className="mb-1 flex justify-between text-sm font-bold">
                  <span>{t.icon} {t.shortName}</span>
                  <span className="text-brand-700">{t.questionCount}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-brand-100">
                  <div
                    className="h-full rounded-full bg-brand-600"
                    style={{ width: `${Math.min(100, (t.questionCount / Math.max(1, counts.questions)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-black text-brand-900">أحدث المحاولات</h2>
          <ul className="space-y-3">
            {recent.length === 0 && <li className="text-sm text-slate-500">لا توجد محاولات بعد.</li>}
            {recent.map((a) => {
              const t = scoreTone(a.scorePercent);
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-brand-900">{a.student}</div>
                    <div className="truncate text-xs text-slate-500">{a.title} · {fmtDate(a.startedAt)}</div>
                  </div>
                  {a.status === "submitted" ? (
                    <span className={`badge shrink-0 ${t.bg} ${t.text}`}>{Math.round(a.scorePercent)}%</span>
                  ) : (
                    <span className="badge shrink-0 bg-amber-100 text-amber-800">جارٍ</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}