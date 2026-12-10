import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import {
  deleteSupervisorZoomMeeting,
  getSupervisorStudents,
  getSupervisorZoomMeetings,
  publishSupervisorZoomMeeting,
} from "@/lib/supervisor.functions";
import { fmtDate } from "@/lib/format";

const studentsQuery = queryOptions({
  queryKey: ["supervisor-students"],
  queryFn: () => getSupervisorStudents(),
});
const meetingsQuery = queryOptions({
  queryKey: ["supervisor-zoom"],
  queryFn: () => getSupervisorZoomMeetings(),
});
export const Route = createFileRoute("/_authenticated/supervisor/zoom")({
  head: () => ({
    meta: [
      { title: "روابط زوم | لوحة مشرف المادة" },
      {
        name: "description",
        content: "نشر روابط زوم لجميع الطلاب أو لطلاب محددين مع إشعارات فورية أو مجدولة.",
      },
      { property: "og:title", content: "روابط زوم لطلابي" },
      { property: "og:description", content: "نشر وجدولة روابط زوم للطلاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(studentsQuery),
      context.queryClient.ensureQueryData(meetingsQuery),
    ]);
  },
  component: SupervisorZoomPage,
});

function localDateTime(hoursAhead = 1) {
  const date = new Date(Date.now() + hoursAhead * 3_600_000);
  date.setSeconds(0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function SupervisorZoomPage() {
  const { data: students } = useSuspenseQuery(studentsQuery);
  const { data: meetings } = useSuspenseQuery(meetingsQuery);
  const queryClient = useQueryClient();
  const publishFn = useServerFn(publishSupervisorZoomMeeting);
  const deleteFn = useServerFn(deleteSupervisorZoomMeeting);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState(localDateTime(1));
  const [notificationMode, setNotificationMode] = useState<"now" | "scheduled">("now");
  const [notifyAt, setNotifyAt] = useState(localDateTime(0.25));
  const [target, setTarget] = useState<"all" | "selected">("all");
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["supervisor-zoom"] });
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setPublishing(true);
    setError("");
    setNotice("");
    const result = await publishFn({
      data: {
        title,
        url,
        description,
        startsAt: new Date(startsAt).toISOString(),
        notificationMode,
        notifyAt: new Date(notifyAt).toISOString(),
        target,
        studentIds,
      },
    });
    setPublishing(false);
    if (!result.ok) return setError(result.error ?? "تعذر نشر اللقاء");
    setNotice(
      `تم حفظ اللقاء وإشعار ${result.recipients} طالب ${notificationMode === "now" ? "فوراً" : "في الموعد المحدد"}.`,
    );
    setTitle("");
    setUrl("");
    setDescription("");
    setStudentIds([]);
    await refresh();
  }
  async function remove(id: string) {
    if (!window.confirm("حذف اللقاء وإشعاراته من حسابات الطلاب؟")) return;
    const result = await deleteFn({ data: { id } });
    if (!result.ok) return setError(result.error ?? "تعذر حذف اللقاء");
    await refresh();
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-black text-brand-900">روابط زوم</h1>
      <p className="mb-6 mt-1 text-slate-500">
        انشر الرابط لكل طلابك أو لطلاب محددين، واختر موعد ظهور الإشعار داخل حساباتهم.
      </p>
      {notice && (
        <div
          role="status"
          className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700"
        >
          {error}
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <form onSubmit={(e) => void submit(e)} className="card space-y-4 p-6">
          <h2 className="text-lg font-black text-brand-900">لقاء جديد</h2>
          <div>
            <label className="label" htmlFor="zoom-title">
              عنوان اللقاء
            </label>
            <input
              id="zoom-title"
              required
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مراجعة القسم الكمي"
            />
          </div>
          <div>
            <label className="label" htmlFor="zoom-url">
              رابط زوم
            </label>
            <input
              id="zoom-url"
              required
              type="url"
              dir="ltr"
              className="input text-start"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://zoom.us/j/..."
            />
          </div>
          <div>
            <label className="label" htmlFor="zoom-description">
              وصف أو تعليمات (اختياري)
            </label>
            <textarea
              id="zoom-description"
              rows={2}
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="zoom-starts">
                تاريخ ووقت اللقاء
              </label>
              <input
                id="zoom-starts"
                required
                type="datetime-local"
                className="input"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="zoom-notify">
                موعد الإشعار
              </label>
              <div className="mb-2 flex gap-2">
                <button
                  type="button"
                  className={`btn btn-sm flex-1 ${notificationMode === "now" ? "btn-primary" : "btn-outline"}`}
                  onClick={() => setNotificationMode("now")}
                >
                  فور النشر
                </button>
                <button
                  type="button"
                  className={`btn btn-sm flex-1 ${notificationMode === "scheduled" ? "btn-primary" : "btn-outline"}`}
                  onClick={() => setNotificationMode("scheduled")}
                >
                  بموعد محدد
                </button>
              </div>
              {notificationMode === "scheduled" && (
                <input
                  id="zoom-notify"
                  required
                  type="datetime-local"
                  className="input"
                  value={notifyAt}
                  onChange={(e) => setNotifyAt(e.target.value)}
                />
              )}
            </div>
          </div>
          <div>
            <span className="label">الطلاب المستهدفون</span>
            <div className="mb-3 flex gap-2">
              <button
                type="button"
                className={`btn btn-sm ${target === "all" ? "btn-primary" : "btn-outline"}`}
                onClick={() => setTarget("all")}
              >
                جميع طلابي ({students.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${target === "selected" ? "btn-primary" : "btn-outline"}`}
                onClick={() => setTarget("selected")}
              >
                طلاب محددون
              </button>
            </div>
            {target === "selected" && (
              <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl bg-brand-50 p-3 sm:grid-cols-2">
                {students.map((student) => (
                  <label
                    key={student.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg bg-card p-2 text-sm font-bold"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-900"
                      checked={studentIds.includes(student.id)}
                      onChange={(e) =>
                        setStudentIds((ids) =>
                          e.target.checked
                            ? [...ids, student.id]
                            : ids.filter((id) => id !== student.id),
                        )
                      }
                    />
                    {student.name}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button disabled={publishing || !students.length} className="btn btn-primary">
            {publishing ? "جارٍ النشر..." : "نشر الرابط وإشعار الطلاب"}
          </button>
          {!students.length && (
            <p className="text-xs text-slate-500">اطلب من مدير المنصة تعيين طلاب لك أولاً.</p>
          )}
        </form>
        <section>
          <h2 className="mb-3 text-lg font-black text-brand-900">اللقاءات المنشورة</h2>
          <div className="space-y-3">
            {!meetings.length && (
              <div className="card p-6 text-center text-sm text-slate-500">لا توجد لقاءات بعد.</div>
            )}
            {meetings.map((meeting) => (
              <article key={meeting.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-black text-brand-900">{meeting.title}</h3>
                  <span
                    className={`badge ${meeting.notificationPending ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}
                  >
                    {meeting.notificationPending ? "إشعار مجدول" : "تم الإشعار"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">اللقاء: {fmtDate(meeting.startsAt)}</p>
                <p className="text-xs text-slate-500">الإشعار: {fmtDate(meeting.notifyAt)}</p>
                <p className="mt-2 text-sm font-bold text-brand-600">{meeting.recipients} طالب</p>
                <div className="mt-3 flex gap-2">
                  <a
                    href={meeting.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm"
                  >
                    فتح الرابط
                  </a>
                  <button
                    type="button"
                    onClick={() => void remove(meeting.id)}
                    className="btn btn-danger btn-sm"
                  >
                    حذف
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
