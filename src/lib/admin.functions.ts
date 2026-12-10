import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { formatAuthError } from "@/lib/format";
import { DEFAULT_SETTINGS, type SettingKey } from "@/lib/settings-defaults";

const DIFFS = ["easy", "medium", "hard"];

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden: Admin access required");
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [qRes, sRes, eRes, aRes, anRes, recentRes, profilesRes] = await Promise.all([
      context.supabase.from("questions").select("id", { count: "exact", head: true }),
      context.supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "student"),
      context.supabase.from("exams").select("id", { count: "exact", head: true }),
      context.supabase.from("attempts").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      context.supabase.from("announcements").select("id", { count: "exact", head: true }),
      context.supabase.from("attempts").select("*").order("id", { ascending: false }).limit(8),
      context.supabase.from("profiles").select("id, name"),
    ]);

    const pMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.name]));
    return {
      counts: {
        questions: qRes.count ?? 0,
        students: sRes.count ?? 0,
        exams: eRes.count ?? 0,
        attempts: aRes.count ?? 0,
        announcements: anRes.count ?? 0,
      },
      recent: (recentRes.data ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        startedAt: a.started_at,
        status: a.status,
        scorePercent: a.score_percent,
        student: a.user_id ? (pMap.get(a.user_id) ?? "طالب") : "طالب مستورد",
      })),
    };
  });

/* ---------------------------- Questions ---------------------------- */

export const getAdminQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { sectionId?: number; difficulty?: string; status?: string; q?: string; page?: number }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const PAGE_SIZE = 25;
    const page = Math.max(1, Number(data.page) || 1);

    const [secRes, trackRes] = await Promise.all([
      context.supabase.from("sections").select("*"),
      context.supabase.from("tracks").select("*"),
    ]);
    const secMap = new Map((secRes.data ?? []).map((s) => [s.id, s]));
    const trackMap = new Map((trackRes.data ?? []).map((t) => [t.id, t]));

    let query = context.supabase.from("questions").select("*", { count: "exact" });
    if (data.sectionId) query = query.eq("section_id", data.sectionId);
    if (data.difficulty && DIFFS.includes(data.difficulty)) query = query.eq("difficulty", data.difficulty);
    if (data.status === "active") query = query.eq("active", true);
    else if (data.status === "inactive") query = query.eq("active", false);
    if (data.q?.trim()) {
      const cleaned = data.q.trim().slice(0, 100).replace(/[%_,]/g, "");
      if (cleaned) query = query.ilike("text", `%${cleaned}%`);
    }

    const from = (page - 1) * PAGE_SIZE;
    const { data: rows, count } = await query
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    const total = count ?? 0;
    return {
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      rows: (rows ?? []).map((item) => {
        const sec = secMap.get(item.section_id);
        const tr = sec ? trackMap.get(sec.track_id) : undefined;
        return {
          id: item.id,
          text: item.text,
          difficulty: item.difficulty,
          active: item.active,
          sectionName: sec?.name ?? "",
          trackName: tr?.short_name ?? "",
        };
      }),
    };
  });

export const getAdminQuestionById = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { parseOptions } = await import("@/lib/attempts.server");
    const { data: q } = await context.supabase
      .from("questions")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!q) return null;
    return {
      id: q.id,
      sectionId: q.section_id,
      passage: q.passage,
      text: q.text,
      options: parseOptions(q.options),
      correctIndex: q.correct_index,
      explanation: q.explanation,
      difficulty: q.difficulty,
      keepOrder: q.keep_order,
      active: q.active,
    };
  });

export const saveAdminQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id?: number;
      sectionId: number;
      text: string;
      passage: string;
      explanation: string;
      difficulty: string;
      options: string[];
      correctRaw: number;
      keepOrder: boolean;
      active: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const text = data.text.trim();
    const passage = data.passage.trim() || null;
    const explanation = data.explanation.trim() || null;
    const difficulty = DIFFS.includes(data.difficulty) ? data.difficulty : "medium";

    const options: string[] = [];
    let correctIndex = -1;
    for (let i = 0; i < 4; i++) {
      const v = (data.options[i] ?? "").trim();
      if (!v) continue;
      if (i === data.correctRaw) correctIndex = options.length;
      options.push(v);
    }

    if (!data.sectionId) return { ok: false, error: "اختر القسم" };
    if (text.length < 3) return { ok: false, error: "نص السؤال مطلوب" };
    if (options.length < 2) return { ok: false, error: "أدخل خيارين على الأقل" };
    if (correctIndex < 0) return { ok: false, error: "حدّد الإجابة الصحيحة من الخيارات المعبّأة" };

    const values = {
      section_id: data.sectionId,
      text,
      passage,
      options: options as unknown as Database["public"]["Tables"]["questions"]["Insert"]["options"],
      correct_index: correctIndex,
      explanation,
      difficulty,
      keep_order: data.keepOrder,
      active: data.active,
    };

    if (data.id && data.id > 0) {
      const { error } = await context.supabase.from("questions").update(values).eq("id", data.id);
      if (error) return { ok: false, error: "تعذر حفظ السؤال" };
    } else {
      const { error } = await context.supabase.from("questions").insert(values);
      if (error) return { ok: false, error: "تعذر إضافة السؤال" };
    }
    return { ok: true };
  });

export const toggleAdminQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number; active: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("questions")
      .update({ active: !data.active })
      .eq("id", data.id);
    if (error) return { ok: false, error: "تعذر تحديث حالة السؤال" };
    return { ok: true };
  });

export const deleteAdminQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("questions").delete().eq("id", data.id);
    if (error) return { ok: false, error: "تعذر حذف السؤال" };
    return { ok: true };
  });

export const importAdminQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sectionId: number; difficulty: string; raw: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.sectionId) return { ok: false, error: "اختر القسم", imported: 0, skipped: 0 };
    const defDiff = DIFFS.includes(data.difficulty) ? data.difficulty : "medium";
    const letters: Record<string, number> = { أ: 0, ب: 1, ج: 2, د: 3, a: 0, b: 1, c: 2, d: 3 };

    const rows: Database["public"]["Tables"]["questions"]["Insert"][] = [];
    let skipped = 0;
    for (const line of data.raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const p = line.split("|").map((x) => x.trim());
      if (p.length < 6) {
        skipped++;
        continue;
      }
      const [text, a, b, c, d, corr, expl, diff] = p;
      const opts = [a ?? "", b ?? "", c ?? "", d ?? ""];
      let ci =
        Number.isInteger(Number(corr)) && corr !== ""
          ? Number(corr) - 1
          : (letters[(corr ?? "").toLowerCase()] ?? -1);
      if (ci < 0 || ci > 3 || !opts[ci] || !text || opts.filter(Boolean).length < 2) {
        skipped++;
        continue;
      }
      const kept: string[] = [];
      let newCorrect = 0;
      opts.forEach((o, i) => {
        if (!o) return;
        if (i === ci) newCorrect = kept.length;
        kept.push(o);
      });
      rows.push({
        section_id: data.sectionId,
        text,
        options: kept as unknown as Database["public"]["Tables"]["questions"]["Insert"]["options"],
        correct_index: newCorrect,
        explanation: expl || null,
        difficulty: DIFFS.includes(diff ?? "") ? diff! : defDiff,
      });
    }

    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await context.supabase.from("questions").insert(rows.slice(i, i + 100));
      if (error) {
        return { ok: false, error: "تعذر استيراد بعض الأسئلة، تحقق من الصيغة وحاول مجدداً", imported: i, skipped };
      }
    }
    return { ok: true, imported: rows.length, skipped };
  });

/* ------------------------------ Exams ------------------------------ */

export const getAdminExams = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [examsRes, tracksRes, eqRes, attRes] = await Promise.all([
      context.supabase.from("exams").select("*").order("id", { ascending: true }),
      context.supabase.from("tracks").select("*").order("sort_order", { ascending: true }),
      context.supabase.from("exam_questions").select("exam_id"),
      context.supabase.from("attempts").select("exam_id").eq("status", "submitted"),
    ]);
    const trackMap = new Map((tracksRes.data ?? []).map((t) => [t.id, t]));
    const qMap = new Map<number, number>();
    for (const r of eqRes.data ?? []) qMap.set(r.exam_id, (qMap.get(r.exam_id) ?? 0) + 1);
    const aMap = new Map<number, number>();
    for (const r of attRes.data ?? []) {
      if (r.exam_id != null) aMap.set(r.exam_id, (aMap.get(r.exam_id) ?? 0) + 1);
    }
    return (examsRes.data ?? [])
      .map((e) => {
        const tr = trackMap.get(e.track_id);
        return {
          id: e.id,
          title: e.title,
          durationMinutes: e.duration_minutes,
          published: e.published,
          trackName: tr?.short_name ?? "",
          trackSort: tr?.sort_order ?? 0,
          qCount: qMap.get(e.id) ?? 0,
          aCount: aMap.get(e.id) ?? 0,
        };
      })
      .sort((a, b) => a.trackSort - b.trackSort || a.id - b.id);
  });

export const getAdminExamById = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [examRes, countRes] = await Promise.all([
      context.supabase.from("exams").select("*").eq("id", data.id).maybeSingle(),
      context.supabase
        .from("exam_questions")
        .select("question_id", { count: "exact", head: true })
        .eq("exam_id", data.id),
    ]);
    const e = examRes.data;
    if (!e) return null;
    return {
      exam: {
        id: e.id,
        title: e.title,
        description: e.description,
        trackId: e.track_id,
        durationMinutes: e.duration_minutes,
        passPercent: e.pass_percent,
        shuffleQuestions: e.shuffle_questions,
        shuffleOptions: e.shuffle_options,
        published: e.published,
      },
      qCount: countRes.count ?? 0,
    };
  });

export const saveAdminExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id?: number;
      title: string;
      description: string;
      trackId: number;
      durationMinutes: number;
      passPercent: number;
      shuffleQuestions: boolean;
      shuffleOptions: boolean;
      published: boolean;
      diff: string;
      sectionCounts: Record<string, number>;
      manualIds: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { shuffleArr } = await import("@/lib/format");
    const title = data.title.trim();
    if (title.length < 3) return { ok: false, error: "عنوان الاختبار مطلوب" };
    if (!data.trackId) return { ok: false, error: "اختر المسار" };

    const picked: number[] = [];
    for (const [secKey, rawCount] of Object.entries(data.sectionCounts)) {
      const secId = Number(secKey);
      const n = Math.min(Math.max(Math.trunc(Number(rawCount) || 0), 0), 100);
      if (!secId || n <= 0) continue;
      let q = context.supabase
        .from("questions")
        .select("id")
        .eq("section_id", secId)
        .eq("active", true);
      if (DIFFS.includes(data.diff)) q = q.eq("difficulty", data.diff);
      const { data: qRows } = await q;
      picked.push(...shuffleArr((qRows ?? []).map((r) => r.id)).slice(0, n));
    }

    const manual = data.manualIds
      .split(/[\s,،]+/)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    if (manual.length) {
      const { data: okRows } = await context.supabase
        .from("questions")
        .select("id")
        .in("id", manual);
      const okSet = new Set((okRows ?? []).map((r) => r.id));
      picked.push(...manual.filter((m) => okSet.has(m)));
    }

    const finalIds = [...new Set(picked)];
    if (!data.id && finalIds.length === 0) {
      return { ok: false, error: "حدّد عدد الأسئلة لقسم واحد على الأقل أو أدخل أرقام أسئلة" };
    }

    const values = {
      title,
      description: data.description.trim(),
      track_id: data.trackId,
      duration_minutes: Math.min(Math.max(Math.trunc(data.durationMinutes) || 30, 1), 360),
      pass_percent: Math.min(Math.max(Math.trunc(data.passPercent) || 60, 1), 100),
      shuffle_questions: data.shuffleQuestions,
      shuffle_options: data.shuffleOptions,
      published: data.published,
    };

    let examId = data.id ?? 0;
    if (examId > 0) {
      const { error } = await context.supabase.from("exams").update(values).eq("id", examId);
      if (error) return { ok: false, error: "تعذر حفظ تعديلات الاختبار" };
    } else {
      const { data: created, error } = await context.supabase
        .from("exams")
        .insert(values)
        .select("id")
        .single();
      if (error || !created) return { ok: false, error: "تعذر إنشاء الاختبار" };
      examId = created.id;
    }

    if (finalIds.length > 0) {
      const { error: delErr } = await context.supabase
        .from("exam_questions")
        .delete()
        .eq("exam_id", examId);
      if (delErr) return { ok: false, error: "تعذر تحديث أسئلة الاختبار" };
      const { error: insErr } = await context.supabase
        .from("exam_questions")
        .insert(finalIds.map((qid, i) => ({ exam_id: examId, question_id: qid, position: i })));
      if (insErr) return { ok: false, error: "تعذر ربط الأسئلة بالاختبار" };
    }
    return { ok: true };
  });

export const toggleAdminExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number; published: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("exams")
      .update({ published: !data.published })
      .eq("id", data.id);
    if (error) return { ok: false, error: "تعذر تحديث حالة الاختبار" };
    return { ok: true };
  });

export const deleteAdminExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("exams").delete().eq("id", data.id);
    if (error) return { ok: false, error: "تعذر حذف الاختبار" };
    return { ok: true };
  });

/* -------------------------- Announcements -------------------------- */

export const getAdminAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("announcements")
      .select("*")
      .order("kind", { ascending: true })
      .order("pinned", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("id", { ascending: false });
    return (data ?? []).map((r) => ({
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
    }));
  });

export const saveAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id?: number;
      kind: string;
      title: string;
      body: string;
      imageUrl: string;
      linkUrl: string;
      linkLabel: string;
      studentName: string;
      badge: string;
      pinned: boolean;
      published: boolean;
      sortOrder: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const title = data.title.trim();
    if (title.length < 2) return { ok: false, error: "العنوان مطلوب" };
    const kind = ["ad", "achievement", "news"].includes(data.kind) ? data.kind : "ad";
    const values = {
      kind,
      title,
      body: data.body.trim(),
      image_url: data.imageUrl.trim() || null,
      link_url: data.linkUrl.trim() || null,
      link_label: data.linkLabel.trim() || null,
      student_name: data.studentName.trim() || null,
      badge: data.badge.trim() || null,
      pinned: data.pinned,
      published: data.published,
      sort_order: Math.trunc(Number(data.sortOrder) || 0),
    };
    if (data.id && data.id > 0) {
      const { error } = await context.supabase.from("announcements").update(values).eq("id", data.id);
      if (error) return { ok: false, error: "تعذر حفظ التعديلات" };
    } else {
      const { error } = await context.supabase.from("announcements").insert(values);
      if (error) return { ok: false, error: "تعذر إضافة العنصر" };
    }
    return { ok: true };
  });

export const toggleAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number; published: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("announcements")
      .update({ published: !data.published })
      .eq("id", data.id);
    if (error) return { ok: false, error: "تعذر تحديث حالة الإعلان" };
    return { ok: true };
  });

export const deleteAdminAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("announcements").delete().eq("id", data.id);
    if (error) return { ok: false, error: "تعذر حذف العنصر" };
    return { ok: true };
  });

/* ------------------------------ Students & Results ---------------------------- */

export const getAdminStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [profilesRes, rolesRes, attRes] = await Promise.all([
      context.supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      context.supabase.from("user_roles").select("user_id, role"),
      context.supabase
        .from("attempts")
        .select("user_id, score_percent")
        .eq("status", "submitted"),
    ]);

    const nonStudentIds = new Set(
      (rolesRes.data ?? []).filter((r) => r.role === "admin" || r.role === "supervisor").map((r) => r.user_id),
    );
    const statsMap = new Map<string, { count: number; sum: number }>();
    for (const a of attRes.data ?? []) {
      if (!a.user_id) continue;
      const cur = statsMap.get(a.user_id) ?? { count: 0, sum: 0 };
      cur.count++;
      cur.sum += a.score_percent;
      statsMap.set(a.user_id, cur);
    }

    return (profilesRes.data ?? [])
      .filter((p) => !nonStudentIds.has(p.id))
      .map((u) => {
        const st = statsMap.get(u.id);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          grade: u.grade,
          active: u.active,
          banned: u.banned,
          status: (u.banned ? "banned" : u.active ? "active" : "suspended") as StudentStatus,
          createdAt: u.created_at,
          attempts: st?.count ?? 0,
          avg: st && st.count > 0 ? st.sum / st.count : 0,
        };
      });
  });

export const toggleAdminStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; active: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.id === context.userId) return { ok: false, error: "لا يمكنك تعطيل حسابك" };
    const { error } = await context.supabase
      .from("profiles")
      .update({ active: !data.active })
      .eq("id", data.id);
    if (error) return { ok: false, error: "تعذر تحديث حالة الطالب" };
    return { ok: true };
  });

type StudentStatus = "active" | "suspended" | "banned";

export const setAdminStudentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: StudentStatus }) => {
    if (!["active", "suspended", "banned"].includes(input.status)) throw new Error("Invalid status");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.id === context.userId) return { ok: false, error: "لا يمكنك تغيير حالة حسابك" };
    const { data: targetAdmin } = await context.supabase.rpc("has_role", { _user_id: data.id, _role: "admin" });
    if (targetAdmin) return { ok: false, error: "لا يمكن تغيير حالة حساب مدير" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
      ban_duration: data.status === "banned" ? "876000h" : "none",
    });
    if (banErr) return { ok: false, error: "تعذر تحديث حالة الحساب" };
    const { error } = await context.supabase
      .from("profiles")
      .update({ active: data.status === "active", banned: data.status === "banned" })
      .eq("id", data.id);
    if (error) return { ok: false, error: "تعذر تحديث حالة الحساب" };
    return { ok: true };
  });

export const createAdminStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { name: string; email: string; password: string; grade?: string; phone?: string; status: StudentStatus }) => ({
      name: String(input.name ?? "").trim(),
      email: String(input.email ?? "").trim().toLowerCase(),
      password: String(input.password ?? ""),
      grade: input.grade?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      status: (["active", "suspended", "banned"].includes(input.status) ? input.status : "active") as StudentStatus,
    }),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.name) return { ok: false, error: "اسم الطالب مطلوب" };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { ok: false, error: "البريد الإلكتروني غير صحيح" };
    if (data.password.length < 8) return { ok: false, error: "كلمة المرور يجب ألا تقل عن 8 أحرف" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name, grade: data.grade, phone: data.phone },
      ...(data.status === "banned" ? { ban_duration: "876000h" } : {}),
    });
    if (error || !created.user) return { ok: false, error: formatAuthError(error, "تعذر إنشاء الحساب") };
    const id = created.user.id;
    await supabaseAdmin
      .from("profiles")
      .upsert({
        id,
        name: data.name,
        email: data.email,
        grade: data.grade ?? null,
        phone: data.phone ?? null,
        active: data.status === "active",
        banned: data.status === "banned",
      });
    return { ok: true };
  });

export const resetAdminStudentPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; password: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.id || data.password.length < 8) {
      return { ok: false, error: "كلمة المرور يجب ألا تقل عن 8 أحرف" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
      password: data.password,
    });
    if (error) return { ok: false, error: formatAuthError(error, "تعذر تغيير كلمة المرور") };
    return { ok: true };
  });

export const deleteAdminStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.id === context.userId) return { ok: false, error: "لا يمكنك حذف حسابك" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetAdmin } = await context.supabase.rpc("has_role", {
      _user_id: data.id,
      _role: "admin",
    });
    if (targetAdmin) return { ok: false, error: "لا يمكن حذف حساب مدير" };
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id);
    if (error) return { ok: false, error: "تعذر حذف حساب الطالب" };
    return { ok: true };
  });

export const getAdminResults = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [attRes, profRes] = await Promise.all([
      context.supabase.from("attempts").select("*").order("id", { ascending: false }).limit(150),
      context.supabase.from("profiles").select("id, name, email"),
    ]);
    const pMap = new Map((profRes.data ?? []).map((p) => [p.id, p]));
    return (attRes.data ?? []).map((a) => {
      const p = a.user_id ? pMap.get(a.user_id) : undefined;
      return {
        id: a.id,
        title: a.title,
        mode: a.mode,
        startedAt: a.started_at,
        timeSpentSeconds: a.time_spent_seconds,
        status: a.status,
        scorePercent: a.score_percent,
        correct: a.correct,
        total: a.total,
        student: p?.name ?? "طالب مستورد",
        email: p?.email ?? "—",
      };
    });
  });

export const deleteAdminAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("attempts").delete().eq("id", data.id);
    if (error) return { ok: false, error: "تعذر حذف المحاولة" };
    return { ok: true };
  });

/* ------------------------------ Settings --------------------------- */

export const saveAdminSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Partial<Record<SettingKey, string>>) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const rows: { key: string; value: string }[] = [];
    for (const key of Object.keys(DEFAULT_SETTINGS) as SettingKey[]) {
      if (key in data) {
        rows.push({ key, value: String(data[key] ?? "").trim() });
      }
    }
    if (rows.length > 0) {
      const { error } = await context.supabase.from("settings").upsert(rows, { onConflict: "key" });
      if (error) return { ok: false, error: "تعذر حفظ الإعدادات" };
    }
    return { ok: true };
  });