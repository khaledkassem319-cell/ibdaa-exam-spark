import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ExamCard } from "@/components/ExamCard";
import { SiteFrame } from "@/components/SiteFrame";
import { catalogQueryOptions, publishedExamsQueryOptions, settingsQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/tracks/$slug")({
  loader: async ({ context, params }) => {
    const [catalog] = await Promise.all([
      context.queryClient.ensureQueryData(catalogQueryOptions),
      context.queryClient.ensureQueryData(publishedExamsQueryOptions),
      context.queryClient.ensureQueryData(settingsQueryOptions),
    ]);
    const track = catalog.find((t) => t.slug === params.slug);
    if (!track) throw notFound();
    return { slug: track.slug, name: track.name, description: track.description };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.name ? `${loaderData.name} | منصة مدرسة ريادة الأعمال` : "المسار | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: loaderData?.description || "استعرض أقسام المسار والاختبارات المحاكية." },
      { property: "og:title", content: loaderData?.name || "مسار تدريبي" },
      { property: "og:description", content: loaderData?.description || "استعرض أقسام المسار والاختبارات المحاكية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrackPage,
});

function TrackPage() {
  const { slug } = Route.useLoaderData();
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const { data: allExams } = useSuspenseQuery(publishedExamsQueryOptions);
  const track = catalog.find((t) => t.slug === slug);
  if (!track) return null;
  const exams = allExams.filter((e) => e.trackId === track.id);

  return (
    <SiteFrame>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="hero-bg relative overflow-hidden rounded-3xl px-8 py-12 text-primary-foreground sm:px-12">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-5xl">{track.icon}</div>
              <h1 className="mt-3 text-3xl font-black sm:text-4xl">{track.name}</h1>
              <p className="mt-3 max-w-2xl leading-8 text-brand-100">{track.description}</p>
              <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
                <span className="badge bg-white/15 text-primary-foreground">{track.sections.length} أقسام</span>
                <span className="badge bg-white/15 text-primary-foreground">{track.questionCount} سؤال</span>
                <span className="badge bg-white/15 text-primary-foreground">{track.examCount} اختبار محاكٍ</span>
                <span className="badge bg-gold-500 text-brand-950">
                  {track.scoreScale === "scaled" ? "درجة متوقعة من 100" : "نسبة الإتقان"}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <Link to="/training" search={{ track: track.slug }} className="btn btn-gold px-8 py-3 text-base">
                🎯 ابدأ تدريباً شاملاً
              </Link>
              <Link to="/bank" search={{ track: track.slug }} className="btn border-2 border-white/30 text-primary-foreground hover:bg-white/10">
                🏦 تصفح بنك الأسئلة
              </Link>
            </div>
          </div>
        </div>

        <section className="mt-12">
          <h2 className="mb-5 text-2xl font-black text-brand-900">أقسام المسار</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {track.sections.map((s) => (
              <div key={s.id} className="card flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-black text-brand-900">{s.name}</h3>
                  <span className="badge shrink-0 bg-brand-100 text-brand-700">{s.questionCount} سؤال</span>
                </div>
                <p className="mt-2 flex-1 text-sm leading-7 text-slate-600">{s.description}</p>
                <div className="mt-5 flex gap-2">
                  <Link to="/training" search={{ track: track.slug, section: s.id }} className="btn btn-primary btn-sm flex-1">
                    تدرّب
                  </Link>
                  <Link to="/bank" search={{ section: s.id }} className="btn btn-outline btn-sm flex-1">
                    الأسئلة
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-black text-brand-900">الاختبارات المحاكية</h2>
          {exams.length === 0 ? (
            <div className="card p-8 text-center text-slate-500">لا توجد اختبارات محاكية منشورة لهذا المسار بعد.</div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {exams.map((e) => (
                <ExamCard key={e.id} exam={e} />
              ))}
            </div>
          )}
        </section>
      </div>
    </SiteFrame>
  );
}