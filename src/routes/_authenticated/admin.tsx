import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { supabase } from "@/integrations/supabase/client";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";

const LINKS = [
  { to: "/admin" as const, label: "نظرة عامة", icon: "📊" },
  { to: "/admin/questions" as const, label: "بنك الأسئلة", icon: "🏦" },
  { to: "/admin/exams" as const, label: "الاختبارات", icon: "🖥️" },
  { to: "/admin/announcements" as const, label: "الإعلانات والإنجازات", icon: "📢" },
  { to: "/admin/students" as const, label: "الطلاب", icon: "👥" },
  { to: "/admin/supervisors" as const, label: "مشرفو المواد", icon: "🎓" },
  { to: "/admin/results" as const, label: "النتائج", icon: "🧾" },
  { to: "/admin/settings" as const, label: "الهوية والإعدادات", icon: "⚙️" },
];

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(sessionQueryOptions);
    if (!profile || profile.role !== "admin") {
      throw redirect({ to: "/dashboard" });
    }
    return { admin: profile };
  },
  component: AdminLayout,
});

function AdminLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: user } = useSuspenseQuery(sessionQueryOptions);
  const { data: s } = useSuspenseQuery(settingsQueryOptions);

  async function handleSignOut() {
    await supabase.auth.signOut();
    queryClient.setQueryData(["session-user"], null);
    await navigate({ to: "/", replace: true });
    queryClient.removeQueries({
      predicate: (q) => {
        const k = String(q.queryKey[0] ?? "");
        return (
          k.startsWith("admin-") ||
          k === "student-dashboard" ||
          k === "my-exam-attempts" ||
          k === "attempt-runner" ||
          k === "attempt-result" ||
          k === "question-bank"
        );
      },
    });
  }

  return (
    <div className="min-h-screen bg-brand-50 lg:flex">
      <aside className="bg-brand-950 text-primary-foreground lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 p-5 lg:block">
          <Link to="/admin">
            <Logo
              light
              src={s.logoUrl || null}
              name={s.schoolName}
              nameEn={s.schoolNameEn}
              tagline={s.tagline}
              size="md"
            />
          </Link>
          <div className="text-xs text-brand-300 lg:mt-3">لوحة إدارة المنصة · {user?.name}</div>
          <Link
            to="/"
            className="btn btn-sm shrink-0 border border-white/20 text-primary-foreground hover:bg-white/10 lg:hidden"
          >
            ↩ خروج إلى الرئيسية
          </Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold text-brand-100 transition hover:bg-white/10"
            >
              <span>{l.icon}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden space-y-2 p-4 lg:block">
          <Link
            to="/"
            className="btn w-full border border-white/20 text-primary-foreground hover:bg-white/10"
          >
            ↩ خروج إلى الرئيسية
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="btn w-full bg-white/10 text-primary-foreground hover:bg-white/20"
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}
