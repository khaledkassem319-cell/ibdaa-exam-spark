import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { predictScore, shuffleArr } from "@/lib/format";
import type {
  AttemptSnapshotItem,
  Reveal,
  RunnerQuestion,
  SectionPerformance,
  TrackPerformance,
} from "@/lib/types";

type Client = SupabaseClient<Database>;
type AttemptRow = Database["public"]["Tables"]["attempts"]["Row"];

const DIFF_WEIGHT: Record<string, number> = { easy: 1, medium: 1.5, hard: 2 };

export function parseSnapshot(raw: unknown): AttemptSnapshotItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is AttemptSnapshotItem =>
      x != null &&
      typeof x === "object" &&
      typeof (x as { id?: unknown }).id === "number" &&
      Array.isArray((x as { order?: unknown }).order),
  );
}

export function parseAnswers(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "number") out[k] = v;
  }
  return out;
}

export function parseFlags(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is number => typeof x === "number");
}

export function parseOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x));
}

export async function buildSnapshot(
  supabase: Client,
  questionIds: number[],
  shuffleQs: boolean,
  shuffleOpts: boolean,
): Promise<AttemptSnapshotItem[]> {
  if (questionIds.length === 0) return [];
  const { data: rows } = await supabase
    .from("questions")
    .select("id, options, keep_order")
    .in("id", questionIds);
  const map = new Map((rows ?? []).map((r) => [r.id, r]));
  let ids = questionIds.filter((id) => map.has(id));
  if (shuffleQs) ids = shuffleArr(ids);
  return ids.map((id) => {
    const r = map.get(id)!;
    const opts = parseOptions(r.options);
    const idx = opts.map((_, i) => i);
    return { id, order: shuffleOpts && !r.keep_order ? shuffleArr(idx) : idx };
  });
}

export async function gradeAttemptServer(
  supabase: Client,
  attemptId: number,
  userId: string,
): Promise<AttemptRow | null> {
  const { data: att } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!att) return null;
  if (att.status === "submitted") return att;

  const snap = parseSnapshot(att.questions);
  const answers = parseAnswers(att.answers);
  const ids = snap.map((q) => q.id);

  const { data: qRows } = ids.length
    ? await supabase.from("questions").select("id, correct_index").in("id", ids)
    : { data: [] };
  const key = new Map((qRows ?? []).map((r) => [r.id, r.correct_index]));

  let correct = 0;
  for (const q of snap) {
    const a = answers[String(q.id)];
    if (a !== undefined && key.get(q.id) === a) correct++;
  }
  const total = snap.length;
  const now = new Date();
  const deadline = att.deadline_at ? new Date(att.deadline_at) : null;
  const started = new Date(att.started_at);
  const end = deadline && now.getTime() > deadline.getTime() ? deadline : now;
  const spent = Math.max(0, Math.round((end.getTime() - started.getTime()) / 1000));

  const { data: updated } = await supabase
    .from("attempts")
    .update({
      status: "submitted",
      submitted_at: now.toISOString(),
      correct,
      total,
      score_percent: total ? Math.round((correct / total) * 1000) / 10 : 0,
      time_spent_seconds: spent,
    })
    .eq("id", attemptId)
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .select("*")
    .maybeSingle();

  if (updated) return updated;
  const { data: again } = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .maybeSingle();
  return again ?? null;
}

export async function createExamAttemptServer(
  supabase: Client,
  userId: string,
  examId: number,
): Promise<{ id: number } | { error: string; status: number }> {
  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .maybeSingle();
  if (!exam || !exam.published) return { error: "الاختبار غير متاح", status: 404 };

  const { data: existingList } = await supabase
    .from("attempts")
    .select("*")
    .eq("user_id", userId)
    .eq("exam_id", examId)
    .eq("status", "in_progress")
    .order("id", { ascending: false })
    .limit(1);

  const existing = existingList?.[0];
  if (existing) {
    const dl = existing.deadline_at ? new Date(existing.deadline_at) : null;
    if (!dl || dl.getTime() > Date.now()) return { id: existing.id };
    await gradeAttemptServer(supabase, existing.id, userId);
  }

  const { data: eqRows } = await supabase
    .from("exam_questions")
    .select("question_id, position")
    .eq("exam_id", examId)
    .order("position", { ascending: true });

  const qIds = (eqRows ?? []).map((r) => r.question_id);
  const { data: activeQs } = qIds.length
    ? await supabase.from("questions").select("id").in("id", qIds).eq("active", true)
    : { data: [] };
  const activeSet = new Set((activeQs ?? []).map((q) => q.id));
  const orderedActiveIds = qIds.filter((id) => activeSet.has(id));

  const snapshot = await buildSnapshot(
    supabase,
    orderedActiveIds,
    exam.shuffle_questions,
    exam.shuffle_options,
  );
  if (snapshot.length === 0) return { error: "لا توجد أسئلة في هذا الاختبار بعد", status: 400 };

  const now = Date.now();
  const { data: created, error } = await supabase
    .from("attempts")
    .insert({
      user_id: userId,
      exam_id: examId,
      track_id: exam.track_id,
      mode: "exam",
      title: exam.title,
      instant_feedback: false,
      pass_percent: exam.pass_percent,
      questions: snapshot as unknown as Database["public"]["Tables"]["attempts"]["Insert"]["questions"],
      started_at: new Date(now).toISOString(),
      deadline_at: new Date(now + exam.duration_minutes * 60_000).toISOString(),
      total: snapshot.length,
    })
    .select("id")
    .single();

  if (error || !created) return { error: "تعذر إنشاء الاختبار", status: 500 };
  return { id: created.id };
}

export interface PracticeParams {
  sectionIds: number[];
  difficulty: string;
  count: number;
  timed: boolean;
  instant: boolean;
}

export async function createPracticeAttemptServer(
  supabase: Client,
  userId: string,
  p: PracticeParams,
): Promise<{ id: number } | { error: string; status: number }> {
  if (p.sectionIds.length === 0) return { error: "اختر قسماً واحداً على الأقل", status: 400 };

  const [secRes, trackRes] = await Promise.all([
    supabase.from("sections").select("id, name, track_id").in("id", p.sectionIds),
    supabase.from("tracks").select("id, short_name"),
  ]);
  const secRows = secRes.data ?? [];
  if (secRows.length === 0) return { error: "الأقسام غير موجودة", status: 400 };
  const trackMap = new Map((trackRes.data ?? []).map((t) => [t.id, t.short_name]));

  let qQuery = supabase
    .from("questions")
    .select("id")
    .in(
      "section_id",
      secRows.map((s) => s.id),
    )
    .eq("active", true);

  if (["easy", "medium", "hard"].includes(p.difficulty)) {
    qQuery = qQuery.eq("difficulty", p.difficulty);
  }
  const { data: qRows } = await qQuery;
  const pool = shuffleArr((qRows ?? []).map((r) => r.id)).slice(
    0,
    Math.min(Math.max(p.count, 1), 100),
  );
  if (pool.length === 0) return { error: "لا توجد أسئلة مطابقة للخيارات المحددة", status: 400 };

  const snapshot = await buildSnapshot(supabase, pool, false, true);
  const trackNames = [...new Set(secRows.map((s) => trackMap.get(s.track_id) ?? ""))].filter(
    Boolean,
  );
  const title =
    trackNames.length === 1
      ? secRows.length <= 2
        ? `تدريب ${trackNames[0]} — ${secRows.map((s) => s.name).join(" + ")}`
        : `تدريب ${trackNames[0]} — أقسام متعددة`
      : "تدريب مخصص — أقسام متعددة";

  const now = Date.now();
  const minutes = Math.max(5, Math.ceil(snapshot.length * 1.25));
  const { data: created, error } = await supabase
    .from("attempts")
    .insert({
      user_id: userId,
      track_id: secRows[0]!.track_id,
      mode: "practice",
      title,
      instant_feedback: p.instant,
      questions: snapshot as unknown as Database["public"]["Tables"]["attempts"]["Insert"]["questions"],
      started_at: new Date(now).toISOString(),
      deadline_at: p.timed ? new Date(now + minutes * 60_000).toISOString() : null,
      total: snapshot.length,
    })
    .select("id")
    .single();

  if (error || !created) return { error: "تعذر إنشاء التدريب", status: 500 };
  return { id: created.id };
}

export async function loadRunnerQuestionsServer(
  supabase: Client,
  att: AttemptRow,
): Promise<{ questions: RunnerQuestion[]; reveals: Record<string, Reveal> }> {
  const snapList = parseSnapshot(att.questions);
  const answers = parseAnswers(att.answers);
  const ids = snapList.map((q) => q.id);

  const [qRes, secRes] = await Promise.all([
    ids.length
      ? supabase
          .from("questions")
          .select("id, text, passage, options, difficulty, correct_index, explanation, section_id")
          .in("id", ids)
      : Promise.resolve({ data: [] }),
    supabase.from("sections").select("id, name"),
  ]);

  const secMap = new Map((secRes.data ?? []).map((s) => [s.id, s.name]));
  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const out: RunnerQuestion[] = [];
  const reveals: Record<string, Reveal> = {};

  for (const snap of snapList) {
    const r = qMap.get(snap.id);
    if (!r) continue;
    const opts = parseOptions(r.options);
    out.push({
      id: r.id,
      text: r.text,
      passage: r.passage,
      section: secMap.get(r.section_id) ?? "",
      difficulty: r.difficulty,
      options: snap.order.map((i) => ({ i, t: opts[i] ?? "" })),
    });
    if (att.instant_feedback && answers[String(r.id)] !== undefined) {
      reveals[String(r.id)] = { correctIndex: r.correct_index, explanation: r.explanation };
    }
  }
  return { questions: out, reveals };
}

export async function getPerformanceServer(supabase: Client, userId: string) {
  const { data: attsData } = await supabase
    .from("attempts")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false })
    .limit(40);

  const atts = attsData ?? [];
  const qids = [...new Set(atts.flatMap((a) => parseSnapshot(a.questions).map((q) => q.id)))];
  const [qRes, secRes, trackRes] = await Promise.all([
    qids.length
      ? supabase.from("questions").select("id, section_id, correct_index, difficulty").in("id", qids)
      : Promise.resolve({ data: [] }),
    supabase.from("sections").select("*"),
    supabase.from("tracks").select("*"),
  ]);

  const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
  const secMap = new Map((secRes.data ?? []).map((s) => [s.id, s]));
  const trackMap = new Map((trackRes.data ?? []).map((t) => [t.id, t]));

  const secAgg = new Map<number, { presented: number; correct: number }>();
  const trkAgg = new Map<number, { presented: number; correct: number; wNum: number; wDen: number }>();

  atts.forEach((a, idx) => {
    const recency = 1 / (1 + idx * 0.25);
    const snap = parseSnapshot(a.questions);
    const answers = parseAnswers(a.answers);
    for (const sq of snap) {
      const q = qMap.get(sq.id);
      if (!q) continue;
      const sec = secMap.get(q.section_id);
      if (!sec) continue;
      const ok = answers[String(sq.id)] === q.correct_index ? 1 : 0;
      const s = secAgg.get(sec.id) ?? { presented: 0, correct: 0 };
      s.presented++;
      s.correct += ok;
      secAgg.set(sec.id, s);

      const t = trkAgg.get(sec.track_id) ?? { presented: 0, correct: 0, wNum: 0, wDen: 0 };
      const w = recency * (DIFF_WEIGHT[q.difficulty] ?? 1.5);
      t.presented++;
      t.correct += ok;
      t.wNum += w * ok;
      t.wDen += w;
      trkAgg.set(sec.track_id, t);
    }
  });

  const perTrack: TrackPerformance[] = [];
  for (const [trackId, t] of trkAgg) {
    const tr = trackMap.get(trackId);
    if (!tr || t.presented === 0) continue;
    const weighted = t.wDen ? t.wNum / t.wDen : 0;
    perTrack.push({
      trackId,
      slug: tr.slug,
      name: tr.name,
      shortName: tr.short_name,
      icon: tr.icon,
      scoreScale: tr.score_scale,
      presented: t.presented,
      correct: t.correct,
      accuracy: t.correct / t.presented,
      weighted,
      predicted: predictScore(weighted, tr.score_scale),
      confidence: t.presented < 20 ? "low" : t.presented < 60 ? "medium" : "high",
    });
  }
  perTrack.sort((a, b) => a.trackId - b.trackId);

  const perSection: SectionPerformance[] = [];
  for (const [sectionId, s] of secAgg) {
    const sec = secMap.get(sectionId);
    if (!sec) continue;
    const tr = trackMap.get(sec.track_id);
    perSection.push({
      sectionId,
      name: sec.name,
      trackSlug: tr?.slug ?? "",
      trackShort: tr?.short_name ?? "",
      presented: s.presented,
      correct: s.correct,
      accuracy: s.correct / s.presented,
    });
  }
  perSection.sort((a, b) => a.accuracy - b.accuracy);

  const totalPresented = atts.reduce((a, x) => a + x.total, 0);
  const totalCorrect = atts.reduce((a, x) => a + x.correct, 0);
  const avgScore = atts.length ? atts.reduce((a, x) => a + x.score_percent, 0) / atts.length : 0;

  return {
    attemptCount: atts.length,
    avgScore,
    totalPresented,
    totalCorrect,
    perTrack,
    perSection,
  };
}