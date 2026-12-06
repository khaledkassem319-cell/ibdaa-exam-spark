import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { deleteAdminQuestion, getAdminQuestions, toggleAdminQuestion } from "@/lib/admin.functions";
import { difficultyLabels, difficultyStyles } from "@/lib/format";
import { catalogQueryOptions } from "@/lib/queries";

const searchSchema = z.object({
  section: z.coerce.number().optional(),
  difficulty: z.string().optional(),
  status: z.string().optional(),
  q: z.string().optional(),
  page: z.coerce.number().optional(),
  saved: z.string().optional(),
  deleted: z.string().optional(),
});

const adminQuestionsQueryOptions = (params: z.infer<typeof searchSchema>) =>
  queryOptions({
    queryKey: ["admin-questions", params],
    queryFn: () =>
      getAdminQuestions({
        data: {
          ...(params.section ? { sectionId: params.section } : {}),
          ...(params.difficulty ? { difficulty: params.difficulty } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.q ? { q: params.q } : {}),
          page: params.page ?? 1,
        },
      }),
  });

export const Route = createFileRoute("/_authenticated/admin/questions/")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "إدارة بنك الأسئلة | لوحة الإدارة" },
      { name: "description", content: "إدارة وتصفية وإضافة وتعديل أسئلة المنصة." },
      { property: "og:title", content: "إدارة بنك الأسئلة" },
      { property: "og:description", content: "إدارة أسئلة المنصة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(catalogQueryOptions),
      context.queryClient.ensureQueryData(adminQuestionsQueryOptions(deps)),
    ]);
  },
  component: AdminQuestionsPage,
});

function AdminQuestionsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/questions/" });
  const queryClient = useQueryClient();
  const toggleFn = useServerFn(toggleAdminQuestion);
  const deleteFn = useServerFn(deleteAdminQuestion);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const { data } = useSuspenseQuery(adminQuestionsQueryOptions(search));

  const [qText, setQText] = useState(search.q ?? "");
  const [sectionVal, setSectionVal] = useState(search.section ? String(search.section) : "");
  const [diffVal, setDiffVal] = useState(search.difficulty ?? "");
  const [statusVal, setStatusVal] = useState(search.status ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    setQText(search.q ?? "");
    setSectionVal(search.section ? String(search.section) : "");
    setDiffVal(search.difficulty ?? "");
    setStatusVal(search.status ?? "");
  }, [search.q, search.section, search.difficulty, search.status]);

  function handleFilter(e: FormEvent) {
    e.preventDefault();
    void navigate({
      search: {
        ...(qText.trim() ? { q: qText.trim() } : {}),
        ...(sectionVal ? { section: Number(sectionVal) } : {}),
        ...(diffVal ? { difficulty: diffVal } : {}),
        ...(statusVal ? { status: statusVal } : {}),
        page: 1,
      },
    });
  }

  async function handleToggle(id: number, active: boolean) {
    setError("");
    const res = await toggleFn({ data: { id, active } });
    if (!res.ok) {
      setError(res.error ?? "تعذر تحديث حالة السؤال");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
  }

  async function handleDelete(id: number) {
    if (!window.confirm("حذف هذا السؤال نهائياً؟")) return;
    setError("");
    const res = await deleteFn({ data: { id } });
    if (!res.ok) {
      setError(res.error ?? "تعذر حذف السؤال");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    await queryClient.invalidateQueries({ queryKey: ["home-stats"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void navigate({ search: { ...search, deleted: "1", saved: undefined } });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-brand-900">بنك الأسئلة</h1>
          <p className="text-slate-500">{data.total} سؤال</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/questions/import" className="btn btn-outline">استيراد جماعي</Link>
          <Link to="/admin/questions/$id" params={{ id: "new" }} className="btn btn-primary">+ سؤال جديد</Link>
        </div>
      </div>

      {(search.saved || search.deleted) && (
        <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          {search.saved ? "✓ تم حفظ السؤال" : "✓ تم حذف السؤال"}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleFilter} className="card mb-5 grid gap-3 p-4 md:grid-cols-[1.4fr_1fr_0.7fr_0.7fr_auto]">
        <input value={qText} onChange={(e) => setQText(e.target.value)} className="input" placeholder="بحث في نص السؤال..." />
        <select value={sectionVal} onChange={(e) => setSectionVal(e.target.value)} className="input">
          <option value="">كل الأقسام</option>
          {catalog.map((t) => (
            <optgroup key={t.id} label={t.name}>
              {t.sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <select value={diffVal} onChange={(e) => setDiffVal(e.target.value)} className="input">
          <option value="">كل المستويات</option>
          <option value="easy">سهل</option>
          <option value="medium">متوسط</option>
          <option value="hard">صعب</option>
        </select>
        <select value={statusVal} onChange={(e) => setStatusVal(e.target.value)} className="input">
          <option value="">كل الحالات</option>
          <option value="active">مفعّل</option>
          <option value="inactive">معطّل</option>
        </select>
        <button type="submit" className="btn btn-primary">تصفية</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr>
              <th className="th">#</th>
              <th className="th">السؤال</th>
              <th className="th">القسم</th>
              <th className="th">الصعوبة</th>
              <th className="th">الحالة</th>
              <th className="th">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 && (
              <tr><td colSpan={6} className="td py-10 text-center text-slate-500">لا توجد أسئلة.</td></tr>
            )}
            {data.rows.map((item) => (
              <tr key={item.id}>
                <td className="td font-bold text-slate-500">{item.id}</td>
                <td className="td max-w-md"><div className="line-clamp-2 whitespace-pre-line font-semibold text-brand-950">{item.text}</div></td>
                <td className="td text-xs"><div className="font-bold text-brand-800">{item.sectionName}</div><div className="text-slate-500">{item.trackName}</div></td>
                <td className="td"><span className={`badge ${difficultyStyles[item.difficulty]}`}>{difficultyLabels[item.difficulty]}</span></td>
                <td className="td">
                  <button
                    type="button"
                    onClick={() => void handleToggle(item.id, item.active)}
                    className={`badge cursor-pointer ${item.active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}
                  >
                    {item.active ? "مفعّل" : "معطّل"}
                  </button>
                </td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <Link to="/admin/questions/$id" params={{ id: String(item.id) }} className="btn btn-outline btn-sm">تعديل</Link>
                    <button type="button" onClick={() => void handleDelete(item.id)} className="btn btn-danger btn-sm">حذف</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          {data.page > 1 && (
            <Link to="/admin/questions" search={{ ...search, page: data.page - 1 }} className="btn btn-outline btn-sm">→ السابق</Link>
          )}
          <span className="text-sm font-bold text-slate-600">صفحة {data.page} من {data.pages}</span>
          {data.page < data.pages && (
            <Link to="/admin/questions" search={{ ...search, page: data.page + 1 }} className="btn btn-outline btn-sm">التالي ←</Link>
          )}
        </div>
      )}
    </div>
  );
}