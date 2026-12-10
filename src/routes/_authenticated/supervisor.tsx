import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { supabase } from "@/integrations/supabase/client";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";

const LINKS = [
  { to: "/supervisor" as const, label: "طلابي", icon: "👥" },
  { to: "/supervisor/exams" as const, label: "الاختبارات", icon: "📝" },
  { to: "/supervisor/zoom" as const, label: "روابط زوم", icon: "🎥" },
];

export const Route = createFileRoute("/_authenticated/supervisor")({
  beforeLoad: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(sessionQueryOptions);
    if (!profile || profile.role !== "supervisor") throw redirect({ to: "/dashboard" });
    return { supervisor: profile };
  },
  component: SupervisorLayout,
});

function SupervisorLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: user } = useSuspenseQuery(sessionQueryOptions);
  const { data: settings } = useSuspenseQuery(settingsQueryOptions);

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.setQueryData(["session-user"], null);
    queryClient.removeQueries({
      predicate: (q) => String(q.queryKey[0] ?? "").startsWith("supervisor-"),
    });
    await navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen bg-brand-50 lg:flex">
      <aside className="no-print bg-brand-950 text-primary-foreground lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0">
        <div className="flex items-center justify-between gap-3 p-5 lg:block">
          <Link to="/supervisor">
            <Logo
              light
              src={settings.logoUrl || null}
              name={settings.schoolName}
              nameEn={settings.schoolNameEn}
              tagline={settings.tagline}
              size="md"
            />
          </Link>
          <div className="text-xs text-brand-300 lg:mt-3">مشرف مادة · {user?.name}</div>
          <Link
            to="/"
            className="btn btn-sm border border-white/20 text-primary-foreground lg:hidden"
          >
            الرئيسية
          </Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold text-brand-100 hover:bg-white/10"
            >
              <span>{link.icon}</span>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden space-y-2 p-4 lg:block">
          <Link
            to="/"
            className="btn w-full border border-white/20 text-primary-foreground hover:bg-white/10"
          >
            ↩ الصفحة الرئيسية
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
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
