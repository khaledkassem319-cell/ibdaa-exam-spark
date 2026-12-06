import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ImageUpload } from "@/components/ImageUpload";
import { Logo } from "@/components/Logo";
import { saveAdminSettings } from "@/lib/admin.functions";
import { settingsQueryOptions } from "@/lib/queries";
import type { SiteSettings } from "@/lib/settings-defaults";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({
    meta: [
      { title: "الهوية والإعدادات | لوحة الإدارة" },
      { name: "description", content: "التحكم في شعار وهوية المدرسة وعناوين الواجهة وبيانات التواصل." },
      { property: "og:title", content: "الهوية والإعدادات" },
      { property: "og:description", content: "إعدادات وهوية المنصة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveAdminSettings);
  const { data: initial } = useSuspenseQuery(settingsQueryOptions);
  const [form, setForm] = useState<SiteSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    const res = await saveFn({ data: form });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر حفظ الإعدادات");
      return;
    }
    setSaved(true);
    await queryClient.invalidateQueries({ queryKey: ["site-settings"] });
  }

  const setField = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-black text-brand-900">الهوية والإعدادات</h1>
      <p className="mb-6 mt-1 text-slate-500">تحكّم في هوية المدرسة وعناوين الواجهة وبيانات التواصل.</p>
      {saved && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">✓ تم حفظ الإعدادات</div>}
      {error && <div role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="text-lg font-black text-brand-900">الشعار</h2>
          <div className="rounded-2xl bg-brand-50 p-5">
            <Logo src={form.logoUrl || null} name={form.schoolName} nameEn={form.schoolNameEn} tagline={form.tagline} size="lg" />
          </div>
          <div>
            <div className="label">رفع شعار المدرسة (PNG بخلفية شفافة يفضّل)</div>
            <ImageUpload value={form.logoUrl} onChange={(v) => setField("logoUrl", v)} maxSize={700} format="png" label="الشعار" />
            <p className="mt-2 text-xs text-slate-500">عند عدم رفع شعار يُستخدم الشعار الافتراضي لمدارس ريادة الأعمال.</p>
          </div>
        </div>

        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="text-lg font-black text-brand-900">العناوين</h2>
          <div>
            <label className="label" htmlFor="heroTitle">عنوان الواجهة الرئيسي</label>
            <input id="heroTitle" className="input" value={form.heroTitle} onChange={(e) => setField("heroTitle", e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="heroSubtitle">الوصف تحت العنوان</label>
            <textarea id="heroSubtitle" rows={3} className="input" value={form.heroSubtitle} onChange={(e) => setField("heroSubtitle", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="siteName">اسم المنصة</label>
              <input id="siteName" className="input" value={form.siteName} onChange={(e) => setField("siteName", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="schoolName">اسم المدرسة</label>
              <input id="schoolName" className="input" value={form.schoolName} onChange={(e) => setField("schoolName", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="schoolNameEn">الاسم بالإنجليزية</label>
              <input id="schoolNameEn" dir="ltr" className="input text-start" value={form.schoolNameEn} onChange={(e) => setField("schoolNameEn", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="tagline">الوصف الفرعي</label>
              <input id="tagline" className="input" value={form.tagline} onChange={(e) => setField("tagline", e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="text-lg font-black text-brand-900">بيانات التواصل</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="phone">الهاتف</label>
              <input id="phone" dir="ltr" className="input text-start" value={form.phone} onChange={(e) => setField("phone", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="whatsapp">واتساب</label>
              <input id="whatsapp" dir="ltr" className="input text-start" value={form.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="email">البريد الإلكتروني</label>
              <input id="email" dir="ltr" className="input text-start" value={form.email} onChange={(e) => setField("email", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="address">العنوان</label>
              <input id="address" className="input" value={form.address} onChange={(e) => setField("address", e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="footerNote">نص أسفل الصفحة</label>
            <input id="footerNote" className="input" value={form.footerNote} onChange={(e) => setField("footerNote", e.target.value)} />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn btn-primary px-10 py-3">
          {saving ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
        </button>
      </form>
    </div>
  );
}