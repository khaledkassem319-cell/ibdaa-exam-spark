import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { getAdminQuestionById, saveAdminQuestion } from "@/lib/admin.functions";
import { optionLetters } from "@/lib/format";
import { catalogQueryOptions } from "@/lib/queries";

const adminQuestionQueryOptions = (id: number) =>
  queryOptions({
    queryKey: ["admin-question", id],
    queryFn: () => getAdminQuestionById({ data: { id } }),
  });

export const Route = createFileRoute("/_authenticated/admin/questions/$id")({
  head: () => ({
    meta: [
      { title: "تحرير سؤال | لوحة الإدارة" },
      { name: "description", content: "إضافة أو تعديل سؤال في بنك الأسئلة." },
      { property: "og:title", content: "تحرير سؤال" },
      { property: "og:description", content: "إضافة أو تعديل سؤال." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(catalogQueryOptions);
    if (params.id === "new") return { isNew: true as const, id: 0, item: null };
    const num = Number(params.id);
    if (!Number.isInteger(num) || num <= 0) throw notFound();
    const item = await context.queryClient.fetchQuery(adminQuestionQueryOptions(num));
    if (!item) throw notFound();
    return { isNew: false as const, id: num, item };
  },
  component: AdminQuestionFormPage,
});

function AdminQuestionFormPage() {
  const { isNew, id, item } = Route.useLoaderData();
  return <AdminQuestionFormInner key={isNew ? "new" : String(id)} isNew={isNew} id={id} item={item} />;
}

function AdminQuestionFormInner({
  isNew,
  id,
  item,
}: {
  isNew: boolean;
  id: number;
  item: Awaited<ReturnType<typeof getAdminQuestionById>>;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const saveFn = useServerFn(saveAdminQuestion);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);

  const [sectionId, setSectionId] = useState(item?.sectionId ? String(item.sectionId) : "");
  const [difficulty, setDifficulty] = useState(item?.difficulty ?? "medium");
  const [passage, setPassage] = useState(item?.passage ?? "");
  const [text, setText] = useState(item?.text ?? "");
  const [options, setOptions] = useState<string[]>([
    item?.options[0] ?? "",
    item?.options[1] ?? "",
    item?.options[2] ?? "",
    item?.options[3] ?? "",
  ]);
  const [correctRaw, setCorrectRaw] = useState(item ? item.correctIndex : 0);
  const [explanation, setExplanation] = useState(item?.explanation ?? "");
  const [active, setActive] = useState(item?.active ?? true);
  const [keepOrder, setKeepOrder] = useState(item?.keepOrder ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const res = await saveFn({
      data: {
        id: isNew ? 0 : id,
        sectionId: Number(sectionId),
        text,
        passage,
        explanation,
        difficulty,
        options,
        correctRaw,
        keepOrder,
        active,
      },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "تعذر حفظ السؤال");
      return;
    }
    if (!isNew) {
      await queryClient.invalidateQueries({ queryKey: ["admin-question", id] });
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void navigate({ to: "/admin/questions", search: { saved: "1" } });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/questions" className="text-sm font-bold text-brand-600 hover:underline">→ بنك الأسئلة</Link>
      <h1 className="mb-6 mt-2 text-3xl font-black text-brand-900">
        {isNew ? "إضافة سؤال جديد" : `تعديل السؤال #${id}`}
      </h1>

      {error && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{error}</div>}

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
            <label className="label" htmlFor="difficulty">مستوى الصعوبة</label>
            <select id="difficulty" className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="passage">النص / القطعة (اختياري — لأسئلة استيعاب المقروء)</label>
          <textarea id="passage" rows={3} className="input" value={passage} onChange={(e) => setPassage(e.target.value)} />
        </div>

        <div>
          <label className="label" htmlFor="text">نص السؤال</label>
          <textarea id="text" rows={3} required className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </div>

        <fieldset>
          <legend className="label">الخيارات (حدّد الإجابة الصحيحة)</legend>
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="correct"
                  checked={correctRaw === i}
                  onChange={() => setCorrectRaw(i)}
                  className="h-5 w-5 accent-emerald-600"
                  aria-label={`الخيار ${optionLetters[i]} هو الصحيح`}
                />
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-black text-brand-800">
                  {optionLetters[i]}
                </span>
                <input
                  className="input"
                  value={options[i] ?? ""}
                  onChange={(e) => {
                    const next = [...options];
                    next[i] = e.target.value;
                    setOptions(next);
                  }}
                  placeholder={i < 2 ? "مطلوب" : "اختياري"}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="explanation">شرح الإجابة</label>
          <textarea id="explanation" rows={3} className="input" value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-brand-900" /> مفعّل
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={keepOrder} onChange={(e) => setKeepOrder(e.target.checked)} className="h-4 w-4 accent-brand-900" /> تثبيت ترتيب الخيارات (بدون خلط)
          </label>
        </div>

        <div className="flex gap-3 border-t border-brand-50 pt-5">
          <button type="submit" disabled={saving} className="btn btn-primary px-8">
            {saving ? "جارٍ الحفظ..." : "حفظ السؤال"}
          </button>
          <Link to="/admin/questions" className="btn btn-outline">إلغاء</Link>
        </div>
      </form>
    </div>
  );
}