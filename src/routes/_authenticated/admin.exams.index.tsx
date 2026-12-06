import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { deleteAdminExam, getAdminExams, toggleAdminExam } from "@/lib/admin.functions";

const searchSchema = z.object({
  saved: z.string().optional(),
  deleted: z.string().optional(),
});

const adminExamsQueryOptions = queryOptions({
  queryKey: ["admin-exams"],
  queryFn: () => getAdminExams(),
});

export const Route = createFileRoute("/_authenticated/admin/exams/")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "إدارة الاختبارات | لوحة الإدارة" },
      { name: "description", content: "إنشاء وتعديل ونشر الاختبارات المحاكية." },
      { property: "og:title", content: "إدارة الاختبارات" },
      { property: "og:description", content: "إدارة الاختبارات المحاكية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(adminExamsQueryOptions);
  },
  component: AdminExamsPage,
});

function AdminExamsPage() {
  const sp = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/exams/" });
  const queryClient = useQueryClient();
  const toggleFn = useServerFn(toggleAdminExam);
  const deleteFn = useServerFn(deleteAdminExam);
  const { data: rows } = useSuspenseQuery(adminExamsQueryOptions);
  const [error, setError] = useState("");

  async function handleToggle(id: number, published: boolean) {
    setError("");
    const res = await toggleFn({ data: { id, published } });
    if (!res.ok) {
      setError(res.error ?? "تعذر تحديث حالة الاختبار");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["published-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
  }

  async function handleDelete(id: number) {
    if (!window.confirm("حذف الاختبار وجميع محاولاته؟")) return;
    setError("");
    const res = await deleteFn({ data: { id } });
    if (!res.ok) {
      setError(res.error ?? "تعذر حذف الاختبار");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["published-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void navigate({ search: { deleted: "1" } });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">الاختبارات المحاكية</h1>
          <p className="text-slate-500">{rows.length} اختبار</p>
        </div>
        <Link to="/admin/exams/$id" params={{ id: "new" }} className="btn btn-primary">+ اختبار جديد</Link>
      </div>
      {(sp.saved || sp.deleted) && (
        <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          {sp.saved ? "✓ تم حفظ الاختبار" : "✓ تم حذف الاختبار"}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr>
              <th className="th">الاختبار</th>
              <th className="th">المسار</th>
              <th className="th">الأسئلة</th>
              <th className="th">المدة</th>
              <th className="th">المحاولات</th>
              <th className="th">الحالة</th>
              <th className="th">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="td py-10 text-center text-slate-500">لا توجد اختبارات.</td></tr>}
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="td font-bold text-brand-900">{e.title}</td>
                <td className="td">{e.trackName}</td>
                <td className="td">{e.qCount}</td>
                <td className="td">{e.durationMinutes} د</td>
                <td className="td">{e.aCount}</td>
                <td className="td">
                  <button
                    type="button"
                    onClick={() => void handleToggle(e.id, e.published)}
                    className={`badge cursor-pointer ${e.published ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}
                  >
                    {e.published ? "منشور" : "مسودة"}
                  </button>
                </td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <Link to="/admin/exams/$id" params={{ id: String(e.id) }} className="btn btn-outline btn-sm">تعديل</Link>
                    <Link to="/exams/$id" params={{ id: String(e.id) }} className="btn btn-ghost btn-sm">معاينة</Link>
                    <button type="button" onClick={() => void handleDelete(e.id)} className="btn btn-danger btn-sm">حذف</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}