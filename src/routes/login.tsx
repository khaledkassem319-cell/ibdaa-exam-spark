import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { SiteFrame } from "@/components/SiteFrame";
import { safeNext } from "@/lib/format";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";

const searchSchema = z.object({
  next: z.string().optional(),
});

export const Route = createFileRoute("/login")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "تسجيل الدخول | منصة مدرسة ريادة الأعمال" },
      {
        name: "description",
        content: "سجّل دخولك لمتابعة اختباراتك وتقارير أدائك وبنك الأسئلة الشامل.",
      },
      { property: "og:title", content: "تسجيل الدخول | منصة مدرسة ريادة الأعمال" },
      { property: "og:description", content: "سجّل دخولك للوصول إلى لوحتك وتدريباتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(settingsQueryOptions);
  },
  component: LoginPage,
});

function LoginPage() {
  const { next: rawNext } = Route.useSearch();
  const next = safeNext(rawNext, "");
  const navigate = useNavigate();
  const { data: s } = useSuspenseQuery(settingsQueryOptions);
  const { data: user } = useQuery(sessionQueryOptions);

  useEffect(() => {
    if (!user) return;
    const defaultTarget =
      user.role === "admin" ? "/admin" : user.role === "supervisor" ? "/supervisor" : "/dashboard";
    void navigate({ href: next || defaultTarget, replace: true });
  }, [navigate, next, user]);

  return (
    <SiteFrame>
      <div className="mx-auto grid max-w-5xl overflow-hidden px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="hero-bg relative hidden flex-col justify-between rounded-s-3xl p-10 text-primary-foreground md:flex">
          <div className="dots-bg absolute inset-0 opacity-40" />
          <div className="relative">
            <Logo
              light
              src={s.logoUrl || null}
              name={s.schoolName}
              nameEn={s.schoolNameEn}
              tagline={s.tagline}
              size="lg"
            />
          </div>
          <div className="relative">
            <h2 className="text-3xl font-black leading-snug">{s.siteName}</h2>
            <p className="mt-3 text-sm leading-7 text-brand-100">
              سجّل دخولك لمتابعة اختباراتك وتقارير أدائك وبنك الأسئلة الشامل.
            </p>
          </div>
        </div>
        <div className="card rounded-3xl p-8 sm:p-10 md:rounded-s-none">
          <h1 className="text-2xl font-black text-brand-900">تسجيل الدخول</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">أهلاً بعودتك! أدخل بياناتك للمتابعة.</p>
          <AuthForm mode="login" next={next} />
        </div>
      </div>
    </SiteFrame>
  );
}
