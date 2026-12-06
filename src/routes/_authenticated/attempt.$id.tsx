import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { AttemptRunner } from "@/components/AttemptRunner";
import { loadAttemptRunner } from "@/lib/attempts.functions";

const attemptRunnerQueryOptions = (attemptId: number) =>
  queryOptions({
    queryKey: ["attempt-runner", attemptId],
    queryFn: () => loadAttemptRunner({ data: { attemptId } }),
    staleTime: 0,
  });

export const Route = createFileRoute("/_authenticated/attempt/$id")({
  head: () => ({
    meta: [
      { title: "حل الاختبار | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "بيئة حل الاختبار التفاعلية مع مؤقت وخريطة أسئلة وحفظ تلقائي." },
      { property: "og:title", content: "حل الاختبار" },
      { property: "og:description", content: "بيئة حل الاختبار التفاعلية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const attemptId = Number(params.id);
    if (!Number.isInteger(attemptId) || attemptId <= 0) throw notFound();
    const res = await context.queryClient.ensureQueryData(attemptRunnerQueryOptions(attemptId));
    if (res.state === "not_found") throw notFound();
    if (res.state === "submitted") {
      throw redirect({ to: "/results/$id", params: { id: String(res.attemptId) } });
    }
    return { attemptId };
  },
  component: AttemptPage,
});

function AttemptPage() {
  const { attemptId } = Route.useLoaderData();
  const { data } = useSuspenseQuery(attemptRunnerQueryOptions(attemptId));
  if (data.state !== "ready") return null;

  return (
    <AttemptRunner
      attemptId={data.attemptId}
      title={data.title}
      mode={data.mode}
      instant={data.instant}
      remainingSeconds={data.remainingSeconds}
      questions={data.questions}
      initialAnswers={data.initialAnswers}
      initialFlags={data.initialFlags}
      initialReveals={data.initialReveals}
    />
  );
}