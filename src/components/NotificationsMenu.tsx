import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { getStudentNotifications, markNotificationRead } from "@/lib/supervisor.functions";
import { fmtDate } from "@/lib/format";

export function NotificationsMenu() {
  const queryClient = useQueryClient();
  const markFn = useServerFn(markNotificationRead);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: notifications = [] } = useQuery({
    queryKey: ["student-notifications"],
    queryFn: () => getStudentNotifications(),
    refetchInterval: 60_000,
  });
  const unread = notifications.filter((n) => !n.readAt).length;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function markRead(id: string) {
    await markFn({ data: { id } });
    await queryClient.invalidateQueries({ queryKey: ["student-notifications"] });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`الإشعارات، ${unread} غير مقروء`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border-2 border-brand-100 text-brand-900"
      >
        🔔
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-primary-foreground">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-brand-100 bg-card p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="font-black text-brand-900">إشعارات زوم</h2>
            <span className="text-xs text-slate-500">{unread} غير مقروء</span>
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {!notifications.length && (
              <p className="p-5 text-center text-sm text-slate-500">لا توجد إشعارات حالياً.</p>
            )}
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`rounded-xl p-3 ${notification.readAt ? "bg-card" : "bg-brand-50"}`}
              >
                <h3 className="text-sm font-black text-brand-900">{notification.title}</h3>
                <p className="mt-1 text-xs text-slate-500">{fmtDate(notification.availableAt)}</p>
                {notification.body && (
                  <p className="mt-2 text-sm text-slate-600">{notification.body}</p>
                )}
                <div className="mt-3 flex gap-2">
                  <a
                    href={notification.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => void markRead(notification.id)}
                    className="btn btn-primary btn-sm"
                  >
                    دخول زوم
                  </a>
                  {!notification.readAt && (
                    <button
                      type="button"
                      onClick={() => void markRead(notification.id)}
                      className="btn btn-ghost btn-sm"
                    >
                      تحديد كمقروء
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
