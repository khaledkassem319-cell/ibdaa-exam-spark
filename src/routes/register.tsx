import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { AuthForm } from "@/components/AuthForm";
import { SiteFrame } from "@/components/SiteFrame";
import { supabase } from "@/integrations/supabase/client";
import { safeNext } from "@/lib/format";
import { settingsQueryOptions } from "@/lib/queries";

const searchSchema = z.object({
  next: z.string().optional(),
});

export const Route = createFileRoute("/register")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "إنشاء حساب جديد | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "سجّل حسابك الآن وابدأ التدريب على اختبارات نافس والقدرات والمركزية والتحصيلي." },
      { property: "og:title", content: "إنشاء حساب جديد | منصة مدرسة ريادة الأعمال" },
      { property: "og:description", content: "أنشئ حساب طالب جديد على منصة مدارس ريادة الأعمال." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(settingsQueryOptions);
  },
  component: RegisterPage,
});

function RegisterPage() {
  const { next: rawNext } = Route.useSearch();
  const next = safeNext(rawNext, "");
  const navigate = useNavigate();

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void navigate({ to: (next || "/dashboard") as "/dashboard", replace: true });
      }
    });
  }, [navigate, next]);

  return (
    <SiteFrame>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="card rounded-3xl p-8 sm:p-10">
          <h1 className="text-2xl font-black text-brand-900">إنشاء حساب جديد</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">
            سجّل الآن وابدأ التدريب على اختبارات نافس والقدرات والمركزية والتحصيلي.
          </p>
          <AuthForm mode="register" next={next} />
        </div>
      </div>
    </SiteFrame>
  );
}