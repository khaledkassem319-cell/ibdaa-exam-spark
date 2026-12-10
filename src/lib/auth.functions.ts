import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SessionUser } from "@/lib/types";

export const getSessionProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SessionUser | null> => {
    const [profileRes, rolesRes] = await Promise.all([
      context.supabase.from("profiles").select("*").eq("id", context.userId).maybeSingle(),
      context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    ]);

    const profile = profileRes.data;
    if (!profile) return null;
    const roles = (rolesRes.data ?? []).map((r) => r.role);
    const role = roles.includes("admin")
      ? "admin"
      : roles.includes("supervisor")
        ? "supervisor"
        : "student";

    return {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role,
      grade: profile.grade,
      phone: profile.phone,
      active: profile.active,
    };
  });

/**
 * First-login flow for users migrated from the legacy Bolt database.
 * Sends a password-setup / email-verification link when the user initiates sign-in
 * (never bulk-sent). Always returns a generic confirmation message to prevent email enumeration.
 */
export const requestMigratedAccountSetup = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string; redirectTo: string }) => input)
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, message: "البريد الإلكتروني غير صحيح" };
    }
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { createPublicServerClient } = await import("@/lib/supabase-public.server");

      const { data: imp } = await supabaseAdmin
        .from("imported_users")
        .select("legacy_user_id, email, name, grade, phone, claimed_by_user_id")
        .ilike("email", email)
        .maybeSingle();

      if (imp && !imp.claimed_by_user_id) {
        const tempPassword = crypto.randomUUID() + "A1!z";
        await supabaseAdmin.auth.admin.createUser({
          email: imp.email.toLowerCase(),
          password: tempPassword,
          email_confirm: false,
          user_metadata: {
            name: imp.name,
            grade: imp.grade ?? undefined,
            phone: imp.phone ?? undefined,
          },
        });
      }

      const publicClient = createPublicServerClient();
      await publicClient.auth.resetPasswordForEmail(email, {
        redirectTo: data.redirectTo,
      });
    } catch {
      // Intentionally swallow details to avoid account enumeration.
    }
    return {
      ok: true,
      message:
        "إذا كان بريدك الإلكتروني مسجّلاً لدينا فقد أرسلنا رابط التحقق وتعيين كلمة المرور الجديدة إلى بريدك.",
    };
  });
