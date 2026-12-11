import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import {
  createAdminSupervisor,
  getAdminSupervisors,
  setAdminSupervisorStudents,
} from "@/lib/admin-supervisors.functions";
import { deleteAdminStudent, setAdminStudentStatus } from "@/lib/admin.functions";
import type { StudentStatus } from "@/lib/supervisor-types";

const supervisorsQuery = queryOptions({
  queryKey: ["admin-supervisors"],
  queryFn: () => getAdminSupervisors(),
});

export const Route = createFileRoute("/_authenticated/admin/supervisors")({
  head: () => ({
    meta: [
      { title: "مشرفو المواد | لوحة الإدارة" },
      {
        name: "description",
        content: "إنشاء حسابات مشرفي المواد وتعيين الطلاب المرتبطين بكل مشرف.",
      },
      { property: "og:title", content: "مشرفو المواد" },
      { property: "og:description", content: "إدارة حسابات مشرفي المواد وقوائم طلابهم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(supervisorsQuery),
  component: AdminSupervisorsPage,
});

function AdminSupervisorsPage() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(supervisorsQuery);
  const createFn = useServerFn(createAdminSupervisor);
  const assignFn = useServerFn(setAdminSupervisorStudents);
  const statusFn = useServerFn(setAdminStudentStatus);
  const deleteFn = useServerFn(deleteAdminStudent);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    status: "active" as StudentStatus,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin-supervisors"] });
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    const result = await createFn({ data: form });
    setCreating(false);
    if (!result.ok) return setError(result.error ?? "تعذر إنشاء الحساب");
    setNotice(`تم إنشاء حساب المشرف ${form.name}`);
    setForm({ name: "", email: "", password: "", phone: "", status: "active" });
    setShowCreate(false);
    await refresh();
  }

  function editAssignments(supervisorId: string, current: string[]) {
    setEditingId(editingId === supervisorId ? null : supervisorId);
    setSelectedIds(current);
    setError("");
    setNotice("");
  }

  async function saveAssignments(supervisorId: string) {
    setSavingId(supervisorId);
    setError("");
    const result = await assignFn({ data: { supervisorId, studentIds: selectedIds } });
    setSavingId(null);
    if (!result.ok) return setError(result.error ?? "تعذر حفظ الطلاب");
    setNotice(`تم حفظ قائمة الطلاب (${selectedIds.length} طالب)`);
    setEditingId(null);
    await refresh();
  }

  async function changeStatus(id: string, status: StudentStatus) {
    const result = await statusFn({ data: { id, status } });
    if (!result.ok) return setError(result.error ?? "تعذر تغيير حالة الحساب");
    await refresh();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("حذف حساب المشرف نهائياً؟ تبقى نتائج الطلاب محفوظة.")) return;
    const result = await deleteFn({ data: { id } });
    if (!result.ok) return setError(result.error ?? "تعذر حذف حساب المشرف");
    setNotice("تم حذف حساب المشرف");
    await refresh();
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">مشرفو المواد</h1>
          <p className="mt-1 text-slate-500">
            أنشئ حسابات المشرفين وعيّن الطلاب الذين يتابعهم كل مشرف.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? "إغلاق" : "+ إنشاء حساب مشرف"}
        </button>
      </div>
      {notice && (
        <div
          role="status"
          className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}
      {showCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="card mb-6 grid gap-4 p-6 sm:grid-cols-2"
        >
          <h2 className="text-lg font-black text-brand-900 sm:col-span-2">حساب مشرف مادة جديد</h2>
          <label className="text-sm font-bold">
            الاسم الكامل
            <input
              required
              className="input mt-1"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="text-sm font-bold">
            البريد الإلكتروني
            <input
              required
              type="email"
              dir="ltr"
              className="input mt-1 text-start"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="text-sm font-bold">
            كلمة المرور المؤقتة
            <input
              required
              minLength={8}
              type="text"
              dir="ltr"
              className="input mt-1 text-start"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <label className="text-sm font-bold">
            الجوال (اختياري)
            <input
              dir="ltr"
              className="input mt-1 text-start"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="text-sm font-bold">
            حالة الحساب
            <select
              className="input mt-1"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
            >
              <option value="active">مفعّل</option>
              <option value="suspended">معلّق</option>
              <option value="banned">محظور</option>
            </select>
          </label>
          <div className="flex items-end">
            <button disabled={creating} className="btn btn-primary">
              {creating ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
            </button>
          </div>
        </form>
      )}
      <div className="space-y-4">
        {data.supervisors.length === 0 && (
          <div className="card p-10 text-center text-slate-500">
            لا يوجد مشرفون بعد. ابدأ بإنشاء حساب مشرف.
          </div>
        )}
        {data.supervisors.map((supervisor) => (
          <section key={supervisor.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-brand-900">{supervisor.name}</h2>
                <p dir="ltr" className="text-start text-xs text-slate-500">
                  {supervisor.email}
                </p>
                <p className="mt-1 text-sm font-bold text-brand-600">
                  {supervisor.studentIds.length} طالب مرتبط
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`حالة حساب ${supervisor.name}`}
                  className="input w-32"
                  value={supervisor.status}
                  onChange={(e) =>
                    void changeStatus(supervisor.id, e.target.value as StudentStatus)
                  }
                >
                  <option value="active">مفعّل</option>
                  <option value="suspended">معلّق</option>
                  <option value="banned">محظور</option>
                </select>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => editAssignments(supervisor.id, supervisor.studentIds)}
                >
                  {editingId === supervisor.id ? "إلغاء" : "إدارة الطلاب"}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleDelete(supervisor.id)}
                >
                  حذف
                </button>
              </div>
            </div>
            {editingId === supervisor.id && (
              <div className="mt-5 border-t border-brand-100 pt-5">
                <p className="mb-3 text-sm font-bold text-brand-900">
                  اختر الطلاب الذين يتابعهم {supervisor.name}:
                </p>
                <div className="grid max-h-72 gap-2 overflow-y-auto rounded-xl bg-brand-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {data.students.map((student) => (
                    <label
                      key={student.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg bg-card p-3 text-sm font-bold"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-900"
                        checked={selectedIds.includes(student.id)}
                        onChange={(e) =>
                          setSelectedIds((ids) =>
                            e.target.checked
                              ? [...ids, student.id]
                              : ids.filter((id) => id !== student.id),
                          )
                        }
                      />
                      <span>
                        {student.name}
                        <span className="block text-xs font-normal text-slate-500">
                          {student.grade ?? student.email}
                        </span>
                      </span>
                    </label>
                  ))}
                  {!data.students.length && (
                    <p className="text-sm text-slate-500">لا توجد حسابات طلاب متاحة.</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={savingId === supervisor.id}
                  className="btn btn-primary mt-4"
                  onClick={() => void saveAssignments(supervisor.id)}
                >
                  {savingId === supervisor.id
                    ? "جارٍ الحفظ..."
                    : `حفظ الطلاب (${selectedIds.length})`}
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
