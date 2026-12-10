import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { shuffleArr } from "@/lib/format";
import type { StudentExamItem } from "@/lib/supervisor-types";

const DIFFS = ["easy", "medium", "hard"];
type Client = SupabaseClient<Database>;

async function assertSupervisor(supabase: Client, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "supervisor" });
  if (!data) throw new Error("Forbidden: Supervisor access required");
}

async function assertOwnStudent(supabase: Client, supervisorId: string, studentId: string) {
  const { data } = await supabase.rpc("is_supervisor_student", {
    _supervisor_id: supervisorId,
    _student_id: studentId,
  });
  if (!data) throw new Error("Forbidden: Student is not assigned to this supervisor");
}

function mapExams(
  exams: Database["public"]["Tables"]["exams"]["Row"][],
  tracks: Database["public"]["Tables"]["tracks"]["Row"][],
  questionRows: { exam_id: number }[],
  supervisorNames = new Map<string, string>(),
): StudentExamItem[] {
  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const countMap = new Map<number, number>();
  for (const row of questionRows) countMap.set(row.exam_id, (countMap.get(row.exam_id) ?? 0) + 1);
  return exams.flatMap((e) => {
    const track = trackMap.get(e.track_id);
    if (!track) return [];
    return [
      {
        id: e.id,
        title: e.title,
        description: e.description,
        trackId: e.track_id,
        trackName: track.short_name,
        trackSlug: track.slug,
        trackIcon: track.icon,
        durationMinutes: e.duration_minutes,
        passPercent: e.pass_percent,
        qCount: countMap.get(e.id) ?? 0,
        ...(e.supervisor_id
          ? { supervisorName: supervisorNames.get(e.supervisor_id) ?? "مشرف المادة" }
          : {}),
      },
    ];
  });
}

export const getSupervisorStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const { data: assignments } = await context.supabase
      .from("supervisor_students")
      .select("student_id")
      .eq("supervisor_id", context.userId);
    const ids = (assignments ?? []).map((a) => a.student_id);
    if (!ids.length) return [];
    const [profilesRes, attemptsRes, examsRes, meetingsRes] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("id, name, email, grade, active, banned")
        .in("id", ids),
      context.supabase
        .from("attempts")
        .select("user_id, score_percent, submitted_at")
        .in("user_id", ids)
        .eq("status", "submitted"),
      context.supabase
        .from("exams")
        .select("id", { count: "exact", head: true })
        .eq("supervisor_id", context.userId),
      context.supabase
        .from("zoom_meetings")
        .select("id", { count: "exact", head: true })
        .eq("supervisor_id", context.userId),
    ]);
    const stats = new Map<string, { count: number; sum: number; last: string | null }>();
    for (const a of attemptsRes.data ?? []) {
      if (!a.user_id) continue;
      const current = stats.get(a.user_id) ?? { count: 0, sum: 0, last: null };
      current.count += 1;
      current.sum += a.score_percent;
      if (a.submitted_at && (!current.last || a.submitted_at > current.last))
        current.last = a.submitted_at;
      stats.set(a.user_id, current);
    }
    return (profilesRes.data ?? [])
      .map((p) => {
        const s = stats.get(p.id);
        return {
          id: p.id,
          name: p.name,
          email: p.email,
          grade: p.grade,
          status: p.banned ? "محظور" : p.active ? "مفعّل" : "معلّق",
          attempts: s?.count ?? 0,
          average: s?.count ? s.sum / s.count : 0,
          lastActivity: s?.last ?? null,
          examsCount: examsRes.count ?? 0,
          meetingsCount: meetingsRes.count ?? 0,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "ar"));
  });

export const getSupervisorStudentReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { studentId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    await assertOwnStudent(context.supabase, context.userId, data.studentId);
    const { getPerformanceServer } = await import("@/lib/attempts.server");
    const [profileRes, perf, attemptsRes, supervisorRes] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("id, name, email, grade")
        .eq("id", data.studentId)
        .maybeSingle(),
      getPerformanceServer(context.supabase, data.studentId),
      context.supabase
        .from("attempts")
        .select("id, title, score_percent, correct, total, submitted_at, mode")
        .eq("user_id", data.studentId)
        .eq("status", "submitted")
        .order("submitted_at", { ascending: false })
        .limit(20),
      context.supabase.from("profiles").select("name").eq("id", context.userId).maybeSingle(),
    ]);
    if (!profileRes.data) return null;
    const strengths = [...perf.perSection]
      .filter((s) => s.accuracy >= 0.75)
      .sort((a, b) => b.accuracy - a.accuracy)
      .slice(0, 6);
    const weaknesses = [...perf.perSection]
      .filter((s) => s.accuracy < 0.7)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 6);
    return {
      student: profileRes.data,
      supervisorName: supervisorRes.data?.name ?? "مشرف المادة",
      generatedAt: new Date().toISOString(),
      perf,
      strengths,
      weaknesses,
      recommendations: weaknesses.map(
        (s) => `مراجعة مهارة ${s.name} في ${s.trackShort} وحل تدريب مخصص لها.`,
      ),
      attempts: (attemptsRes.data ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        mode: a.mode,
        scorePercent: a.score_percent,
        correct: a.correct,
        total: a.total,
        submittedAt: a.submitted_at,
      })),
    };
  });

export const getSupervisorExams = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const [examsRes, tracksRes, questionsRes, attemptsRes] = await Promise.all([
      context.supabase
        .from("exams")
        .select("*")
        .eq("supervisor_id", context.userId)
        .order("id", { ascending: false }),
      context.supabase.from("tracks").select("*"),
      context.supabase.from("exam_questions").select("exam_id"),
      context.supabase.from("attempts").select("exam_id").eq("status", "submitted"),
    ]);
    const exams = examsRes.data ?? [];
    const examIds = new Set(exams.map((e) => e.id));
    const attemptCounts = new Map<number, number>();
    for (const a of attemptsRes.data ?? []) {
      if (a.exam_id && examIds.has(a.exam_id))
        attemptCounts.set(a.exam_id, (attemptCounts.get(a.exam_id) ?? 0) + 1);
    }
    return mapExams(
      exams,
      tracksRes.data ?? [],
      (questionsRes.data ?? []).filter((q) => examIds.has(q.exam_id)),
    ).map((exam) => ({
      ...exam,
      published: exams.find((e) => e.id === exam.id)?.published ?? false,
      attempts: attemptCounts.get(exam.id) ?? 0,
    }));
  });

export const saveSupervisorExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      title: string;
      description: string;
      trackId: number;
      durationMinutes: number;
      passPercent: number;
      shuffleQuestions: boolean;
      shuffleOptions: boolean;
      published: boolean;
      difficulty: string;
      sectionCounts: Record<string, number>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const title = data.title.trim();
    if (title.length < 3) return { ok: false, error: "عنوان الاختبار مطلوب" };
    if (!data.trackId) return { ok: false, error: "اختر المسار" };
    const { data: trackSections } = await context.supabase
      .from("sections")
      .select("id")
      .eq("track_id", data.trackId);
    const allowedSections = new Set((trackSections ?? []).map((s) => s.id));
    const picked: number[] = [];
    for (const [sectionKey, rawCount] of Object.entries(data.sectionCounts)) {
      const sectionId = Number(sectionKey);
      const count = Math.min(Math.max(Math.trunc(Number(rawCount) || 0), 0), 100);
      if (!allowedSections.has(sectionId) || count <= 0) continue;
      let query = context.supabase
        .from("questions")
        .select("id")
        .eq("section_id", sectionId)
        .eq("active", true);
      if (DIFFS.includes(data.difficulty)) query = query.eq("difficulty", data.difficulty);
      const { data: questions } = await query;
      picked.push(...shuffleArr((questions ?? []).map((q) => q.id)).slice(0, count));
    }
    const questionIds = [...new Set(picked)];
    if (!questionIds.length)
      return { ok: false, error: "اختر عدداً من الأسئلة في قسم واحد على الأقل" };
    const { data: created, error } = await context.supabase
      .from("exams")
      .insert({
        title,
        description: data.description.trim(),
        track_id: data.trackId,
        duration_minutes: Math.min(Math.max(Math.trunc(data.durationMinutes) || 30, 1), 360),
        pass_percent: Math.min(Math.max(Math.trunc(data.passPercent) || 60, 1), 100),
        shuffle_questions: data.shuffleQuestions,
        shuffle_options: data.shuffleOptions,
        published: data.published,
        supervisor_id: context.userId,
      })
      .select("id")
      .single();
    if (error || !created) return { ok: false, error: "تعذر إنشاء الاختبار" };
    const { error: linkError } = await context.supabase
      .from("exam_questions")
      .insert(
        questionIds.map((questionId, position) => ({
          exam_id: created.id,
          question_id: questionId,
          position,
        })),
      );
    if (linkError) {
      await context.supabase.from("exams").delete().eq("id", created.id);
      return { ok: false, error: "تعذر ربط الأسئلة بالاختبار" };
    }
    return { ok: true, id: created.id };
  });

export const toggleSupervisorExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number; published: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("exams")
      .update({ published: !data.published })
      .eq("id", data.id)
      .eq("supervisor_id", context.userId);
    if (error) return { ok: false, error: "تعذر تحديث حالة الاختبار" };
    return { ok: true };
  });

export const deleteSupervisorExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("exams")
      .delete()
      .eq("id", data.id)
      .eq("supervisor_id", context.userId);
    if (error) return { ok: false, error: "تعذر حذف الاختبار" };
    return { ok: true };
  });

function validZoomUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      (host === "zoom.us" ||
        host.endsWith(".zoom.us") ||
        host === "zoom.com" ||
        host.endsWith(".zoom.com"))
    );
  } catch {
    return false;
  }
}

export const getSupervisorZoomMeetings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const [meetingsRes, recipientsRes] = await Promise.all([
      context.supabase
        .from("zoom_meetings")
        .select("*")
        .eq("supervisor_id", context.userId)
        .order("created_at", { ascending: false }),
      context.supabase.from("zoom_meeting_recipients").select("meeting_id, student_id"),
    ]);
    const counts = new Map<string, number>();
    for (const r of recipientsRes.data ?? [])
      counts.set(r.meeting_id, (counts.get(r.meeting_id) ?? 0) + 1);
    return (meetingsRes.data ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      url: m.url,
      description: m.description,
      startsAt: m.starts_at,
      notifyAt: m.notify_at,
      recipients: counts.get(m.id) ?? 0,
      notificationPending: new Date(m.notify_at).getTime() > Date.now(),
    }));
  });

export const publishSupervisorZoomMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      title: string;
      url: string;
      description: string;
      startsAt: string;
      notificationMode: "now" | "scheduled";
      notifyAt?: string;
      target: "all" | "selected";
      studentIds: string[];
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const title = data.title.trim();
    const url = data.url.trim();
    const startsAt = new Date(data.startsAt);
    if (title.length < 3) return { ok: false, error: "عنوان اللقاء مطلوب" };
    if (!validZoomUrl(url)) return { ok: false, error: "أدخل رابط زوم صحيحاً يبدأ بـ https" };
    if (Number.isNaN(startsAt.getTime())) return { ok: false, error: "حدّد تاريخ ووقت اللقاء" };
    const notifyAt =
      data.notificationMode === "scheduled" ? new Date(data.notifyAt ?? "") : new Date();
    if (Number.isNaN(notifyAt.getTime())) return { ok: false, error: "حدّد تاريخ ووقت الإشعار" };
    if (data.notificationMode === "scheduled" && notifyAt.getTime() <= Date.now()) {
      return { ok: false, error: "موعد الإشعار يجب أن يكون في المستقبل" };
    }
    const { data: assignments } = await context.supabase
      .from("supervisor_students")
      .select("student_id")
      .eq("supervisor_id", context.userId);
    const ownIds = (assignments ?? []).map((a) => a.student_id);
    const recipients =
      data.target === "all"
        ? ownIds
        : [...new Set(data.studentIds)].filter((id) => ownIds.includes(id));
    if (!recipients.length) return { ok: false, error: "اختر طالباً واحداً على الأقل" };
    const { data: meeting, error } = await context.supabase
      .from("zoom_meetings")
      .insert({
        supervisor_id: context.userId,
        title,
        url,
        description: data.description.trim(),
        starts_at: startsAt.toISOString(),
        notify_at: notifyAt.toISOString(),
      })
      .select("id")
      .single();
    if (error || !meeting) return { ok: false, error: "تعذر نشر رابط اللقاء" };
    const { error: recipientError } = await context.supabase
      .from("zoom_meeting_recipients")
      .insert(recipients.map((studentId) => ({ meeting_id: meeting.id, student_id: studentId })));
    if (recipientError) {
      await context.supabase.from("zoom_meetings").delete().eq("id", meeting.id);
      return { ok: false, error: "تعذر تحديد الطلاب المستهدفين" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: notificationError } = await supabaseAdmin.from("notifications").insert(
      recipients.map((userId) => ({
        user_id: userId,
        meeting_id: meeting.id,
        title: `لقاء زوم: ${title}`,
        body: data.description.trim(),
        url,
        available_at: notifyAt.toISOString(),
      })),
    );
    if (notificationError) {
      await supabaseAdmin.from("zoom_meetings").delete().eq("id", meeting.id);
      return { ok: false, error: "تعذر إنشاء إشعارات الطلاب" };
    }
    return { ok: true, id: meeting.id, recipients: recipients.length };
  });

export const deleteSupervisorZoomMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertSupervisor(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("zoom_meetings")
      .delete()
      .eq("id", data.id)
      .eq("supervisor_id", context.userId);
    if (error) return { ok: false, error: "تعذر حذف اللقاء وإشعاراته" };
    return { ok: true };
  });

export const getAvailableExams = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StudentExamItem[]> => {
    const [examsRes, tracksRes, questionsRes, supervisorsRes] = await Promise.all([
      context.supabase
        .from("exams")
        .select("*")
        .eq("published", true)
        .order("id", { ascending: true }),
      context.supabase.from("tracks").select("*"),
      context.supabase.from("exam_questions").select("exam_id"),
      context.supabase.from("profiles").select("id, name"),
    ]);
    const supervisorNames = new Map((supervisorsRes.data ?? []).map((p) => [p.id, p.name]));
    return mapExams(
      examsRes.data ?? [],
      tracksRes.data ?? [],
      questionsRes.data ?? [],
      supervisorNames,
    );
  });

export const getAvailableExamDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { examId: number }) => input)
  .handler(async ({ data, context }) => {
    const { data: exam } = await context.supabase
      .from("exams")
      .select("*")
      .eq("id", data.examId)
      .eq("published", true)
      .maybeSingle();
    if (!exam) return null;
    const [trackRes, countRes] = await Promise.all([
      context.supabase.from("tracks").select("*").eq("id", exam.track_id).maybeSingle(),
      context.supabase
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
      isSupervisorExam: exam.supervisor_id !== null,
    };
  });

export const getStudentNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", context.userId)
      .lte("available_at", new Date().toISOString())
      .order("available_at", { ascending: false })
      .limit(30);
    return (data ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      url: n.url,
      availableAt: n.available_at,
      readAt: n.read_at,
    }));
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .is("read_at", null);
    return { ok: !error };
  });
