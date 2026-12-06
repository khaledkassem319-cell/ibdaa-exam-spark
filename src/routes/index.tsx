import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AdsCarousel } from "@/components/AdsCarousel";
import { LogoMark } from "@/components/Logo";
import { SiteFrame } from "@/components/SiteFrame";
import { safeLinkUrl } from "@/lib/format";
import {
  announcementsQueryOptions,
  catalogQueryOptions,
  homeStatsQueryOptions,
  sessionQueryOptions,
  settingsQueryOptions,
} from "@/lib/queries";

const FEATURES = [
  { icon: "🏦", title: "بنك أسئلة شامل", text: "مئات الأسئلة المصنفة حسب المسار والقسم ومستوى الصعوبة، مع شرح تفصيلي لكل إجابة.", to: "/bank" as const },
  { icon: "🎯", title: "التدريب الذكي", text: "اختر الأقسام ومستوى الصعوبة وعدد الأسئلة، وتدرّب بتصحيح فوري أو بتوقيت محدد.", to: "/training" as const },
  { icon: "🖥️", title: "محاكي الاختبار الحقيقي", text: "بيئة اختبار احترافية بمؤقت وتنقل بين الأسئلة وعلامة مراجعة وحفظ تلقائي للإجابات.", to: "/exams" as const },
  { icon: "📈", title: "تحليل الأداء والدرجة المتوقعة", text: "تقارير دقيقة لنقاط القوة والضعف في كل قسم وتوقع لدرجتك قبل الاختبار الفعلي.", to: "/dashboard" as const },
  { icon: "🔎", title: "ابحث عن أي سؤال", text: "اكتب جزءاً من السؤال في بنك الأسئلة وسنجلب لك الإجابة النموذجية مع الشرح.", to: "/bank" as const },
  { icon: "🧾", title: "نتائج ومراجعة مفصلة", text: "بعد كل اختبار تظهر نتيجتك وتفاصيل كل سؤال مع الإجابة الصحيحة والتعليل.", to: "/dashboard" as const },
];

const STEPS = [
  { n: "1", title: "أنشئ حسابك", text: "سجّل ببريدك الإلكتروني في أقل من دقيقة." },
  { n: "2", title: "اختر مسارك", text: "نافس، القدرات، المركزية أو التحصيلي." },
  { n: "3", title: "تدرّب وتابع تقدمك", text: "حلّ الاختبارات وراجع تقاريرك وارفع مستواك." },
];

const TRACK_GRADIENTS = [
  "from-brand-900 to-brand-600",
  "from-brand-800 to-brand-500",
  "from-brand-700 to-brand-400",
  "from-brand-950 to-brand-700",
  "from-brand-900 to-brand-500",
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "منصة مدرسة ريادة الأعمال للتميز والإبداع | الرئيسية" },
      {
        name: "description",
        content:
          "منصة مدارس ريادة الأعمال للاستعداد لاختبارات نافس والقدرات العامة (اللفظي والكمي) والاختبارات المركزية والتحصيلي، ببنك أسئلة شامل واختبارات محاكية وتحليل أداء.",
      },
      { property: "og:title", content: "منصة مدرسة ريادة الأعمال للتميز والإبداع" },
      {
        property: "og:description",
        content: "بنك أسئلة شامل واختبارات محاكية وتدريب ذكي لطلاب مدارس ريادة الأعمال.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(settingsQueryOptions),
      context.queryClient.ensureQueryData(catalogQueryOptions),
      context.queryClient.ensureQueryData(homeStatsQueryOptions),
      context.queryClient.ensureQueryData(announcementsQueryOptions),
    ]);
  },
  component: HomePage,
});

function HomePage() {
  const { data: s } = useSuspenseQuery(settingsQueryOptions);
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const { data: stats } = useSuspenseQuery(homeStatsQueryOptions);
  const { data: ann } = useSuspenseQuery(announcementsQueryOptions);
  const { data: user } = useQuery(sessionQueryOptions);

  const slides = ann.ads.map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    imageUrl: a.imageUrl,
    linkUrl: a.linkUrl,
    linkLabel: a.linkLabel,
  }));

  return (
    <SiteFrame>
      {ann.news.length > 0 && (
        <div className="no-print bg-brand-950 text-primary-foreground">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6">
            <span className="my-1.5 shrink-0 rounded-md bg-gold-500 px-3 py-1 text-xs font-black text-brand-950">
              أخبار المدرسة
            </span>
            <div dir="ltr" className="marquee-wrap relative flex-1 overflow-hidden py-2">
              <div className="marquee-track">
                {[0, 1].map((k) => (
                  <div key={k} className="flex shrink-0" dir="rtl">
                    {ann.news.map((n) => (
                      <span key={`${k}-${n.id}`} className="mx-8 text-sm font-semibold text-brand-100">
                        ◆ {n.title}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <section className="hero-bg relative overflow-hidden text-primary-foreground">
        <div className="dots-bg absolute inset-0 opacity-40" />
        <svg className="absolute inset-x-0 bottom-0 w-full" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,64 C240,120 480,0 760,48 C1040,96 1240,40 1440,72 L1440,120 L0,120 Z" fill="var(--brand-50)" />
          <path d="M0,88 C300,40 560,120 860,80 C1120,44 1280,88 1440,60 L1440,120 L0,120 Z" fill="var(--brand-300)" opacity="0.35" />
        </svg>
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-28 pt-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:pt-20">
          <div className="fade-up">
            <span className="badge mb-5 border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-brand-100">
              🎓 {s.schoolName} · {s.tagline}
            </span>
            <h1 className="text-4xl font-black leading-[1.25] sm:text-5xl lg:text-[3.4rem]">{s.heroTitle}</h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-brand-100 sm:text-lg">{s.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {user ? (
                <Link to="/dashboard" className="btn btn-gold px-7 py-3 text-base">
                  انتقل إلى لوحتي ←
                </Link>
              ) : (
                <Link to="/register" className="btn btn-gold px-7 py-3 text-base">
                  ابدأ رحلتك الآن ←
                </Link>
              )}
              <Link to="/exams" className="btn border-2 border-white/30 px-7 py-3 text-base text-primary-foreground hover:bg-white/10">
                جرّب اختباراً محاكياً
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              {catalog.map((t) => (
                <Link
                  key={t.id}
                  to="/tracks/$slug"
                  params={{ slug: t.slug }}
                  className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold text-primary-foreground transition hover:bg-white/25"
                >
                  {t.icon} {t.shortName}
                </Link>
              ))}
            </div>
          </div>

          <div className="fade-up relative mx-auto w-full max-w-md" style={{ animationDelay: "0.15s" }}>
            <div className="absolute -inset-4 rounded-[2.5rem] bg-brand-400/20 blur-2xl" />
            <div className="relative rounded-[2rem] bg-card p-8 text-center shadow-2xl shadow-black/30">
              {s.logoUrl ? (
                <img src={s.logoUrl} alt={s.schoolName} className="mx-auto h-40 w-full object-contain" />
              ) : (
                <LogoMark className="mx-auto h-40 w-56" />
              )}
              <div className="mt-4 text-3xl font-black text-brand-900">{s.schoolName}</div>
              <div dir="ltr" className="mt-1 text-xs font-extrabold tracking-wider text-brand-600">{s.schoolNameEn}</div>
              <div className="mx-auto my-3 flex max-w-[260px] items-center gap-2">
                <span className="h-px flex-1 bg-brand-300" />
                <span className="text-xs font-bold text-brand-500">{s.tagline}</span>
                <span className="h-px flex-1 bg-brand-300" />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 text-start">
                <div className="rounded-2xl bg-brand-50 p-3">
                  <div className="text-2xl font-black text-brand-900">{stats.questions}+</div>
                  <div className="text-xs font-bold text-brand-600">سؤال في البنك</div>
                </div>
                <div className="rounded-2xl bg-brand-50 p-3">
                  <div className="text-2xl font-black text-brand-900">{stats.exams}</div>
                  <div className="text-xs font-bold text-brand-600">اختبار محاكٍ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {slides.length > 0 && (
        <section className="relative z-10 mx-auto mt-6 max-w-7xl px-4 sm:px-6">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-black text-brand-900">إعلانات المدرسة</h2>
              <p className="text-sm text-slate-500">آخر الإعلانات والفعاليات</p>
            </div>
          </div>
          <AdsCarousel slides={slides} />
        </section>
      )}

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <div className="mb-10 text-center">
          <span className="badge bg-brand-100 text-brand-700">مساراتنا</span>
          <h2 className="mt-3 text-3xl font-black text-brand-900 sm:text-4xl">اختر الاختبار الذي تستعد له</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">خمسة مسارات متكاملة تغطي الاختبارات الوطنية الأهم لطلاب المدرسة.</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.map((t, i) => (
            <Link
              key={t.id}
              to="/tracks/$slug"
              params={{ slug: t.slug }}
              className="group card overflow-hidden transition duration-200 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-brand-900/10"
            >
              <div className={`relative bg-gradient-to-br ${TRACK_GRADIENTS[i % TRACK_GRADIENTS.length]} p-6 text-primary-foreground`}>
                <div className="dots-bg absolute inset-0 opacity-40" />
                <div className="relative flex items-center justify-between">
                  <span className="text-4xl">{t.icon}</span>
                  <span className="badge bg-white/15 text-primary-foreground">
                    {t.scoreScale === "scaled" ? "درجة من 100" : "نسبة مئوية"}
                  </span>
                </div>
                <h3 className="relative mt-4 text-xl font-black">{t.name}</h3>
              </div>
              <div className="p-6">
                <p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600">{t.description}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="badge bg-brand-50 text-brand-700">{t.sections.length} أقسام</span>
                  <span className="badge bg-brand-50 text-brand-700">{t.questionCount} سؤال</span>
                  <span className="badge bg-brand-50 text-brand-700">{t.examCount} اختبار</span>
                </div>
                <div className="mt-5 flex items-center gap-1 text-sm font-black text-brand-600 transition group-hover:gap-2">
                  استعرض المسار <span>←</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-24 bg-card py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-12 text-center">
            <span className="badge bg-brand-100 text-brand-700">لماذا منصتنا؟</span>
            <h2 className="mt-3 text-3xl font-black text-brand-900 sm:text-4xl">كل ما تحتاجه للوصول إلى درجتك المستهدفة</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <Link
                key={f.title}
                to={f.to}
                className="group rounded-2xl border border-brand-100 bg-brand-50/50 p-6 transition hover:border-brand-300 hover:bg-card hover:shadow-lg hover:shadow-brand-900/5"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-900 to-brand-500 text-2xl shadow-md shadow-brand-900/20">
                  {f.icon}
                </div>
                <h3 className="text-lg font-black text-brand-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">{f.text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((st) => (
            <div key={st.n} className="card relative p-6">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-900 text-lg font-black text-primary-foreground">
                {st.n}
              </div>
              <h3 className="text-lg font-black text-brand-900">{st.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{st.text}</p>
            </div>
          ))}
        </div>
      </section>

      {ann.achievements.length > 0 && (
        <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <span className="badge bg-gold-300/60 text-gold-600">🏆 فخر المدرسة</span>
            <h2 className="mt-3 text-3xl font-black text-brand-900 sm:text-4xl">إنجازات طلابنا</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">نحتفي بتميّز أبنائنا ونتائجهم المشرّفة في الاختبارات الوطنية.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {ann.achievements.map((a) => (
              <article key={a.id} className="card group overflow-hidden border-t-4 border-t-gold-500 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-900/10">
                {a.imageUrl && <img src={a.imageUrl} alt={a.title} className="h-48 w-full object-cover" />}
                <div className="p-6">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="text-2xl">🏅</span>
                    {a.badge && <span className="badge bg-gold-300/60 text-gold-600">{a.badge}</span>}
                  </div>
                  <h3 className="text-lg font-black leading-snug text-brand-900">{a.title}</h3>
                  {a.studentName && <div className="mt-1 text-sm font-extrabold text-brand-600">{a.studentName}</div>}
                  {a.body && <p className="mt-2 text-sm leading-7 text-slate-600">{a.body}</p>}
                  {(() => {
                    const safeUrl = safeLinkUrl(a.linkUrl);
                    if (!safeUrl) return null;
                    const isExternal = !safeUrl.startsWith("/");
                    return (
                      <a
                        href={safeUrl}
                        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="mt-3 inline-block text-sm font-black text-brand-600 hover:underline"
                      >
                        {a.linkLabel || "التفاصيل"} ←
                      </a>
                    );
                  })()}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="hero-bg relative overflow-hidden rounded-3xl px-6 py-14 text-center text-primary-foreground sm:px-14">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative">
            <h2 className="text-3xl font-black sm:text-4xl">جاهز لتبدأ رحلة التفوق؟</h2>
            <p className="mx-auto mt-3 max-w-xl text-brand-100">انضم إلى زملائك في {s.schoolName} وابدأ التدريب اليوم.</p>
            <div className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { n: stats.questions, l: "سؤال" },
                { n: stats.students, l: "طالب مسجّل" },
                { n: stats.exams, l: "اختبار محاكٍ" },
                { n: stats.attempts, l: "محاولة مكتملة" },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-white/10 p-4 backdrop-blur">
                  <div className="text-3xl font-black text-gold-400">{x.n}</div>
                  <div className="text-xs font-bold text-brand-100">{x.l}</div>
                </div>
              ))}
            </div>
            {!user && (
              <Link to="/register" className="btn btn-gold mt-8 px-8 py-3 text-base">
                أنشئ حسابك مجاناً
              </Link>
            )}
          </div>
        </div>
      </section>
    </SiteFrame>
  );
}
