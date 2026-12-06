import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import type { AttemptSnapshotItem } from "@/lib/types";

const GRACE_MS = 10_000;
const SUBMIT_GRACE_MS = 15_000;

export const getDashboardData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getPerformanceServer } = await import("@/lib/attempts.server");
    const [perf, recentRes] = await Promise.all([
      getPerformanceServer(context.supabase, context.userId),
      context.supabase
        .from("attempts")
        .select("*")
        .eq("user_id", context.userId)
        .order("id", { ascending: false })
        .limit(15),
    ]);
    return {
      perf,
      recent: (recentRes.data ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        mode: a.mode,
        status: a.status,
        startedAt: a.started_at,
        deadlineAt: a.deadline_at,
        submittedAt: a.submitted_at,
        scorePercent: a.score_percent,
        correct: a.correct,
        total: a.total,
      })),
    };
  });

export const getMyExamAttempts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { examId: number }) => input)
  .handler(async ({ data, context }) => {
    const { data: rows } = await context.supabase
      .from("attempts")
      .select("id, status, score_percent, started_at, deadline_at")
      .eq("user_id", context.userId)
      .eq("exam_id", data.examId)
      .order("id", { ascending: false })
      .limit(8);
    return (rows ?? []).map((a) => ({
      id: a.id,
      status: a.status,
      scorePercent: a.score_percent,
      startedAt: a.started_at,
      deadlineAt: a.deadline_at,
    }));
  });

export const startExamAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { examId: number }) => input)
  .handler(async ({ data, context }) => {
    const { createExamAttemptServer } = await import("@/lib/attempts.server");
    return createExamAttemptServer(context.supabase, context.userId, data.examId);
  });

export const startPracticeAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      sectionIds: number[];
      difficulty: string;
      count: number;
      timed: boolean;
      instant: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { createPracticeAttemptServer } = await import("@/lib/attempts.server");
    return createPracticeAttemptServer(context.supabase, context.userId, {
      sectionIds: data.sectionIds,
      difficulty: data.difficulty,
      count: Math.min(Math.max(Number(data.count) || 10, 5), 100),
      timed: Boolean(data.timed),
      instant: Boolean(data.instant),
    });
  });

export const loadAttemptRunner = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { attemptId: number }) => input)
  .handler(async ({ data, context }) => {
    const { gradeAttemptServer, loadRunnerQuestionsServer, parseAnswers, parseFlags } =
      await import("@/lib/attempts.server");

    const { data: att } = await context.supabase
      .from("attempts")
      .select("*")
      .eq("id", data.attemptId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!att) return { state: "not_found" as const };
    if (att.status === "submitted") return { state: "submitted" as const, attemptId: att.id };

    let remaining: number | null = null;
    if (att.deadline_at) {
      remaining = Math.floor((new Date(att.deadline_at).getTime() - Date.now()) / 1000);
      if (remaining <= 0) {
        await gradeAttemptServer(context.supabase, att.id, context.userId);
        return { state: "submitted" as const, attemptId: att.id };
      }
    }

    const { questions, reveals } = await loadRunnerQuestionsServer(context.supabase, att);
    return {
      state: "ready" as const,
      attemptId: att.id,
      title: att.title,
      mode: att.mode,
      instant: att.instant_feedback,
      remainingSeconds: remaining,
      questions,
      initialAnswers: parseAnswers(att.answers),
      initialFlags: parseFlags(att.flags),
      initialReveals: reveals,
    };
  });

export const saveAttemptAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      attemptId: number;
      questionId: number;
      answer?: number | null;
      hasAnswer?: boolean;
      flagged?: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { parseAnswers, parseFlags, parseSnapshot } = await import("@/lib/attempts.server");
    const { data: att } = await context.supabase
      .from("attempts")
      .select("*")
      .eq("id", data.attemptId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!att) return { ok: false, error: "المحاولة غير موجودة" };
    if (att.status !== "in_progress") {
      return { ok: false, error: "تم تسليم الاختبار", submitted: true };
    }
    if (att.deadline_at && Date.now() > new Date(att.deadline_at).getTime() + GRACE_MS) {
      return { ok: false, error: "انتهى وقت الاختبار", expired: true };
    }

    const snapList = parseSnapshot(att.questions);
    const snap = snapList.find((q) => q.id === data.questionId);
    if (!snap) return { ok: false, error: "سؤال غير صالح" };

    const answers = parseAnswers(att.answers);
    const flags = new Set(parseFlags(att.flags));
    let reveal: { correct: boolean; correctIndex: number; explanation: string | null } | undefined;
    const key = String(data.questionId);

    if (data.hasAnswer) {
      const already = answers[key] !== undefined;
      if (att.instant_feedback && already) {
        const { data: q } = await context.supabase
          .from("questions")
          .select("correct_index, explanation")
          .eq("id", data.questionId)
          .maybeSingle();
        return {
          ok: true,
          locked: true,
          reveal: q
            ? {
                correct: answers[key] === q.correct_index,
                correctIndex: q.correct_index,
                explanation: q.explanation,
              }
            : undefined,
        };
      }
      if (data.answer === null || data.answer === undefined) {
        delete answers[key];
      } else {
        if (!Number.isInteger(data.answer) || !snap.order.includes(data.answer)) {
          return { ok: false, error: "إجابة غير صالحة" };
        }
        answers[key] = data.answer;
        if (att.instant_feedback) {
          const { data: q } = await context.supabase
            .from("questions")
            .select("correct_index, explanation")
            .eq("id", data.questionId)
            .maybeSingle();
          if (q) {
            reveal = {
              correct: q.correct_index === data.answer,
              correctIndex: q.correct_index,
              explanation: q.explanation,
            };
          }
        }
      }
    }

    if (typeof data.flagged === "boolean") {
      if (data.flagged) flags.add(data.questionId);
      else flags.delete(data.questionId);
    }

    await context.supabase
      .from("attempts")
      .update({
        answers: answers as unknown as NonNullable<Json>,
        flags: [...flags] as unknown as NonNullable<Json>,
      })
      .eq("id", data.attemptId)
      .eq("user_id", context.userId);

    return { ok: true, reveal };
  });

export const submitAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { attemptId: number; answers?: Record<string, number>; flags?: number[] }) => input,
  )
  .handler(async ({ data, context }) => {
    const { gradeAttemptServer, parseAnswers, parseFlags, parseSnapshot } = await import(
      "@/lib/attempts.server"
    );
    const { data: att } = await context.supabase
      .from("attempts")
      .select("*")
      .eq("id", data.attemptId)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!att) return { ok: false, error: "المحاولة غير موجودة" };

    if (att.status === "in_progress") {
      const withinTime =
        !att.deadline_at || Date.now() <= new Date(att.deadline_at).getTime() + SUBMIT_GRACE_MS;
      if (withinTime && data.answers && typeof data.answers === "object") {
        const snapList = parseSnapshot(att.questions);
        const merged = { ...parseAnswers(att.answers) };
        for (const snap of snapList) {
          const k = String(snap.id);
          const v = data.answers[k];
          if (typeof v !== "number" || !snap.order.includes(v)) continue;
          if (att.instant_feedback && merged[k] !== undefined) continue;
          merged[k] = v;
        }
        const nextFlags = Array.isArray(data.flags)
          ? data.flags.filter((f) => snapList.some((q) => q.id === f))
          : parseFlags(att.flags);
        await context.supabase
          .from("attempts")
          .update({
            answers: merged as unknown as NonNullable<Json>,
            flags: nextFlags as unknown as NonNullable<Json>,
          })
          .eq("id", data.attemptId)
          .eq("user_id", context.userId);
      }
    }

    const graded = await gradeAttemptServer(context.supabase, data.attemptId, context.userId);
    if (!graded) return { ok: false, error: "تعذر التسليم" };
    return { ok: true, attemptId: data.attemptId };
  });

export const getAttemptResult = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { attemptId: number }) => input)
  .handler(async ({ data, context }) => {
    const { parseAnswers, parseFlags, parseOptions, parseSnapshot } = await import(
      "@/lib/attempts.server"
    );
    const { data: att } = await context.supabase
      .from("attempts")
      .select("*")
      .eq("id", data.attemptId)
      .maybeSingle();

    if (!att) return { state: "not_found" as const };
    const isOwner = att.user_id === context.userId;
    if (att.status === "in_progress") {
      return isOwner
        ? { state: "in_progress" as const, attemptId: att.id }
        : { state: "not_found" as const };
    }

    const snapList: AttemptSnapshotItem[] = parseSnapshot(att.questions);
    const answers = parseAnswers(att.answers);
    const flags = parseFlags(att.flags);
    const ids = snapList.map((q) => q.id);

    const [qRes, secRes, trackRes] = await Promise.all([
      ids.length ? context.supabase.from("questions").select("*").in("id", ids) : Promise.resolve({ data: [] }),
      context.supabase.from("sections").select("*"),
      context.supabase.from("tracks").select("*"),
    ]);
    const qMap = new Map((qRes.data ?? []).map((q) => [q.id, q]));
    const secMap = new Map((secRes.data ?? []).map((s) => [s.id, s]));
    const trackMap = new Map((trackRes.data ?? []).map((t) => [t.id, t]));

    const items = snapList
      .map((snap, idx) => {
        const q = qMap.get(snap.id);
        if (!q) return null;
        const sec = secMap.get(q.section_id);
        const tr = sec ? trackMap.get(sec.track_id) : undefined;
        const chosen = answers[String(snap.id)];
        const status: "correct" | "wrong" | "skipped" =
          chosen === undefined ? "skipped" : chosen === q.correct_index ? "correct" : "wrong";
        return {
          idx,
          snap,
          chosen,
          status,
          flagged: flags.includes(snap.id),
          sectionId: sec?.id ?? 0,
          sectionName: sec?.name ?? "",
          trackSlug: tr?.slug ?? "",
          scoreScale: tr?.score_scale ?? "percent",
          question: {
            id: q.id,
            text: q.text,
            passage: q.passage,
            options: parseOptions(q.options),
            correctIndex: q.correct_index,
            explanation: q.explanation,
            difficulty: q.difficulty,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      state: "ready" as const,
      attempt: {
        id: att.id,
        title: att.title,
        mode: att.mode,
        examId: att.exam_id,
        passPercent: att.pass_percent,
        submittedAt: att.submitted_at,
        correct: att.correct,
        total: att.total,
        scorePercent: att.score_percent,
        timeSpentSeconds: att.time_spent_seconds,
      },
      items,
    };
  });

export const getQuestionBank = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      sectionId?: number;
      trackSlug?: string;
      difficulty?: string;
      q?: string;
      page?: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { parseOptions } = await import("@/lib/attempts.server");
    const PAGE_SIZE = 15;
    const page = Math.max(1, Number(data.page) || 1);

    const [secRes, trackRes] = await Promise.all([
      context.supabase.from("sections").select("*").order("sort_order", { ascending: true }),
      context.supabase.from("tracks").select("*").order("sort_order", { ascending: true }),
    ]);
    const sections = secRes.data ?? [];
    const tracks = trackRes.data ?? [];
    const secMap = new Map(sections.map((s) => [s.id, s]));
    const trackMap = new Map(tracks.map((t) => [t.id, t]));

    let query = context.supabase
      .from("questions")
      .select("*", { count: "exact" })
      .eq("active", true);

    if (data.sectionId) {
      query = query.eq("section_id", data.sectionId);
    } else if (data.trackSlug) {
      const tr = tracks.find((t) => t.slug === data.trackSlug);
      const secIds = tr ? sections.filter((s) => s.track_id === tr.id).map((s) => s.id) : [-1];
      query = query.in("section_id", secIds.length ? secIds : [-1]);
    }

    if (data.difficulty && ["easy", "medium", "hard"].includes(data.difficulty)) {
      query = query.eq("difficulty", data.difficulty);
    }
    if (data.q?.trim()) {
      const cleaned = data.q.trim().slice(0, 100).replace(/[%_,]/g, "");
      if (cleaned) {
        query = query.or(`text.ilike.%${cleaned}%,passage.ilike.%${cleaned}%`);
      }
    }

    const from = (page - 1) * PAGE_SIZE;
    const { data: qRows, count } = await query
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    const total = count ?? 0;
    const rows = (qRows ?? []).map((q) => {
      const sec = secMap.get(q.section_id);
      const tr = sec ? trackMap.get(sec.track_id) : undefined;
      return {
        id: q.id,
        text: q.text,
        passage: q.passage,
        options: parseOptions(q.options),
        correctIndex: q.correct_index,
        explanation: q.explanation,
        difficulty: q.difficulty,
        sectionName: sec?.name ?? "",
        trackName: tr?.short_name ?? "",
      };
    });

    return {
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      rows,
    };
  });