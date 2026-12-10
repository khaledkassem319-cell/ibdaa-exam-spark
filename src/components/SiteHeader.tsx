import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import { Logo } from "@/components/Logo";
import { NotificationsMenu } from "@/components/NotificationsMenu";

const NAV = [
  { to: "/" as const, label: "الرئيسية" },
  { to: "/exams" as const, label: "الاختبارات المحاكية" },
  { to: "/training" as const, label: "التدريب الذكي" },
  { to: "/bank" as const, label: "بنك الأسئلة" },
  { to: "/dashboard" as const, label: "لوحتي" },
];

export function SiteHeader() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: settingsData } = useQuery(settingsQueryOptions);
  const { data: user } = useQuery(sessionQueryOptions);
  const s = settingsData ?? DEFAULT_SETTINGS;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [menuOpen]);

  async function handleSignOut() {
    setMenuOpen(false);
    await supabase.auth.signOut();
    queryClient.setQueryData(["session-user"], null);
    await navigate({ to: "/", replace: true });
    queryClient.removeQueries({
      predicate: (q) => {
        const k = String(q.queryKey[0] ?? "");
        return (
          k.startsWith("admin-") ||
          k.startsWith("supervisor-") ||
          k === "student-notifications" ||
          k === "available-exams" ||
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
    <header className="no-print sticky top-0 z-40 border-b border-brand-100 bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
        <Link to="/" aria-label={s.siteName} className="min-w-0 shrink">
          <Logo
            src={s.logoUrl || null}
            name={s.schoolName}
            nameEn={s.schoolNameEn}
            tagline={s.tagline}
            size="md"
          />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-lg px-3.5 py-2 text-sm font-bold text-brand-900 transition hover:bg-brand-100"
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user ? (
            <>
              {user.role === "admin" && (
                <Link to="/admin" className="btn btn-gold btn-sm hidden sm:inline-flex">
                  لوحة الإدارة
                </Link>
              )}
              {user.role === "supervisor" && (
                <Link to="/supervisor" className="btn btn-gold btn-sm hidden sm:inline-flex">
                  لوحة المشرف
                </Link>
              )}
              {user.role === "student" && <NotificationsMenu />}
              <span className="hidden text-sm font-bold text-brand-900 md:inline">{user.name}</span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="btn btn-outline btn-sm"
              >
                خروج
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm whitespace-nowrap">
                دخول
              </Link>
              <Link
                to="/register"
                className="btn btn-primary btn-sm hidden whitespace-nowrap sm:inline-flex"
              >
                حساب جديد
              </Link>
            </>
          )}
          <div ref={menuRef} className="relative lg:hidden">
            <button
              type="button"
              aria-label="قائمة التنقل"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-brand-100 text-brand-900"
            >
              <span className="text-lg leading-none">{menuOpen ? "✕" : "☰"}</span>
            </button>
            {menuOpen && (
              <div className="absolute end-0 top-12 w-56 rounded-2xl border border-brand-100 bg-card p-2 shadow-xl">
                {NAV.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-bold text-brand-900 hover:bg-brand-50"
                  >
                    {n.label}
                  </Link>
                ))}
                {user?.role === "admin" && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-bold text-gold-600 hover:bg-brand-50"
                  >
                    لوحة الإدارة
                  </Link>
                )}
                {user?.role === "supervisor" && (
                  <Link
                    to="/supervisor"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm font-bold text-gold-600 hover:bg-brand-50"
                  >
                    لوحة المشرف
                  </Link>
                )}
                {!user && (
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 block rounded-lg bg-brand-900 px-3 py-2.5 text-center text-sm font-bold text-primary-foreground sm:hidden"
                  >
                    حساب جديد
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
