import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import {
  deleteAdminStudent,
  getAdminStudents,
  createAdminStudent,
  resetAdminStudentPassword,
  setAdminStudentStatus,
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

type Status = "active" | "suspended" | "banned";
const STATUS_TONE: Record<Status, string> = {
  active: "bg-emerald-100 text-emerald-700",
  suspended: "bg-amber-100 text-amber-800",
  banned: "bg-rose-100 text-rose-700",
};

function AdminStudentsPage() {
  const queryClient = useQueryClient();
  const statusFn = useServerFn(setAdminStudentStatus);
  const createFn = useServerFn(createAdminStudent);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", grade: "", phone: "", status: "active" as Status });
  const resetFn = useServerFn(resetAdminStudentPassword);
  const deleteFn = useServerFn(deleteAdminStudent);
  const { data: rows } = useSuspenseQuery(adminStudentsQueryOptions);

  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setCreating(true);
    const res = await createFn({ data: form });
    setCreating(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر إنشاء الحساب");
      return;
    }
    setNotice(`✓ تم إنشاء حساب الطالب ${form.name}`);
    setForm({ name: "", email: "", password: "", grade: "", phone: "", status: "active" });
    setShowCreate(false);
    await queryClient.invalidateQueries({ queryKey: ["admin-students"] });
  }

  async function handleStatus(id: string, status: Status) {
    setError("");
    setNotice("");
    const res = await statusFn({ data: { id, status } });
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
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">الطلاب</h1>
          <p className="mt-1 text-slate-500">{rows.length} طالب مسجّل</p>
        </div>
        <button type="button" onClick={() => setShowCreate((v) => !v)} className="btn btn-primary">
          {showCreate ? "إغلاق" : "+ إنشاء حساب طالب"}
        </button>
      </div>
      {showCreate && (
        <form onSubmit={(e) => void handleCreate(e)} className="card mb-6 grid gap-3 p-6 sm:grid-cols-2">
          <h2 className="text-lg font-black text-brand-900 sm:col-span-2">حساب طالب جديد</h2>
          <label className="text-sm font-bold">الاسم
            <input required className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-sm font-bold">البريد الإلكتروني
            <input required type="email" dir="ltr" className="input mt-1 text-start" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="text-sm font-bold">كلمة المرور
            <input required minLength={8} type="text" dir="ltr" className="input mt-1 text-start" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label className="text-sm font-bold">الصف
            <input className="input mt-1" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} />
          </label>
          <label className="text-sm font-bold">الجوال
            <input dir="ltr" className="input mt-1 text-start" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="text-sm font-bold">حالة الحساب
            <select className="input mt-1" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Status })}>
              <option value="active">مفعّل</option>
              <option value="suspended">معلّق</option>
              <option value="banned">محظور</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={creating} className="btn btn-primary">
              {creating ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
            </button>
          </div>
        </form>
      )}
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
                  <select
                    aria-label={`حالة حساب ${u.name}`}
                    value={u.status}
                    onChange={(e) => void handleStatus(u.id, e.target.value as Status)}
                    className={`badge cursor-pointer border-0 ${STATUS_TONE[u.status]}`}
                  >
                    <option value="active">مفعّل</option>
                    <option value="suspended">معلّق</option>
                    <option value="banned">محظور</option>
                  </select>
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