import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { startPracticeAttempt } from "@/lib/attempts.functions";

interface TrackLite {
  slug: string;
  name: string;
  shortName: string;
  icon: string;
  sections: { id: number; name: string; description: string; questionCount: number }[];
}

const COUNTS = [10, 20, 30, 40, 50];
const DIFFS = [
  { v: "all", l: "متنوع" },
  { v: "easy", l: "سهل" },
  { v: "medium", l: "متوسط" },
  { v: "hard", l: "صعب" },
];

export function TrainingBuilder({
  tracks,
  initialTrack,
  initialSection,
}: {
  tracks: TrackLite[];
  initialTrack: string;
  initialSection: number | null;
}) {
  const navigate = useNavigate();
  const startPracticeFn = useServerFn(startPracticeAttempt);
  const [trackSlug, setTrackSlug] = useState(initialTrack);
  const track = tracks.find((t) => t.slug === trackSlug) ?? tracks[0];
  const [selected, setSelected] = useState<number[]>(() => {
    const t = tracks.find((x) => x.slug === initialTrack) ?? tracks[0];
    if (initialSection && t?.sections.some((s) => s.id === initialSection)) return [initialSection];
    return t ? t.sections.filter((s) => s.questionCount > 0).map((s) => s.id) : [];
  });
  const [difficulty, setDifficulty] = useState("all");
  const [count, setCount] = useState(20);
  const [timed, setTimed] = useState(false);
  const [instant, setInstant] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const available = useMemo(
    () =>
      track
        ? track.sections.filter((s) => selected.includes(s.id)).reduce((a, s) => a + s.questionCount, 0)
        : 0,
    [track, selected],
  );

  if (!track) return null;

  function changeTrack(slug: string) {
    const t = tracks.find((x) => x.slug === slug);
    if (!t) return;
    setTrackSlug(slug);
    setSelected(t.sections.filter((s) => s.questionCount > 0).map((s) => s.id));
  }

  function toggle(id: number) {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function start() {
    if (selected.length === 0) {
      setError("اختر قسماً واحداً على الأقل");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await startPracticeFn({
        data: { sectionIds: selected, difficulty, count, timed, instant },
      });
      if ("error" in res) throw new Error(res.error);
      await navigate({ to: "/attempt/$id", params: { id: String(res.id) } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر إنشاء التدريب");
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-black text-brand-900">1) اختر المسار</h2>
          <div className="flex flex-wrap gap-2">
            {tracks.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => changeTrack(t.slug)}
                className={`rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${
                  t.slug === trackSlug
                    ? "border-brand-700 bg-brand-900 text-primary-foreground"
                    : "border-brand-100 bg-card text-brand-900 hover:border-brand-400"
                }`}
              >
                {t.icon} {t.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-black text-brand-900">2) اختر الأقسام</h2>
            <button
              type="button"
              className="text-xs font-bold text-brand-600 hover:underline"
              onClick={() =>
                setSelected(
                  selected.length === track.sections.length
                    ? []
                    : track.sections.filter((s) => s.questionCount > 0).map((s) => s.id),
                )
              }
            >
              {selected.length === track.sections.length ? "إلغاء التحديد" : "تحديد الكل"}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {track.sections.map((s) => {
              const on = selected.includes(s.id);
              return (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition ${
                    on ? "border-brand-600 bg-brand-50" : "border-brand-100 hover:border-brand-300"
                  } ${s.questionCount === 0 ? "opacity-50" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={s.questionCount === 0}
                    onChange={() => toggle(s.id)}
                    className="mt-1 h-4 w-4 accent-brand-900"
                  />
                  <span className="flex-1">
                    <span className="block font-extrabold text-brand-900">{s.name}</span>
                    <span className="block text-xs text-slate-500">{s.description}</span>
                  </span>
                  <span className="badge bg-brand-100 text-brand-700">{s.questionCount}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 text-lg font-black text-brand-900">3) خصّص التدريب</h2>
          <div className="space-y-5">
            <div>
              <div className="label">مستوى الصعوبة</div>
              <div className="flex flex-wrap gap-2">
                {DIFFS.map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    onClick={() => setDifficulty(d.v)}
                    className={`rounded-lg border-2 px-4 py-2 text-sm font-bold transition ${
                      difficulty === d.v
                        ? "border-brand-700 bg-brand-900 text-primary-foreground"
                        : "border-brand-100 hover:border-brand-400"
                    }`}
                  >
                    {d.l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="label">عدد الأسئلة</div>
              <div className="flex flex-wrap gap-2">
                {COUNTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCount(c)}
                    className={`h-11 w-14 rounded-lg border-2 text-sm font-black transition ${
                      count === c
                        ? "border-brand-700 bg-brand-900 text-primary-foreground"
                        : "border-brand-100 hover:border-brand-400"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-brand-100 p-4">
                <span>
                  <span className="block font-extrabold text-brand-900">تصحيح فوري</span>
                  <span className="block text-xs text-slate-500">تظهر الإجابة والشرح بعد كل سؤال</span>
                </span>
                <input
                  type="checkbox"
                  checked={instant}
                  onChange={(e) => setInstant(e.target.checked)}
                  className="h-5 w-5 accent-brand-900"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-brand-100 p-4">
                <span>
                  <span className="block font-extrabold text-brand-900">اختبار بتوقيت</span>
                  <span className="block text-xs text-slate-500">مؤقت تنازلي ينهي التدريب تلقائياً</span>
                </span>
                <input
                  type="checkbox"
                  checked={timed}
                  onChange={(e) => setTimed(e.target.checked)}
                  className="h-5 w-5 accent-brand-900"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="hero-bg rounded-3xl p-6 text-primary-foreground shadow-xl shadow-brand-900/20">
          <h3 className="text-lg font-black">ملخص التدريب</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-brand-200">المسار</dt><dd className="font-bold">{track.shortName}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-200">الأقسام</dt><dd className="font-bold">{selected.length}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-200">الأسئلة المتاحة</dt><dd className="font-bold">{available}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-200">عدد الأسئلة</dt><dd className="font-bold">{Math.min(count, available) || count}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-200">الصعوبة</dt><dd className="font-bold">{DIFFS.find((d) => d.v === difficulty)?.l}</dd></div>
          </dl>
          {error && <p className="mt-4 rounded-lg bg-rose-500/20 p-3 text-sm font-bold text-rose-100">{error}</p>}
          <button type="button" onClick={() => void start()} disabled={loading || selected.length === 0} className="btn btn-gold mt-6 w-full py-3 text-base">
            {loading ? "جارٍ التجهيز..." : "ابدأ التدريب ←"}
          </button>
        </div>
      </aside>
    </div>
  );
}