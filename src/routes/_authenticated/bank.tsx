import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { SiteFrame } from "@/components/SiteFrame";
import { getQuestionBank } from "@/lib/attempts.functions";
import { difficultyLabels, difficultyStyles, optionLetters } from "@/lib/format";
import { catalogQueryOptions } from "@/lib/queries";

const searchSchema = z.object({
  section: z.coerce.number().optional(),
  track: z.string().optional(),
  difficulty: z.string().optional(),
  q: z.string().optional(),
  page: z.coerce.number().optional(),
});

const bankQueryOptions = (params: z.infer<typeof searchSchema>) =>
  queryOptions({
    queryKey: ["question-bank", params],
    queryFn: () =>
      getQuestionBank({
        data: {
          ...(params.section ? { sectionId: params.section } : {}),
          ...(params.track ? { trackSlug: params.track } : {}),
          ...(params.difficulty ? { difficulty: params.difficulty } : {}),
          ...(params.q ? { q: params.q } : {}),
          page: params.page ?? 1,
        },
      }),
  });

export const Route = createFileRoute("/_authenticated/bank")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "بنك الأسئلة | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "تصفّح بنك الأسئلة الشامل حسب المسار والقسم ومستوى الصعوبة مع الإجابة والشرح." },
      { property: "og:title", content: "بنك الأسئلة الشامل" },
      { property: "og:description", content: "ابحث وتصفح مئات الأسئلة المحلولة والمشروحة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(catalogQueryOptions),
      context.queryClient.ensureQueryData(bankQueryOptions(deps)),
    ]);
  },
  component: BankPage,
});

function BankPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/bank" });
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const { data } = useSuspenseQuery(bankQueryOptions(search));

  const [qText, setQText] = useState(search.q ?? "");
  const [sectionVal, setSectionVal] = useState(search.section ? String(search.section) : "");
  const [diffVal, setDiffVal] = useState(search.difficulty ?? "");

  useEffect(() => {
    setQText(search.q ?? "");
    setSectionVal(search.section ? String(search.section) : "");
    setDiffVal(search.difficulty ?? "");
  }, [search.q, search.section, search.difficulty, search.track]);

  function handleFilter(e: FormEvent) {
    e.preventDefault();
    void navigate({
      search: {
        ...(qText.trim() ? { q: qText.trim() } : {}),
        ...(sectionVal ? { section: Number(sectionVal) } : {}),
        ...(!sectionVal && search.track ? { track: search.track } : {}),
        ...(diffVal ? { difficulty: diffVal } : {}),
        page: 1,
      },
    });
  }

  return (
    <SiteFrame>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-brand-900">🏦 بنك الأسئلة الشامل</h1>
          <p className="mt-2 text-slate-600">
            تصفّح الأسئلة حسب القسم والصعوبة، أو ابحث عن أي سؤال بكتابة جزء منه لتصلك الإجابة والشرح.
          </p>
        </div>

        <form onSubmit={handleFilter} className="card mb-6 grid gap-3 p-5 md:grid-cols-[1.4fr_1fr_0.8fr_auto]">
          <input
            value={qText}
            onChange={(e) => setQText(e.target.value)}
            className="input"
            placeholder="🔎 ابحث عن سؤال أو كلمة..."
          />
          <select value={sectionVal} onChange={(e) => setSectionVal(e.target.value)} className="input">
            <option value="">جميع الأقسام</option>
            {catalog.map((t) => (
              <optgroup key={t.id} label={t.name}>
                {t.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.questionCount})
                  </option>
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
          <button type="submit" className="btn btn-primary">بحث</button>
        </form>

        <div className="mb-4 flex flex-wrap gap-2">
          <Link
            to="/bank"
            search={{}}
            onClick={() => {
              setQText("");
              setSectionVal("");
              setDiffVal("");
            }}
            className={`badge px-3 py-1.5 ${!search.track && !search.section ? "bg-brand-900 text-primary-foreground" : "bg-brand-100 text-brand-800"}`}
          >
            الكل
          </Link>
          {catalog.map((t) => (
            <Link
              key={t.id}
              to="/bank"
              search={{ track: t.slug }}
              className={`badge px-3 py-1.5 ${search.track === t.slug && !search.section ? "bg-brand-900 text-primary-foreground" : "bg-brand-100 text-brand-800"}`}
            >
              {t.icon} {t.shortName}
            </Link>
          ))}
        </div>

        <p className="mb-4 text-sm font-bold text-slate-500">{data.total} سؤال</p>

        <div className="space-y-3">
          {data.rows.length === 0 && (
            <div className="card p-10 text-center text-slate-500">لا توجد أسئلة مطابقة لبحثك.</div>
          )}
          {data.rows.map((item) => (
            <details key={item.id} className="card group open:shadow-md">
              <summary className="flex cursor-pointer list-none items-start gap-3 p-5">
                <span className="mt-0.5 flex h-8 min-w-8 items-center justify-center rounded-full bg-brand-100 px-2 text-xs font-black text-brand-800">
                  {item.id}
                </span>
                <div className="flex-1">
                  <p className="line-clamp-2 whitespace-pre-line font-bold leading-8 text-brand-950 group-open:line-clamp-none">
                    {item.text}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="badge bg-brand-50 text-brand-700">{item.trackName}</span>
                    <span className="badge bg-brand-50 text-brand-700">{item.sectionName}</span>
                    <span className={`badge ${difficultyStyles[item.difficulty]}`}>
                      {difficultyLabels[item.difficulty]}
                    </span>
                  </div>
                </div>
                <span className="text-brand-400 transition group-open:rotate-180">▾</span>
              </summary>
              <div className="border-t border-brand-50 px-5 pb-5 pt-4">
                {item.passage && <div className="mb-4 rounded-xl bg-brand-50 p-4 text-sm leading-8">{item.passage}</div>}
                <ul className="space-y-2">
                  {item.options.map((o, i) => (
                    <li
                      key={i}
                      className={`flex items-center gap-3 rounded-xl border-2 p-3 text-sm font-bold ${
                        i === item.correctIndex ? "border-emerald-400 bg-emerald-50 text-emerald-900" : "border-brand-50"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${
                          i === item.correctIndex ? "bg-emerald-500 text-primary-foreground" : "bg-brand-100 text-brand-800"
                        }`}
                      >
                        {optionLetters[i]}
                      </span>
                      <span className="whitespace-pre-line">{o}</span>
                      {i === item.correctIndex && <span className="ms-auto text-xs">✓ الإجابة الصحيحة</span>}
                    </li>
                  ))}
                </ul>
                {item.explanation && (
                  <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm leading-7 text-brand-950">
                    <b className="text-brand-700">💡 الشرح: </b>
                    {item.explanation}
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>

        {data.pages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            {data.page > 1 && (
              <Link to="/bank" search={{ ...search, page: data.page - 1 }} className="btn btn-outline btn-sm">
                → السابق
              </Link>
            )}
            <span className="text-sm font-bold text-slate-600">
              صفحة {data.page} من {data.pages}
            </span>
            {data.page < data.pages && (
              <Link to="/bank" search={{ ...search, page: data.page + 1 }} className="btn btn-outline btn-sm">
                التالي ←
              </Link>
            )}
          </div>
        )}
      </div>
    </SiteFrame>
  );
}