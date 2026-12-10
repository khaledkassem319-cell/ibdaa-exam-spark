import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { getSupervisorStudents } from "@/lib/supervisor.functions";
import { fmtDate } from "@/lib/format";

const studentsQuery = queryOptions({
  queryKey: ["supervisor-students"],
  queryFn: () => getSupervisorStudents(),
});

export const Route = createFileRoute("/_authenticated/supervisor/")({
  head: () => ({
    meta: [
      { title: "طلابي | لوحة مشرف المادة" },
      {
        name: "description",
        content: "قائمة طلاب مشرف المادة وملخص مستواهم وروابط تقاريرهم المفصلة.",
      },
      { property: "og:title", content: "طلابي" },
      { property: "og:description", content: "متابعة طلاب مشرف المادة وتقاريرهم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(studentsQuery),
  component: SupervisorStudentsPage,
});

function SupervisorStudentsPage() {
  const { data: students } = useSuspenseQuery(studentsQuery);
  const tested = students.filter((s) => s.attempts > 0);
  const average = tested.length ? tested.reduce((sum, s) => sum + s.average, 0) / tested.length : 0;
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">طلابي</h1>
          <p className="mt-1 text-slate-500">تابع مستوى كل طالب واطّلع على تقرير مهاراته المفصل.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/supervisor/exams/new" className="btn btn-primary">
            + اختبار جديد
          </Link>
          <Link to="/supervisor/zoom" className="btn btn-outline">
            + رابط زوم
          </Link>
        </div>
      </div>
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="card p-4">
          <div className="text-2xl font-black text-brand-900">{students.length}</div>
          <div className="text-xs font-bold text-slate-500">طالب مرتبط</div>
        </div>
        <div className="card p-4">
          <div className="text-2xl font-black text-brand-900">{students[0]?.examsCount ?? 0}</div>
          <div className="text-xs font-bold text-slate-500">اختبار أنشأته</div>
        </div>
        <div className="card p-4">
          <div className="text-2xl font-black text-brand-900">{Math.round(average)}%</div>
          <div className="text-xs font-bold text-slate-500">متوسط من اختبروا</div>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>
              <th className="th">الطالب</th>
              <th className="th">الحالة</th>
              <th className="th">المحاولات</th>
              <th className="th">المتوسط</th>
              <th className="th">آخر نشاط</th>
              <th className="th">التقرير</th>
            </tr>
          </thead>
          <tbody>
            {!students.length && (
              <tr>
                <td colSpan={6} className="td py-12 text-center text-slate-500">
                  لم يعيّن مدير المنصة طلاباً لك بعد.
                </td>
              </tr>
            )}
            {students.map((student) => (
              <tr key={student.id}>
                <td className="td">
                  <div className="font-bold text-brand-900">{student.name}</div>
                  <div className="text-xs text-slate-500">{student.grade ?? student.email}</div>
                </td>
                <td className="td">
                  <span className="badge bg-brand-100 text-brand-800">{student.status}</span>
                </td>
                <td className="td">{student.attempts}</td>
                <td className="td font-black text-brand-900">
                  {student.attempts ? `${Math.round(student.average)}%` : "—"}
                </td>
                <td className="td text-xs text-slate-500">
                  {student.lastActivity ? fmtDate(student.lastActivity) : "لا يوجد"}
                </td>
                <td className="td">
                  <Link
                    to="/supervisor/students/$id"
                    params={{ id: student.id }}
                    className="btn btn-primary btn-sm"
                  >
                    تقرير مفصل
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
