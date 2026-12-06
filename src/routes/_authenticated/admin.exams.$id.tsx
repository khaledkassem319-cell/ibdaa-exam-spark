import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { getAdminExamById, saveAdminExam } from "@/lib/admin.functions";
import { catalogQueryOptions } from "@/lib/queries";

const adminExamQueryOptions = (id: number) =>
  queryOptions({
    queryKey: ["admin-exam", id],
    queryFn: () => getAdminExamById({ data: { id } }),
  });

export const Route = createFileRoute("/_authenticated/admin/exams/$id")({
  head: () => ({
    meta: [
      { title: "تحرير اختبار | لوحة الإدارة" },
      { name: "description", content: "إنشاء أو تعديل اختبار محاكٍ وتحديد أسئلته." },
      { property: "og:title", content: "تحرير اختبار" },
      { property: "og:description", content: "تحرير اختبار محاكٍ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(catalogQueryOptions);
    if (params.id === "new") return { isNew: true as const, id: 0, existing: null };
    const num = Number(params.id);
    if (!Number.isInteger(num) || num <= 0) throw notFound();
    const item = await context.queryClient.fetchQuery(adminExamQueryOptions(num));
    if (!item) throw notFound();
    return { isNew: false as const, id: num, existing: item };
  },
  component: AdminExamFormPage,
});

function AdminExamFormPage() {
  const { isNew, id, existing } = Route.useLoaderData();
  return <AdminExamFormInner key={isNew ? "new" : String(id)} isNew={isNew} id={id} existing={existing} />;
}

function AdminExamFormInner({
  isNew,
  id,
  existing,
}: {
  isNew: boolean;
  id: number;
  existing: Awaited<ReturnType<typeof getAdminExamById>>;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveAdminExam);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);

  const [title, setTitle] = useState(existing?.exam.title ?? "");
  const [description, setDescription] = useState(existing?.exam.description ?? "");
  const [trackId, setTrackId] = useState(existing?.exam.trackId ? String(existing.exam.trackId) : "");
  const [durationMinutes, setDurationMinutes] = useState(existing?.exam.durationMinutes ?? 30);
  const [passPercent, setPassPercent] = useState(existing?.exam.passPercent ?? 60);
  const [published, setPublished] = useState(existing?.exam.published ?? true);
  const [shuffleQuestions, setShuffleQuestions] = useState(existing?.exam.shuffleQuestions ?? false);
  const [shuffleOptions, setShuffleOptions] = useState(existing?.exam.shuffleOptions ?? true);
  const [diff, setDiff] = useState("");
  const [sectionCounts, setSectionCounts] = useState<Record<string, number>>({});
  const [manualIds, setManualIds] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await saveFn({
      data: {
        id: isNew ? 0 : id,
        title,
        description,
        trackId: Number(trackId),
        durationMinutes,
        passPercent,
        shuffleQuestions,
        shuffleOptions,
        published,
        diff,
        sectionCounts,
        manualIds,
      },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر حفظ الاختبار");
      return;
    }
    if (!isNew) {
      await queryClient.invalidateQueries({ queryKey: ["admin-exam", id] });
      await queryClient.invalidateQueries({ queryKey: ["public-exam-detail", id] });
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["published-exams"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void navigate({ to: "/admin/exams", search: { saved: "1" } });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/admin/exams" className="text-sm font-bold text-brand-600 hover:underline">→ الاختبارات</Link>
      <h1 className="mb-6 mt-2 text-3xl font-black text-brand-900">
        {isNew ? "إنشاء اختبار جديد" : `تعديل: ${existing?.exam.title ?? ""}`}
      </h1>
      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <div className="card space-y-5 p-6 sm:p-8">
          <h2 className="text-lg font-black text-brand-900">بيانات الاختبار</h2>
          <div>
            <label className="label" htmlFor="title">عنوان الاختبار</label>
            <input id="title" required className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="description">وصف مختصر</label>
            <textarea id="description" rows={2} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="trackId">المسار</label>
              <select id="trackId" required className="input" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
                <option value="">اختر المسار</option>
                {catalog.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="durationMinutes">المدة (دقيقة)</label>
              <input id="durationMinutes" type="number" min={1} max={360} className="input" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="passPercent">درجة النجاح (%)</label>
              <input id="passPercent" type="number" min={1} max={100} className="input" value={passPercent} onChange={(e) => setPassPercent(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4 accent-brand-900" /> منشور للطلاب
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} className="h-4 w-4 accent-brand-900" /> خلط ترتيب الأسئلة
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} className="h-4 w-4 accent-brand-900" /> خلط ترتيب الخيارات
            </label>
          </div>
        </div>

        <div className="card space-y-5 p-6 sm:p-8">
          <div>
            <h2 className="text-lg font-black text-brand-900">أسئلة الاختبار</h2>
            <p className="mt-1 text-sm text-slate-500">
              {isNew
                ? "حدّد عدد الأسئلة المطلوب سحبها عشوائياً من كل قسم."
                : `الاختبار يحتوي حالياً على ${existing?.qCount ?? 0} سؤال. عند تعبئة أي حقل أدناه تُستبدل الأسئلة الحالية بالتشكيلة الجديدة؛ اتركها فارغة للإبقاء عليها.`}
            </p>
          </div>
          <div className="sm:w-60">
            <label className="label" htmlFor="diff">مستوى الصعوبة للسحب</label>
            <select id="diff" className="input" value={diff} onChange={(e) => setDiff(e.target.value)}>
              <option value="">متنوع (الكل)</option>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>
          </div>
          {catalog.map((t) => (
            <div key={t.id}>
              <h3 className="mb-2 text-sm font-black text-brand-700">{t.icon} {t.name}</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {t.sections.map((s) => (
                  <label key={s.id} className="flex items-center justify-between gap-3 rounded-xl border-2 border-brand-100 p-3">
                    <span className="text-sm font-bold text-brand-900">
                      {s.name}
                      <span className="block text-xs font-normal text-slate-500">متاح: {s.questionCount}</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={s.questionCount}
                      placeholder="0"
                      className="input w-20 text-center"
                      value={sectionCounts[String(s.id)] ?? ""}
                      onChange={(e) => setSectionCounts((prev) => ({ ...prev, [String(s.id)]: Number(e.target.value) || 0 }))}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div>
            <label className="label" htmlFor="manualIds">أو أضف أسئلة بأرقامها (مفصولة بفواصل)</label>
            <input id="manualIds" dir="ltr" className="input text-start" placeholder="12, 15, 40" value={manualIds} onChange={(e) => setManualIds(e.target.value)} />
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="btn btn-primary px-10 py-3">
            {saving ? "جارٍ الحفظ..." : "حفظ الاختبار"}
          </button>
          <Link to="/admin/exams" className="btn btn-outline py-3">إلغاء</Link>
        </div>
      </form>
    </div>
  );
}