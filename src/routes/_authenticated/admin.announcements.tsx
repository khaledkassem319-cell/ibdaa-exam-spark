import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ImageUpload } from "@/components/ImageUpload";
import {
  deleteAdminAnnouncement,
  getAdminAnnouncements,
  saveAdminAnnouncement,
  toggleAdminAnnouncement,
} from "@/lib/admin.functions";

const adminAnnouncementsQueryOptions = queryOptions({
  queryKey: ["admin-announcements"],
  queryFn: () => getAdminAnnouncements(),
});

const KINDS: Record<string, { label: string; style: string }> = {
  ad: { label: "إعلان (يظهر في شريط العرض)", style: "bg-brand-100 text-brand-800" },
  achievement: { label: "إنجاز طالب", style: "bg-gold-300/60 text-gold-600" },
  news: { label: "خبر عاجل (شريط متحرك)", style: "bg-emerald-100 text-emerald-700" },
};

export const Route = createFileRoute("/_authenticated/admin/announcements")({
  head: () => ({
    meta: [
      { title: "الإعلانات والإنجازات | لوحة الإدارة" },
      { name: "description", content: "إدارة إعلانات المدرسة وأخبارها وإنجازات الطلاب." },
      { property: "og:title", content: "الإعلانات والإنجازات" },
      { property: "og:description", content: "إدارة الإعلانات والإنجازات." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(adminAnnouncementsQueryOptions);
  },
  component: AdminAnnouncementsPage,
});

function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveAdminAnnouncement);
  const toggleFn = useServerFn(toggleAdminAnnouncement);
  const deleteFn = useServerFn(deleteAdminAnnouncement);
  const { data: list } = useSuspenseQuery(adminAnnouncementsQueryOptions);

  const [editId, setEditId] = useState(0);
  const [kind, setKind] = useState("ad");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [studentName, setStudentName] = useState("");
  const [badge, setBadge] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [published, setPublished] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function resetForm() {
    setEditId(0);
    setKind("ad");
    setTitle("");
    setBody("");
    setStudentName("");
    setBadge("");
    setLinkUrl("");
    setLinkLabel("");
    setImageUrl("");
    setPublished(true);
    setPinned(false);
    setSortOrder(0);
  }

  function startEdit(a: (typeof list)[number]) {
    setEditId(a.id);
    setKind(a.kind);
    setTitle(a.title);
    setBody(a.body);
    setStudentName(a.studentName ?? "");
    setBadge(a.badge ?? "");
    setLinkUrl(a.linkUrl ?? "");
    setLinkLabel(a.linkLabel ?? "");
    setImageUrl(a.imageUrl ?? "");
    setPublished(a.published);
    setPinned(a.pinned);
    setSortOrder(a.sortOrder);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    const res = await saveFn({
      data: { id: editId, kind, title, body, imageUrl, linkUrl, linkLabel, studentName, badge, pinned, published, sortOrder },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر الحفظ");
      return;
    }
    resetForm();
    setNotice("✓ تم الحفظ");
    await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
    await queryClient.invalidateQueries({ queryKey: ["public-announcements"] });
  }

  async function handleToggle(id: number, cur: boolean) {
    setError("");
    const res = await toggleFn({ data: { id, published: cur } });
    if (!res.ok) {
      setError(res.error ?? "تعذر تحديث حالة العنصر");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
    await queryClient.invalidateQueries({ queryKey: ["public-announcements"] });
  }

  async function handleDelete(id: number) {
    if (!window.confirm("حذف هذا العنصر؟")) return;
    setError("");
    const res = await deleteFn({ data: { id } });
    if (!res.ok) {
      setError(res.error ?? "تعذر حذف العنصر");
      return;
    }
    setNotice("✓ تم الحذف");
    await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
    await queryClient.invalidateQueries({ queryKey: ["public-announcements"] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-black text-brand-900">الإعلانات والإنجازات</h1>
      <p className="mb-6 mt-1 text-slate-500">أضف إعلانات المدرسة وإنجازات الطلاب لتظهر في الصفحة الرئيسية للمنصة.</p>

      {notice && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{notice}</div>}
      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

      <form onSubmit={(e) => void handleSubmit(e)} className="card mb-10 space-y-5 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-brand-900">{editId ? `تعديل: ${title}` : "إضافة جديد"}</h2>
          {editId > 0 && (
            <button type="button" onClick={resetForm} className="btn btn-ghost btn-sm">إلغاء التعديل</button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <div>
            <label className="label" htmlFor="kind">النوع</label>
            <select id="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KINDS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="title">العنوان</label>
            <input id="title" required className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="body">التفاصيل</label>
          <textarea id="body" rows={3} className="input" value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="studentName">اسم الطالب (للإنجازات)</label>
            <input id="studentName" className="input" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="badge">شارة (مثال: 99% في القدرات)</label>
            <input id="badge" className="input" value={badge} onChange={(e) => setBadge(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="linkUrl">رابط (اختياري)</label>
            <input id="linkUrl" dir="ltr" className="input text-start" placeholder="/exams أو https://..." value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="linkLabel">نص الزر</label>
            <input id="linkLabel" className="input" placeholder="اعرف المزيد" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} />
          </div>
        </div>
        <div>
          <div className="label">صورة (اختياري)</div>
          <ImageUpload value={imageUrl} onChange={setImageUrl} label="صورة" />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4 accent-brand-900" /> منشور
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4 accent-brand-900" /> تثبيت في المقدمة
          </label>
          <label className="flex items-center gap-2 text-sm font-bold">
            الترتيب
            <input type="number" className="input w-24" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
          </label>
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary px-10">
          {saving ? "جارٍ الحفظ..." : editId ? "حفظ التعديلات" : "إضافة"}
        </button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr>
              <th className="th">العنوان</th>
              <th className="th">النوع</th>
              <th className="th">الحالة</th>
              <th className="th">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={4} className="td py-10 text-center text-slate-500">لا توجد عناصر.</td></tr>}
            {list.map((a) => (
              <tr key={a.id}>
                <td className="td">
                  <div className="font-bold text-brand-900">{a.pinned && "📌 "}{a.title}</div>
                  {a.studentName && <div className="text-xs text-slate-500">{a.studentName}</div>}
                </td>
                <td className="td">
                  <span className={`badge ${KINDS[a.kind]?.style ?? ""}`}>
                    {a.kind === "ad" ? "إعلان" : a.kind === "achievement" ? "إنجاز" : "خبر"}
                  </span>
                </td>
                <td className="td">
                  <button
                    type="button"
                    onClick={() => void handleToggle(a.id, a.published)}
                    className={`badge cursor-pointer ${a.published ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}
                  >
                    {a.published ? "منشور" : "مخفي"}
                  </button>
                </td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => startEdit(a)} className="btn btn-outline btn-sm">تعديل</button>
                    <button type="button" onClick={() => void handleDelete(a.id)} className="btn btn-danger btn-sm">حذف</button>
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