import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { SiteFrame } from "@/components/SiteFrame";
import { supabase } from "@/integrations/supabase/client";
import { safeNext } from "@/lib/format";

const searchSchema = z.object({
  next: z.string().optional(),
  code: z.string().optional(),
  type: z.string().optional(),
});

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "التحقق من الحساب | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "جارٍ إكمال التحقق من البريد الإلكتروني وتفعيل حسابك." },
      { property: "og:title", content: "التحقق من الحساب" },
      { property: "og:description", content: "إكمال التحقق من الحساب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const { next, code, type } = Route.useSearch();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    async function finish() {
      if (code) {
        const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) {
          setError("رابط التحقق غير صالح أو منتهي الصلاحية.");
          return;
        }
      }
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setError("تعذر إتمام التحقق من الجلسة. جرّب تسجيل الدخول مجدداً.");
        return;
      }
      const target =
        type === "recovery" || next === "/reset-password"
          ? "/reset-password"
          : safeNext(next, "/dashboard");
      await navigate({ to: target as "/dashboard" | "/reset-password", replace: true });
    }
    void finish();
  }, [code, navigate, next, type]);

  return (
    <SiteFrame>
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="card p-8">
          {error ? (
            <>
              <p className="font-bold text-rose-700">{error}</p>
              <button
                type="button"
                onClick={() => void navigate({ to: "/login", replace: true })}
                className="btn btn-primary mt-5"
              >
                العودة لتسجيل الدخول
              </button>
            </>
          ) : (
            <>
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-700" />
              <p className="font-bold text-brand-900">جارٍ التحقق من حسابك...</p>
            </>
          )}
        </div>
      </div>
    </SiteFrame>
  );
}