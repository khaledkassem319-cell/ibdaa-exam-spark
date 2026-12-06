import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { deleteAdminAttempt, getAdminResults } from "@/lib/admin.functions";
import { fmtDate, fmtDuration, scoreTone } from "@/lib/format";

const adminResultsQueryOptions = queryOptions({
  queryKey: ["admin-results"],
  queryFn: () => getAdminResults(),
});

export const Route = createFileRoute("/_authenticated/admin/results")({
  head: () => ({
    meta: [
      { title: "نتائج الطلاب | لوحة الإدارة" },
      { name: "description", content: "استعراض آخر محاولات الطلاب وتقارير نتائجهم." },
      { property: "og:title", content: "نتائج الطلاب" },
      { property: "og:description", content: "استعراض نتائج الطلاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(adminResultsQueryOptions);
  },
  component: AdminResultsPage,
});

function AdminResultsPage() {
  const queryClient = useQueryClient();
  const deleteFn = useServerFn(deleteAdminAttempt);
  const { data: rows } = useSuspenseQuery(adminResultsQueryOptions);
  const [error, setError] = useState("");

  async function handleDelete(id: number) {
    if (!window.confirm("حذف هذه المحاولة؟")) return;
    setError("");
    const res = await deleteFn({ data: { id } });
    if (!res.ok) {
      setError(res.error ?? "تعذر حذف المحاولة");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-results"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-black text-brand-900">نتائج الطلاب</h1>
      <p className="mb-6 mt-1 text-slate-500">آخر {rows.length} محاولة.</p>
      {error && (
        <div role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr>
              <th className="th">الطالب</th>
              <th className="th">الاختبار</th>
              <th className="th">النوع</th>
              <th className="th">التاريخ</th>
              <th className="th">المدة</th>
              <th className="th">النتيجة</th>
              <th className="th">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="td py-10 text-center text-slate-500">لا توجد نتائج بعد.</td></tr>}
            {rows.map((a) => {
              const t = scoreTone(a.scorePercent);
              return (
                <tr key={a.id}>
                  <td className="td">
                    <div className="font-bold text-brand-900">{a.student}</div>
                    <div dir="ltr" className="text-start text-xs text-slate-500">{a.email}</div>
                  </td>
                  <td className="td max-w-xs truncate">{a.title}</td>
                  <td className="td text-xs">{a.mode === "exam" ? "اختبار" : "تدريب"}</td>
                  <td className="td text-xs text-slate-500">{fmtDate(a.startedAt)}</td>
                  <td className="td text-xs">{a.status === "submitted" ? fmtDuration(a.timeSpentSeconds) : "—"}</td>
                  <td className="td">
                    {a.status === "submitted" ? (
                      <span className={`badge ${t.bg} ${t.text}`}>
                        {Math.round(a.scorePercent)}% ({a.correct}/{a.total})
                      </span>
                    ) : (
                      <span className="badge bg-amber-100 text-amber-800">قيد التنفيذ</span>
                    )}
                  </td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      {a.status === "submitted" && (
                        <Link to="/results/$id" params={{ id: String(a.id) }} className="btn btn-outline btn-sm">
                          التقرير
                        </Link>
                      )}
                      <button type="button" onClick={() => void handleDelete(a.id)} className="btn btn-danger btn-sm">
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}