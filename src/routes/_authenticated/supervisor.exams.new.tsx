import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { saveSupervisorExam } from "@/lib/supervisor.functions";
import { catalogQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/supervisor/exams/new")({
  head: () => ({
    meta: [
      { title: "إنشاء اختبار | لوحة مشرف المادة" },
      { name: "description", content: "إنشاء اختبار جديد من بنك الأسئلة لطلاب مشرف المادة." },
      { property: "og:title", content: "إنشاء اختبار لطلابي" },
      { property: "og:description", content: "اختبار جديد لطلاب مشرف المادة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQueryOptions),
  component: NewSupervisorExamPage,
});

function NewSupervisorExamPage() {
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const saveFn = useServerFn(saveSupervisorExam);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [trackId, setTrackId] = useState(0);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passPercent, setPassPercent] = useState(60);
  const [difficulty, setDifficulty] = useState("");
  const [published, setPublished] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const track = catalog.find((t) => t.id === trackId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const result = await saveFn({
      data: {
        title,
        description,
        trackId,
        durationMinutes,
        passPercent,
        difficulty,
        published,
        shuffleQuestions,
        shuffleOptions,
        sectionCounts: counts,
      },
    });
    setSaving(false);
    if (!result.ok) return setError(result.error ?? "تعذر إنشاء الاختبار");
    await queryClient.invalidateQueries({ queryKey: ["supervisor-exams"] });
    await navigate({ to: "/supervisor/exams" });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/supervisor/exams" className="text-sm font-bold text-brand-600">
        → اختبارات طلابي
      </Link>
      <h1 className="mb-6 mt-2 text-3xl font-black text-brand-900">إنشاء اختبار جديد</h1>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}
      <form onSubmit={(e) => void submit(e)} className="space-y-6">
        <section className="card space-y-4 p-6">
          <div>
            <label className="label" htmlFor="exam-title">
              عنوان الاختبار
            </label>
            <input
              id="exam-title"
              required
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="exam-description">
              وصف مختصر
            </label>
            <textarea
              id="exam-description"
              rows={2}
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="exam-track">
                المسار
              </label>
              <select
                id="exam-track"
                required
                className="input"
                value={trackId}
                onChange={(e) => {
                  setTrackId(Number(e.target.value));
                  setCounts({});
                }}
              >
                <option value={0}>اختر المسار</option>
                {catalog.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="exam-duration">
                المدة بالدقائق
              </label>
              <input
                id="exam-duration"
                type="number"
                min={1}
                max={360}
                className="input"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="exam-pass">
                درجة النجاح %
              </label>
              <input
                id="exam-pass"
                type="number"
                min={1}
                max={100}
                className="input"
                value={passPercent}
                onChange={(e) => setPassPercent(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-sm font-bold">
            <label>
              <input
                type="checkbox"
                className="me-2 accent-brand-900"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              نشر فوراً لطلابي
            </label>
            <label>
              <input
                type="checkbox"
                className="me-2 accent-brand-900"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
              />
              خلط الأسئلة
            </label>
            <label>
              <input
                type="checkbox"
                className="me-2 accent-brand-900"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
              />
              خلط الخيارات
            </label>
          </div>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-black text-brand-900">أسئلة الاختبار</h2>
          <p className="mt-1 text-sm text-slate-500">
            اختر عدد الأسئلة من كل قسم؛ ستُسحب عشوائياً من بنك الأسئلة.
          </p>
          <div className="my-4 sm:w-60">
            <label className="label" htmlFor="exam-difficulty">
              مستوى الصعوبة
            </label>
            <select
              id="exam-difficulty"
              className="input"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">متنوع</option>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>
          </div>
          {!track && (
            <p className="rounded-xl bg-brand-50 p-5 text-center text-sm text-slate-500">
              اختر المسار أولاً لعرض أقسامه.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {track?.sections.map((section) => (
              <label
                key={section.id}
                className="flex items-center justify-between gap-3 rounded-xl border-2 border-brand-100 p-3"
              >
                <span className="text-sm font-bold text-brand-900">
                  {section.name}
                  <span className="block text-xs font-normal text-slate-500">
                    متاح: {section.questionCount}
                  </span>
                </span>
                <input
                  aria-label={`عدد أسئلة ${section.name}`}
                  type="number"
                  min={0}
                  max={section.questionCount}
                  className="input w-20 text-center"
                  value={counts[String(section.id)] ?? ""}
                  onChange={(e) =>
                    setCounts({ ...counts, [String(section.id)]: Number(e.target.value) || 0 })
                  }
                />
              </label>
            ))}
          </div>
        </section>
        <div className="flex gap-3">
          <button disabled={saving} className="btn btn-primary px-8">
            {saving ? "جارٍ الإنشاء..." : "إنشاء الاختبار"}
          </button>
          <Link to="/supervisor/exams" className="btn btn-outline">
            إلغاء
          </Link>
        </div>
      </form>
    </div>
  );
}
