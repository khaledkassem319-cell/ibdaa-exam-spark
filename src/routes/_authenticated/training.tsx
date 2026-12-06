import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SiteFrame } from "@/components/SiteFrame";
import { TrainingBuilder } from "@/components/TrainingBuilder";
import { catalogQueryOptions } from "@/lib/queries";

const searchSchema = z.object({
  track: z.string().optional(),
  section: z.coerce.number().optional(),
});

export const Route = createFileRoute("/_authenticated/training")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "التدريب الذكي | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "صمّم تدريبك بنفسك حسب المسار والأقسام ومستوى الصعوبة مع تصحيح فوري وشرح." },
      { property: "og:title", content: "التدريب الذكي" },
      { property: "og:description", content: "تدريب مخصص مع تصحيح فوري ومؤقت اختياري." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(catalogQueryOptions);
  },
  component: TrainingPage,
});

function TrainingPage() {
  const { track: trackParam, section: sectionParam } = Route.useSearch();
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const tracks = catalog.map((t) => ({
    slug: t.slug,
    name: t.name,
    shortName: t.shortName,
    icon: t.icon,
    sections: t.sections.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      questionCount: s.questionCount,
    })),
  }));

  let initialTrack = tracks.find((t) => t.slug === trackParam)?.slug ?? tracks[0]?.slug ?? "";
  const initialSection = sectionParam && sectionParam > 0 ? sectionParam : null;
  if (initialSection) {
    const owner = tracks.find((t) => t.sections.some((s) => s.id === initialSection));
    if (owner) initialTrack = owner.slug;
  }

  return (
    <SiteFrame>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-brand-900">🎯 التدريب الذكي</h1>
          <p className="mt-2 text-slate-600">
            صمّم تدريبك بنفسك: اختر المسار والأقسام ومستوى الصعوبة وعدد الأسئلة، ثم تدرّب بتصحيح فوري وشرح لكل سؤال.
          </p>
        </div>
        {tracks.length > 0 && (
          <TrainingBuilder
            key={`${initialTrack}-${initialSection ?? 0}`}
            tracks={tracks}
            initialTrack={initialTrack}
            initialSection={initialSection}
          />
        )}
      </div>
    </SiteFrame>
  );
}