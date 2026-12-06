import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { importAdminQuestions } from "@/lib/admin.functions";
import { catalogQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/questions/import")({
  head: () => ({
    meta: [
      { title: "استيراد أسئلة جماعي | لوحة الإدارة" },
      { name: "description", content: "استيراد مجموعة أسئلة دفعة واحدة إلى بنك الأسئلة." },
      { property: "og:title", content: "استيراد أسئلة جماعي" },
      { property: "og:description", content: "استيراد أسئلة جماعي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(catalogQueryOptions);
  },
  component: ImportQuestionsPage,
});

function ImportQuestionsPage() {
  const queryClient = useQueryClient();
  const importFn = useServerFn(importAdminQuestions);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);

  const [sectionId, setSectionId] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    const res = await importFn({ data: { sectionId: Number(sectionId), difficulty, raw } });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر الاستيراد");
      return;
    }
    setResult({ imported: res.imported, skipped: res.skipped });
    setRaw("");
    await queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/questions" className="text-sm font-bold text-brand-600 hover:underline">→ بنك الأسئلة</Link>
      <h1 className="mb-2 mt-2 text-3xl font-black text-brand-900">استيراد أسئلة جماعي</h1>
      <p className="mb-6 text-slate-600">
        الصق الأسئلة، كل سؤال في سطر مستقل، والحقول مفصولة بالرمز{" "}
        <code dir="ltr" className="rounded bg-brand-100 px-1.5">|</code>
      </p>

      {result && (
        <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          ✓ تم استيراد {result.imported} سؤال
          {result.skipped > 0 ? ` — وتم تجاهل ${result.skipped} سطر غير صالح` : ""}.
        </div>
      )}
      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

      <div className="card mb-6 p-5 text-sm leading-7">
        <div className="mb-2 font-black text-brand-900">الصيغة:</div>
        <code dir="rtl" className="block overflow-x-auto rounded-lg bg-brand-950 p-3 text-xs text-brand-100">
          نص السؤال | الخيار أ | الخيار ب | الخيار ج | الخيار د | الصحيح (1-4 أو أ/ب/ج/د) | الشرح (اختياري) | الصعوبة (easy/medium/hard اختياري)
        </code>
        <div className="mt-3 text-xs text-slate-500">
          مثال: ما عاصمة المملكة العربية السعودية؟ | الرياض | جدة | الدمام | مكة | 1 | الرياض هي العاصمة | easy
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="card space-y-5 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="sectionId">القسم</label>
            <select id="sectionId" required className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">اختر القسم</option>
              {catalog.map((t) => (
                <optgroup key={t.id} label={t.name}>
                  {t.sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="difficulty">الصعوبة الافتراضية</label>
            <select id="difficulty" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="data">الأسئلة</label>
          <textarea
            id="data"
            rows={12}
            required
            className="input font-mono text-xs"
            placeholder="السؤال | أ | ب | ج | د | 1 | الشرح"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
        </div>
        <button type="submit" disabled={busy} className="btn btn-primary px-8">
          {busy ? "جارٍ الاستيراد..." : "استيراد"}
        </button>
      </form>
    </div>
  );
}