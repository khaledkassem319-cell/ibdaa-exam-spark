import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { formatAuthError } from "@/lib/format";
import type { StudentStatus } from "@/lib/supervisor-types";

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Forbidden: Admin access required");
}

export const getAdminSupervisors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [rolesRes, studentsRolesRes] = await Promise.all([
      context.supabase.from("user_roles").select("user_id").eq("role", "supervisor"),
      context.supabase.from("user_roles").select("user_id").eq("role", "student"),
    ]);
    const supervisorIds = (rolesRes.data ?? []).map((r) => r.user_id);
    const studentIds = (studentsRolesRes.data ?? []).map((r) => r.user_id);
    const [profilesRes, studentsRes, assignmentsRes] = await Promise.all([
      supervisorIds.length
        ? context.supabase.from("profiles").select("*").in("id", supervisorIds)
        : Promise.resolve({ data: [] }),
      studentIds.length
        ? context.supabase.from("profiles").select("id, name, email, grade").in("id", studentIds)
        : Promise.resolve({ data: [] }),
      context.supabase.from("supervisor_students").select("supervisor_id, student_id"),
    ]);
    const assignmentMap = new Map<string, string[]>();
    for (const row of assignmentsRes.data ?? []) {
      assignmentMap.set(row.supervisor_id, [
        ...(assignmentMap.get(row.supervisor_id) ?? []),
        row.student_id,
      ]);
    }
    return {
      supervisors: (profilesRes.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        phone: p.phone,
        status: (p.banned ? "banned" : p.active ? "active" : "suspended") as StudentStatus,
        createdAt: p.created_at,
        studentIds: assignmentMap.get(p.id) ?? [],
      })),
      students: (studentsRes.data ?? []).sort((a, b) => a.name.localeCompare(b.name, "ar")),
    };
  });

export const createAdminSupervisor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      status: StudentStatus;
    }) => ({
      name: String(input.name ?? "").trim(),
      email: String(input.email ?? "")
        .trim()
        .toLowerCase(),
      password: String(input.password ?? ""),
      phone: input.phone?.trim() || undefined,
      status: (["active", "suspended", "banned"].includes(input.status)
        ? input.status
        : "active") as StudentStatus,
    }),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.name.length < 3) return { ok: false, error: "اسم المشرف مطلوب" };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
      return { ok: false, error: "البريد الإلكتروني غير صحيح" };
    if (data.password.length < 8) return { ok: false, error: "كلمة المرور يجب ألا تقل عن 8 أحرف" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name, phone: data.phone },
      ...(data.status === "banned" ? { ban_duration: "876000h" } : {}),
    });
    if (error || !created.user)
      return { ok: false, error: formatAuthError(error, "تعذر إنشاء حساب المشرف") };
    const id = created.user.id;
    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      grade: null,
      active: data.status === "active",
      banned: data.status === "banned",
    });
    if (profileError) return { ok: false, error: "أُنشئ الحساب لكن تعذر حفظ بياناته" };
    await supabaseAdmin.from("user_roles").delete().eq("user_id", id).eq("role", "student");
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: id, role: "supervisor" });
    if (roleError) return { ok: false, error: "أُنشئ الحساب لكن تعذر منحه صلاحية المشرف" };
    return { ok: true, id };
  });

export const setAdminSupervisorStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { supervisorId: string; studentIds: string[] }) => ({
    supervisorId: input.supervisorId,
    studentIds: [
      ...new Set(input.studentIds.filter((id) => typeof id === "string" && id.length > 0)),
    ],
  }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: isSupervisor } = await context.supabase.rpc("has_role", {
      _user_id: data.supervisorId,
      _role: "supervisor",
    });
    if (!isSupervisor) return { ok: false, error: "حساب المشرف غير موجود" };
    if (data.studentIds.length) {
      const { data: studentRoles } = await context.supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "student")
        .in("user_id", data.studentIds);
      if ((studentRoles ?? []).length !== data.studentIds.length) {
        return { ok: false, error: "توجد حسابات غير صالحة ضمن قائمة الطلاب" };
      }
    }
    const { error: deleteError } = await context.supabase
      .from("supervisor_students")
      .delete()
      .eq("supervisor_id", data.supervisorId);
    if (deleteError) return { ok: false, error: "تعذر تحديث قائمة الطلاب" };
    if (data.studentIds.length) {
      const { error } = await context.supabase
        .from("supervisor_students")
        .insert(
          data.studentIds.map((studentId) => ({
            supervisor_id: data.supervisorId,
            student_id: studentId,
          })),
        );
      if (error) return { ok: false, error: "تعذر حفظ قائمة الطلاب" };
    }
    return { ok: true };
  });
