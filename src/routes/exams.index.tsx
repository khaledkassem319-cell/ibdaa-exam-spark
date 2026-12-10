import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExamCard } from "@/components/ExamCard";
import { SiteFrame } from "@/components/SiteFrame";
import {
  publishedExamsQueryOptions,
  sessionQueryOptions,
  settingsQueryOptions,
} from "@/lib/queries";
import { getAvailableExams } from "@/lib/supervisor.functions";

export const Route = createFileRoute("/exams/")({
  head: () => ({
    meta: [
      { title: "الاختبارات المحاكية | منصة مدرسة ريادة الأعمال" },
      {
        name: "description",
        content:
          "تصفّح الاختبارات المحاكية في نافس والقدرات والمركزية والتحصيلي بمؤقت وتصحيح فوري.",
      },
      { property: "og:title", content: "الاختبارات المحاكية | منصة مدرسة ريادة الأعمال" },
      {
        property: "og:description",
        content: "اختبر نفسك في بيئة تحاكي الاختبار الحقيقي مع تقارير ومراجعة مفصلة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(settingsQueryOptions),
      context.queryClient.ensureQueryData(publishedExamsQueryOptions),
    ]);
  },
  component: ExamsPage,
});

function ExamsPage() {
  const { data: publicList } = useSuspenseQuery(publishedExamsQueryOptions);
  const { data: user } = useQuery(sessionQueryOptions);
  const { data: availableList = [] } = useQuery({
    queryKey: ["available-exams", user?.id],
    queryFn: () => getAvailableExams(),
    enabled: Boolean(user),
  });
  const list = [
    ...new Map([...publicList, ...availableList].map((exam) => [exam.id, exam])).values(),
  ];
  const groups = new Map<string, typeof list>();
  for (const e of list) {
    const k = `${e.trackIcon} ${e.trackName}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <SiteFrame>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="hero-bg relative mb-10 overflow-hidden rounded-3xl px-8 py-10 text-primary-foreground">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative">
            <h1 className="text-3xl font-black sm:text-4xl">الاختبارات المحاكية</h1>
            <p className="mt-2 max-w-2xl text-brand-100">
              اختبر نفسك في بيئة تحاكي الاختبار الحقيقي: مؤقت، تنقل بين الأسئلة، علامة مراجعة،
              ونتيجة مفصلة مع الشرح بعد التسليم.
            </p>
          </div>
        </div>

        {list.length === 0 && (
          <div className="card p-10 text-center text-slate-500">
            لا توجد اختبارات منشورة حالياً.
          </div>
        )}

        {[...groups.entries()].map(([name, items]) => (
          <section key={name} className="mb-12">
            <h2 className="mb-5 text-2xl font-black text-brand-900">{name}</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((e) => (
                <ExamCard key={e.id} exam={e} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </SiteFrame>
  );
}
