import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteFrame } from "@/components/SiteFrame";
import { StartExamButton } from "@/components/StartExamButton";
import { getMyExamAttempts } from "@/lib/attempts.functions";
import { fmtDate } from "@/lib/format";
import { getPublicExamDetail } from "@/lib/public.functions";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { getAvailableExamDetail } from "@/lib/supervisor.functions";

const examDetailQueryOptions = (examId: number) =>
  queryOptions({
    queryKey: ["public-exam-detail", examId],
    queryFn: () => getPublicExamDetail({ data: { examId } }),
  });

export const Route = createFileRoute("/exams/$id")({
  loader: async ({ context, params }) => {
    const examId = Number(params.id);
    if (!Number.isInteger(examId) || examId <= 0) throw notFound();
    const [row] = await Promise.all([
      context.queryClient.ensureQueryData(examDetailQueryOptions(examId)),
      context.queryClient.ensureQueryData(settingsQueryOptions),
    ]);
    return {
      examId,
      title: row?.exam.title ?? "تفاصيل الاختبار",
      description: row?.exam.description ?? "",
    };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.title
          ? `${loaderData.title} | منصة مدرسة ريادة الأعمال`
          : "تفاصيل الاختبار | منصة مدرسة ريادة الأعمال",
      },
      {
        name: "description",
        content: loaderData?.description || "تفاصيل الاختبار المحاكى وتعليماته ومحاولاتك السابقة.",
      },
      { property: "og:title", content: loaderData?.title || "تفاصيل الاختبار" },
      {
        property: "og:description",
        content: loaderData?.description || "اختبار محاكٍ على منصة مدارس ريادة الأعمال.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExamDetailPage,
});

function ExamDetailPage() {
  const { examId } = Route.useLoaderData();
  const { data: publicRow } = useSuspenseQuery(examDetailQueryOptions(examId));
  const { data: user, isLoading: userLoading } = useQuery(sessionQueryOptions);
  const { data: privateRow, isLoading: privateLoading } = useQuery({
    queryKey: ["available-exam-detail", examId, user?.id],
    queryFn: () => getAvailableExamDetail({ data: { examId } }),
    enabled: Boolean(user) && !publicRow,
  });
  const row = publicRow ?? privateRow;
  const { data: mine = [] } = useQuery({
    queryKey: ["my-exam-attempts", examId, user?.id],
    queryFn: () => getMyExamAttempts({ data: { examId } }),
    enabled: Boolean(user),
  });

  if (!row) {
    if (userLoading || privateLoading)
      return (
        <SiteFrame>
          <div className="p-16 text-center text-slate-500">جارٍ تحميل الاختبار...</div>
        </SiteFrame>
      );
    throw notFound();
  }
  const { exam } = row;
  const inProgress = mine.find(
    (a) =>
      a.status === "in_progress" &&
      (!a.deadlineAt || new Date(a.deadlineAt).getTime() > Date.now()),
  );

  return (
    <SiteFrame>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Link to="/exams" className="text-sm font-bold text-brand-600 hover:underline">
          → جميع الاختبارات
        </Link>
        <div className="hero-bg relative mt-4 overflow-hidden rounded-3xl p-8 text-primary-foreground sm:p-10">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative">
            <span className="badge bg-white/15 text-primary-foreground">
              {row.trackIcon} {row.trackName}
            </span>
            <h1 className="mt-3 text-3xl font-black leading-snug sm:text-4xl">{exam.title}</h1>
            <p className="mt-3 max-w-2xl leading-8 text-brand-100">{exam.description}</p>
            <div className="mt-6 grid max-w-xl grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-2xl font-black">{row.qCount}</div>
                <div className="text-xs text-brand-200">سؤال</div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-2xl font-black">{exam.durationMinutes}</div>
                <div className="text-xs text-brand-200">دقيقة</div>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="text-2xl font-black">{exam.passPercent}%</div>
                <div className="text-xs text-brand-200">درجة النجاح</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-[1fr_320px]">
          <div className="card p-6">
            <h2 className="mb-4 text-lg font-black text-brand-900">تعليمات الاختبار</h2>
            <ul className="space-y-3 text-sm leading-7 text-slate-700">
              <li>
                ⏱ يبدأ المؤقت فور الضغط على «ابدأ الاختبار»، ويُسلَّم الاختبار تلقائياً عند انتهاء
                الوقت.
              </li>
              <li>
                💾 تُحفظ إجاباتك تلقائياً، ويمكنك استئناف الاختبار إن انقطع الاتصال ما دام الوقت
                متاحاً.
              </li>
              <li>🚩 يمكنك وضع علامة مراجعة على أي سؤال والعودة إليه عبر خريطة الأسئلة.</li>
              <li>
                🔀{" "}
                {exam.shuffleOptions
                  ? "يتم ترتيب الخيارات عشوائياً في كل محاولة."
                  : "ترتيب الخيارات ثابت."}
              </li>
              <li>📊 تظهر نتيجتك والتحليل والشرح التفصيلي لكل سؤال بعد التسليم مباشرة.</li>
            </ul>
            <div className="mt-8">
              {user?.role === "student" ? (
                <StartExamButton
                  examId={exam.id}
                  loggedIn
                  label={inProgress ? "استئناف الاختبار" : "ابدأ الاختبار"}
                />
              ) : (
                <Link
                  to="/login"
                  search={{ next: `/exams/${exam.id}` }}
                  className="btn btn-gold px-8 py-3 text-base"
                >
                  سجّل الدخول بحساب طالب للبدء
                </Link>
              )}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="mb-4 text-lg font-black text-brand-900">محاولاتي السابقة</h2>
            {mine.length === 0 ? (
              <p className="text-sm text-slate-500">
                {user ? "لم تبدأ هذا الاختبار بعد." : "سجّل الدخول لعرض محاولاتك."}
              </p>
            ) : (
              <ul className="space-y-3">
                {mine.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between rounded-xl bg-brand-50 p-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-brand-900">
                        {a.status === "submitted"
                          ? `${Math.round(a.scorePercent)}%`
                          : "قيد التنفيذ"}
                      </div>
                      <div className="text-xs text-slate-500">{fmtDate(a.startedAt)}</div>
                    </div>
                    {a.status === "submitted" ? (
                      <Link
                        to="/results/$id"
                        params={{ id: String(a.id) }}
                        className="btn btn-outline btn-sm"
                      >
                        النتيجة
                      </Link>
                    ) : (
                      <Link
                        to="/attempt/$id"
                        params={{ id: String(a.id) }}
                        className="btn btn-outline btn-sm"
                      >
                        متابعة
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
