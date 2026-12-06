import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  deleteAdminStudent,
  getAdminStudents,
  resetAdminStudentPassword,
  toggleAdminStudent,
} from "@/lib/admin.functions";
import { fmtShortDate } from "@/lib/format";

const adminStudentsQueryOptions = queryOptions({
  queryKey: ["admin-students"],
  queryFn: () => getAdminStudents(),
});

export const Route = createFileRoute("/_authenticated/admin/students")({
  head: () => ({
    meta: [
      { title: "إدارة الطلاب | لوحة الإدارة" },
      { name: "description", content: "عرض حسابات الطلاب وتفعيلها أو إيقافها أو إعادة تعيين كلمة المرور." },
      { property: "og:title", content: "إدارة الطلاب" },
      { property: "og:description", content: "إدارة حسابات الطلاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(adminStudentsQueryOptions);
  },
  component: AdminStudentsPage,
});

function AdminStudentsPage() {
  const queryClient = useQueryClient();
  const toggleFn = useServerFn(toggleAdminStudent);
  const resetFn = useServerFn(resetAdminStudentPassword);
  const deleteFn = useServerFn(deleteAdminStudent);
  const { data: rows } = useSuspenseQuery(adminStudentsQueryOptions);

  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleToggle(id: string, active: boolean) {
    setError("");
    const res = await toggleFn({ data: { id, active } });
    if (!res.ok) {
      setError(res.error ?? "تعذر تحديث حالة الطالب");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-students"] });
  }

  async function handleReset() {
    if (!resetTarget) return;
    setError("");
    setNotice("");
    setResetting(true);
    const res = await resetFn({ data: { id: resetTarget.id, password: newPassword } });
    setResetting(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر تغيير كلمة المرور");
      return;
    }
    setNewPassword("");
    setResetTarget(null);
    setNotice(`✓ تم تغيير كلمة المرور للطالب ${resetTarget.name}`);
  }

  async function handleDelete(id: string) {
    if (!window.confirm("حذف الطالب وجميع نتائجه نهائياً؟")) return;
    setError("");
    const res = await deleteFn({ data: { id } });
    if (!res.ok) {
      setError(res.error ?? "تعذر الحذف");
      return;
    }
    setNotice("✓ تم حذف الطالب");
    await queryClient.invalidateQueries({ queryKey: ["admin-students"] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-black text-brand-900">الطلاب</h1>
      <p className="mb-6 mt-1 text-slate-500">{rows.length} طالب مسجّل</p>
      {notice && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{notice}</div>}
      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead>
            <tr>
              <th className="th">الطالب</th>
              <th className="th">الصف</th>
              <th className="th">التسجيل</th>
              <th className="th">المحاولات</th>
              <th className="th">المتوسط</th>
              <th className="th">الحالة</th>
              <th className="th">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="td py-10 text-center text-slate-500">لا يوجد طلاب بعد.</td></tr>}
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="td">
                  <div className="font-bold text-brand-900">{u.name}</div>
                  <div dir="ltr" className="text-start text-xs text-slate-500">{u.email}</div>
                </td>
                <td className="td text-xs">{u.grade ?? "—"}</td>
                <td className="td text-xs text-slate-500">{fmtShortDate(u.createdAt)}</td>
                <td className="td">{u.attempts}</td>
                <td className="td font-bold">{u.attempts ? `${Math.round(u.avg)}%` : "—"}</td>
                <td className="td">
                  <button
                    type="button"
                    onClick={() => void handleToggle(u.id, u.active)}
                    className={`badge cursor-pointer ${u.active ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}
                  >
                    {u.active ? "نشط" : "موقوف"}
                  </button>
                </td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget({ id: u.id, name: u.name });
                        setNewPassword("");
                        setError("");
                      }}
                      className="btn btn-outline btn-sm"
                    >
                      كلمة المرور
                    </button>
                    <button type="button" onClick={() => void handleDelete(u.id)} className="btn btn-danger btn-sm">
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
        >
          <div className="card w-full max-w-md p-6">
            <h2 id="reset-pw-title" className="text-lg font-black text-brand-900">
              تغيير كلمة المرور — {resetTarget.name}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              اختر كلمة مرور من 8 أحرف على الأقل تتضمن حروفاً وأرقاماً.
            </p>
            <input
              type="text"
              dir="ltr"
              minLength={8}
              placeholder="كلمة المرور الجديدة"
              className="input mt-4 text-start"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={resetting}
                className="btn btn-primary flex-1"
              >
                {resetting ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
              </button>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="btn btn-outline flex-1"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}