import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  deleteSupervisorExam,
  getSupervisorExams,
  toggleSupervisorExam,
} from "@/lib/supervisor.functions";

const examsQuery = queryOptions({
  queryKey: ["supervisor-exams"],
  queryFn: () => getSupervisorExams(),
});
export const Route = createFileRoute("/_authenticated/supervisor/exams/")({
  head: () => ({
    meta: [
      { title: "اختبارات طلابي | لوحة مشرف المادة" },
      { name: "description", content: "إنشاء ونشر اختبارات خاصة بطلاب مشرف المادة." },
      { property: "og:title", content: "اختبارات طلابي" },
      { property: "og:description", content: "إدارة اختبارات مشرف المادة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(examsQuery),
  component: SupervisorExamsPage,
});

function SupervisorExamsPage() {
  const { data: exams } = useSuspenseQuery(examsQuery);
  const queryClient = useQueryClient();
  const toggleFn = useServerFn(toggleSupervisorExam);
  const deleteFn = useServerFn(deleteSupervisorExam);
  const [error, setError] = useState("");
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["supervisor-exams"] });
  }
  async function toggle(id: number, published: boolean) {
    const result = await toggleFn({ data: { id, published } });
    if (!result.ok) return setError(result.error ?? "تعذر التحديث");
    await refresh();
  }
  async function remove(id: number) {
    if (!window.confirm("حذف الاختبار وجميع محاولاته؟")) return;
    const result = await deleteFn({ data: { id } });
    if (!result.ok) return setError(result.error ?? "تعذر الحذف");
    await refresh();
  }
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">اختبارات طلابي</h1>
          <p className="mt-1 text-slate-500">تظهر الاختبارات المنشورة للطلاب المرتبطين بك فقط.</p>
        </div>
        <Link to="/supervisor/exams/new" className="btn btn-primary">
          + اختبار جديد
        </Link>
      </div>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>
              <th className="th">الاختبار</th>
              <th className="th">المسار</th>
              <th className="th">الأسئلة</th>
              <th className="th">المدة</th>
              <th className="th">المحاولات</th>
              <th className="th">الحالة</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody>
            {!exams.length && (
              <tr>
                <td colSpan={7} className="td py-12 text-center text-slate-500">
                  لم تنشئ اختبارات بعد.
                </td>
              </tr>
            )}
            {exams.map((exam) => (
              <tr key={exam.id}>
                <td className="td font-bold text-brand-900">{exam.title}</td>
                <td className="td">
                  {exam.trackIcon} {exam.trackName}
                </td>
                <td className="td">{exam.qCount}</td>
                <td className="td">{exam.durationMinutes} د</td>
                <td className="td">{exam.attempts}</td>
                <td className="td">
                  <button
                    type="button"
                    onClick={() => void toggle(exam.id, exam.published)}
                    className={`badge ${exam.published ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}
                  >
                    {exam.published ? "منشور" : "مسودة"}
                  </button>
                </td>
                <td className="td">
                  <div className="flex gap-2">
                    <Link
                      to="/exams/$id"
                      params={{ id: String(exam.id) }}
                      className="btn btn-outline btn-sm"
                    >
                      معاينة
                    </Link>
                    <button
                      type="button"
                      onClick={() => void remove(exam.id)}
                      className="btn btn-danger btn-sm"
                    >
                      حذف
                    </button>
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
