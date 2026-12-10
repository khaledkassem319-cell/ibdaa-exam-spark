import { createServerFn } from "@tanstack/react-start";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/lib/settings-defaults";
import type { PublishedExam } from "@/lib/types";

export interface CatalogSection {
  id: number;
  trackId: number;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  questionCount: number;
}

export interface CatalogTrack {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  scoreScale: string;
  sortOrder: number;
  sections: CatalogSection[];
  questionCount: number;
  examCount: number;
}

export interface AnnouncementItem {
  id: number;
  kind: string;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  studentName: string | null;
  badge: string | null;
  pinned: boolean;
  published: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface HomeStats {
  questions: number;
  students: number;
  exams: number;
  attempts: number;
}

interface PublicStatsRpc {
  sectionCounts?: { section_id: number; n: number }[];
  totalQuestions?: number;
  totalStudents?: number;
  totalExams?: number;
  totalAttempts?: number;
}

export const getSiteSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteSettings> => {
    try {
      const { createPublicServerClient } = await import("@/lib/supabase-public.server");
      const supabase = createPublicServerClient();
      const { data } = await supabase.from("settings").select("key, value");
      const merged: SiteSettings = { ...DEFAULT_SETTINGS };
      for (const row of data ?? []) {
        if (row.key in DEFAULT_SETTINGS && row.value !== "") {
          (merged as Record<string, string>)[row.key] = row.value;
        }
      }
      return merged;
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },
);

export const getCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<CatalogTrack[]> => {
    const { createPublicServerClient } = await import("@/lib/supabase-public.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = createPublicServerClient();
    const [tracksRes, sectionsRes, examsRes, statsRes] = await Promise.all([
      supabase.from("tracks").select("*").order("sort_order", { ascending: true }),
      supabase
        .from("sections")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true }),
      supabase.from("exams").select("id, track_id").eq("published", true).is("supervisor_id", null),
      supabaseAdmin.rpc("get_public_catalog_stats"),
    ]);

    const rpc = (statsRes.data ?? {}) as PublicStatsRpc;
    const qMap = new Map<number, number>();
    for (const item of rpc.sectionCounts ?? []) {
      qMap.set(item.section_id, item.n);
    }
    const eMap = new Map<number, number>();
    for (const ex of examsRes.data ?? []) {
      eMap.set(ex.track_id, (eMap.get(ex.track_id) ?? 0) + 1);
    }

    const allSections = sectionsRes.data ?? [];
    return (tracksRes.data ?? []).map((t) => {
      const secs: CatalogSection[] = allSections
        .filter((s) => s.track_id === t.id)
        .map((s) => ({
          id: s.id,
          trackId: s.track_id,
          slug: s.slug,
          name: s.name,
          description: s.description,
          sortOrder: s.sort_order,
          questionCount: qMap.get(s.id) ?? 0,
        }));
      return {
        id: t.id,
        slug: t.slug,
        name: t.name,
        shortName: t.short_name,
        description: t.description,
        icon: t.icon,
        scoreScale: t.score_scale,
        sortOrder: t.sort_order,
        sections: secs,
        questionCount: secs.reduce((a, s) => a + s.questionCount, 0),
        examCount: eMap.get(t.id) ?? 0,
      };
    });
  },
);

export const getPublicAnnouncements = createServerFn({ method: "GET" }).handler(async () => {
  const { createPublicServerClient } = await import("@/lib/supabase-public.server");
  const supabase = createPublicServerClient();
  const { data } = await supabase
    .from("announcements")
    .select("*")
    .eq("published", true)
    .order("pinned", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(30);

  const rows: AnnouncementItem[] = (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    imageUrl: r.image_url,
    linkUrl: r.link_url,
    linkLabel: r.link_label,
    studentName: r.student_name,
    badge: r.badge,
    pinned: r.pinned,
    published: r.published,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  }));

  return {
    ads: rows.filter((r) => r.kind === "ad"),
    achievements: rows.filter((r) => r.kind === "achievement"),
    news: rows.filter((r) => r.kind === "news"),
  };
});

export const getHomeStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<HomeStats> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.rpc("get_public_catalog_stats");
    const rpc = (data ?? {}) as PublicStatsRpc;
    return {
      questions: Number(rpc.totalQuestions ?? 0),
      students: Number(rpc.totalStudents ?? 0),
      exams: Number(rpc.totalExams ?? 0),
      attempts: Number(rpc.totalAttempts ?? 0),
    };
  },
);

export const getPublishedExams = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublishedExam[]> => {
    const { createPublicServerClient } = await import("@/lib/supabase-public.server");
    const supabase = createPublicServerClient();
    const [examsRes, tracksRes, eqRes] = await Promise.all([
      supabase
        .from("exams")
        .select("*")
        .eq("published", true)
        .is("supervisor_id", null)
        .order("id", { ascending: true }),
      supabase.from("tracks").select("*").order("sort_order", { ascending: true }),
      supabase.from("exam_questions").select("exam_id"),
    ]);

    const trackMap = new Map((tracksRes.data ?? []).map((t) => [t.id, t]));
    const countMap = new Map<number, number>();
    for (const r of eqRes.data ?? []) {
      countMap.set(r.exam_id, (countMap.get(r.exam_id) ?? 0) + 1);
    }

    const out: (PublishedExam & { trackSort: number })[] = [];
    for (const e of examsRes.data ?? []) {
      const t = trackMap.get(e.track_id);
      if (!t) continue;
      out.push({
        id: e.id,
        title: e.title,
        description: e.description,
        trackId: e.track_id,
        trackName: t.short_name,
        trackSlug: t.slug,
        trackIcon: t.icon,
        durationMinutes: e.duration_minutes,
        passPercent: e.pass_percent,
        qCount: countMap.get(e.id) ?? 0,
        trackSort: t.sort_order,
      });
    }
    out.sort((a, b) => a.trackSort - b.trackSort || a.id - b.id);
    return out.map(({ trackSort: _s, ...rest }) => rest);
  },
);

export const getPublicExamDetail = createServerFn({ method: "GET" })
  .inputValidator((input: { examId: number }) => input)
  .handler(async ({ data }) => {
    const { createPublicServerClient } = await import("@/lib/supabase-public.server");
    const supabase = createPublicServerClient();
    const { data: exam } = await supabase
      .from("exams")
      .select("*")
      .eq("id", data.examId)
      .eq("published", true)
      .is("supervisor_id", null)
      .maybeSingle();
    if (!exam) return null;

    const [trackRes, countRes] = await Promise.all([
      supabase.from("tracks").select("*").eq("id", exam.track_id).maybeSingle(),
      supabase
        .from("exam_questions")
        .select("question_id", { count: "exact", head: true })
        .eq("exam_id", exam.id),
    ]);
    if (!trackRes.data) return null;
    return {
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        trackId: exam.track_id,
        durationMinutes: exam.duration_minutes,
        passPercent: exam.pass_percent,
        shuffleQuestions: exam.shuffle_questions,
        shuffleOptions: exam.shuffle_options,
        published: exam.published,
      },
      trackName: trackRes.data.name,
      trackIcon: trackRes.data.icon,
      qCount: countRes.count ?? 0,
    };
  });
