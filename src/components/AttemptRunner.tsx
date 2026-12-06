import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { saveAttemptAnswer, submitAttempt } from "@/lib/attempts.functions";
import { difficultyLabels, difficultyStyles, fmtClock, optionLetters } from "@/lib/format";
import type { Reveal, RunnerQuestion } from "@/lib/types";

interface Props {
  attemptId: number;
  title: string;
  instant: boolean;
  mode: string;
  remainingSeconds: number | null;
  questions: RunnerQuestion[];
  initialAnswers: Record<string, number>;
  initialFlags: number[];
  initialReveals: Record<string, Reveal>;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function AttemptRunner({
  attemptId,
  title,
  instant,
  mode,
  remainingSeconds,
  questions,
  initialAnswers,
  initialFlags,
  initialReveals,
}: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const saveFn = useServerFn(saveAttemptAnswer);
  const submitFn = useServerFn(submitAttempt);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers);
  const [flags, setFlags] = useState<number[]>(initialFlags);
  const [reveals, setReveals] = useState<Record<string, Reveal>>(initialReveals);
  const [timeLeft, setTimeLeft] = useState<number | null>(remainingSeconds);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState("");
  const endRef = useRef<number | null>(null);
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  const flagsRef = useRef(flags);
  const pendingInstantRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    answersRef.current = answers;
    flagsRef.current = flags;
  }, [answers, flags]);

  const q = questions[current];
  const total = questions.length;
  const answeredCount = useMemo(
    () => questions.filter((x) => answers[String(x.id)] !== undefined).length,
    [questions, answers],
  );

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setShowConfirm(false);
    try {
      const res = await submitFn({
        data: { attemptId, answers: answersRef.current, flags: flagsRef.current },
      });
      if (!res.ok) throw new Error(res.error || "تعذر تسليم الاختبار");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["my-exam-attempts"] }),
        queryClient.invalidateQueries({ queryKey: ["home-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["attempt-result", attemptId] }),
      ]);
      await navigate({ to: "/results/$id", params: { id: String(attemptId) }, replace: true });
    } catch (e) {
      submittedRef.current = false;
      setSubmitting(false);
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء التسليم، حاول مرة أخرى");
    }
  }, [attemptId, navigate, queryClient, submitFn]);

  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  useEffect(() => {
    if (remainingSeconds === null) {
      endRef.current = null;
      return;
    }
    endRef.current = Date.now() + remainingSeconds * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil(((endRef.current ?? 0) - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) void submitRef.current();
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [attemptId, remainingSeconds]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const save = useCallback(
    async (questionId: number, payload: { answer?: number | null; hasAnswer?: boolean; flagged?: boolean }) => {
      setSaveState("saving");
      try {
        const data = await saveFn({
          data: {
            attemptId,
            questionId,
            ...(payload.hasAnswer ? { hasAnswer: true, answer: payload.answer ?? null } : {}),
            ...(typeof payload.flagged === "boolean" ? { flagged: payload.flagged } : {}),
          },
        });
        if (!data.ok && (data.expired || data.submitted)) {
          void submitRef.current();
          return;
        }
        if (!data.ok) throw new Error();
        if (data.reveal) {
          setReveals((r) => ({ ...r, [String(questionId)]: data.reveal! }));
        }
        setSaveState("saved");
      } catch {
        setSaveState("error");
      } finally {
        pendingInstantRef.current.delete(questionId);
      }
    },
    [attemptId, saveFn],
  );

  const choose = useCallback(
    (question: RunnerQuestion, optionIndex: number) => {
      if (submittedRef.current) return;
      if (instant && (reveals[String(question.id)] || pendingInstantRef.current.has(question.id))) {
        return;
      }
      const key = String(question.id);
      if (!instant && answers[key] === optionIndex) {
        setAnswers((a) => {
          const n = { ...a };
          delete n[key];
          return n;
        });
        void save(question.id, { hasAnswer: true, answer: null });
        return;
      }
      if (instant) pendingInstantRef.current.add(question.id);
      setAnswers((a) => ({ ...a, [key]: optionIndex }));
      void save(question.id, { hasAnswer: true, answer: optionIndex });
    },
    [answers, instant, reveals, save],
  );

  const toggleFlag = useCallback(
    (id: number) => {
      const isFlagged = flags.includes(id);
      setFlags((f) => (isFlagged ? f.filter((x) => x !== id) : [...f, id]));
      void save(id, { flagged: !isFlagged });
    },
    [flags, save],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showConfirm || submitting) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const activeQ = questions[current];
      if (e.key === "ArrowLeft") setCurrent((c) => Math.min(total - 1, c + 1));
      else if (e.key === "ArrowRight") setCurrent((c) => Math.max(0, c - 1));
      else if (/^[1-6]$/.test(e.key) && activeQ) {
        const opt = activeQ.options[Number(e.key) - 1];
        if (opt) choose(activeQ, opt.i);
      } else if (e.key.toLowerCase() === "f" && activeQ) {
        toggleFlag(activeQ.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, current, questions, showConfirm, submitting, toggleFlag, total]);

  if (!q) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="card p-8">
          <p className="font-bold text-brand-900">لا توجد أسئلة متاحة في هذه المحاولة.</p>
        </div>
      </div>
    );
  }

  const key = String(q.id);
  const selected = answers[key];
  const reveal = reveals[key];
  const lowTime = timeLeft !== null && timeLeft <= 60;
  const unanswered = total - answeredCount;
  const saveLabel =
    saveState === "saving"
      ? "جارٍ الحفظ..."
      : saveState === "saved"
        ? "✓ تم الحفظ"
        : saveState === "error"
          ? "⚠ تعذر الحفظ — سيُعاد عند التسليم"
          : "";

  return (
    <div className="min-h-screen bg-brand-50">
      <header className="sticky top-0 z-30 bg-brand-900 text-primary-foreground shadow-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden rounded-lg bg-card p-1.5 sm:block">
              <LogoMark className="h-7 w-9" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-black sm:text-base">{title}</h1>
              <p className="text-xs text-brand-200">
                سؤال {current + 1} من {total} · {mode === "exam" ? "اختبار محاكٍ" : "تدريب"}
                {instant ? " · تصحيح فوري" : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {timeLeft !== null && (
              <div
                className={`rounded-xl px-3 py-1.5 text-center font-black tabular-nums ${lowTime ? "animate-pulse bg-rose-600" : "bg-white/15"}`}
                aria-live="off"
              >
                <div className="text-[10px] font-bold text-white/70">الوقت المتبقي</div>
                <div dir="ltr" className="text-lg leading-none">{fmtClock(timeLeft)}</div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={submitting}
              className="btn btn-gold btn-sm sm:px-5 sm:py-2.5 sm:text-sm"
            >
              إنهاء الاختبار
            </button>
          </div>
        </div>
        <div className="h-1 bg-white/10">
          <div className="h-full bg-gold-500 transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_300px]">
        <section className="space-y-4">
          <div className="card p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-brand-100 text-brand-800">{q.section}</span>
                <span className={`badge ${difficultyStyles[q.difficulty] ?? "bg-slate-100 text-slate-700"}`}>
                  {difficultyLabels[q.difficulty] ?? q.difficulty}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(q.id)}
                className={`btn btn-sm ${flags.includes(q.id) ? "bg-gold-500 text-brand-950" : "btn-outline"}`}
              >
                🚩 {flags.includes(q.id) ? "تمت العلامة" : "علّم للمراجعة"}
              </button>
            </div>

            {q.passage && (
              <div className="mb-5 rounded-2xl border border-brand-200 bg-brand-50 p-5 text-[15px] leading-8 text-brand-950">
                <div className="mb-2 text-xs font-black text-brand-600">النص</div>
                {q.passage}
              </div>
            )}

            <p className="whitespace-pre-line text-lg font-extrabold leading-9 text-brand-950 sm:text-xl">{q.text}</p>

            <div className="mt-6 space-y-3" role="radiogroup" aria-label="الخيارات">
              {q.options.map((opt, pos) => {
                const isSel = selected === opt.i;
                let style = "border-brand-100 bg-card hover:border-brand-400 hover:bg-brand-50";
                let badge = "bg-brand-100 text-brand-800";
                if (reveal) {
                  if (opt.i === reveal.correctIndex) {
                    style = "border-emerald-500 bg-emerald-50";
                    badge = "bg-emerald-500 text-primary-foreground";
                  } else if (isSel) {
                    style = "border-rose-500 bg-rose-50";
                    badge = "bg-rose-500 text-primary-foreground";
                  } else {
                    style = "border-brand-100 bg-card opacity-70";
                  }
                } else if (isSel) {
                  style = "border-brand-600 bg-brand-100 shadow-md shadow-brand-600/10";
                  badge = "bg-brand-700 text-primary-foreground";
                }
                return (
                  <button
                    key={opt.i}
                    type="button"
                    role="radio"
                    aria-checked={isSel}
                    onClick={() => choose(q, opt.i)}
                    disabled={Boolean(reveal)}
                    className={`flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-start transition ${style}`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black ${badge}`}>
                      {optionLetters[pos]}
                    </span>
                    <span className="flex-1 whitespace-pre-line text-base font-bold leading-7 text-brand-950">{opt.t}</span>
                  </button>
                );
              })}
            </div>

            {reveal && (
              <div
                className={`mt-5 rounded-2xl border p-5 ${selected === reveal.correctIndex ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}
              >
                <div className={`mb-1 font-black ${selected === reveal.correctIndex ? "text-emerald-700" : "text-rose-700"}`}>
                  {selected === reveal.correctIndex ? "✓ إجابة صحيحة" : "✗ إجابة خاطئة"}
                </div>
                {reveal.explanation && <p className="text-sm leading-7 text-slate-700">{reveal.explanation}</p>}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button type="button" className="btn btn-outline" disabled={current === 0} onClick={() => setCurrent((c) => Math.max(0, c - 1))}>
              → السابق
            </button>
            <span className="text-xs font-bold text-slate-500">{saveLabel}</span>
            {current < total - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}>
                التالي ←
              </button>
            ) : (
              <button type="button" className="btn btn-gold" onClick={() => setShowConfirm(true)}>
                مراجعة وإنهاء
              </button>
            )}
          </div>
          <p className="hidden text-center text-xs text-slate-400 lg:block">
            اختصارات: الأسهم للتنقل · أرقام 1–4 لاختيار الإجابة · F لوضع علامة مراجعة
          </p>
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-black text-brand-900">خريطة الأسئلة</h2>
              <span className="text-xs font-bold text-slate-500">
                {answeredCount}/{total}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((x, i) => {
                const done = answers[String(x.id)] !== undefined;
                const flagged = flags.includes(x.id);
                const isCurrent = i === current;
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-label={`السؤال ${i + 1}`}
                    className={`relative flex h-10 items-center justify-center rounded-lg text-sm font-black transition ${
                      done ? "bg-brand-700 text-primary-foreground" : "border-2 border-brand-100 bg-card text-brand-800 hover:border-brand-400"
                    } ${isCurrent ? "ring-4 ring-gold-400/70" : ""}`}
                  >
                    {i + 1}
                    {flagged && <span className="absolute -end-1 -top-1 text-xs">🚩</span>}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-brand-100 pt-3 text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-700" /> تمت الإجابة</div>
              <div className="flex items-center gap-2"><span className="h-3 w-3 rounded border-2 border-brand-200 bg-card" /> بدون إجابة</div>
              <div className="flex items-center gap-2"><span>🚩</span> معلّم للمراجعة ({flags.length})</div>
            </div>
          </div>
        </aside>
      </div>

      {error && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl bg-rose-600 px-4 py-3 text-center text-sm font-bold text-primary-foreground shadow-xl" role="alert">
          {error}
          <button type="button" className="ms-3 underline" onClick={() => setError("")}>إغلاق</button>
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-7">
            <h3 className="text-xl font-black text-brand-900">إنهاء الاختبار وتسليم الإجابات؟</h3>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-emerald-50 p-3">
                <div className="text-2xl font-black text-emerald-700">{answeredCount}</div>
                <div className="text-xs font-bold text-emerald-700">مُجاب</div>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <div className="text-2xl font-black text-rose-700">{unanswered}</div>
                <div className="text-xs font-bold text-rose-700">بدون إجابة</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <div className="text-2xl font-black text-amber-700">{flags.length}</div>
                <div className="text-xs font-bold text-amber-700">للمراجعة</div>
              </div>
            </div>
            {unanswered > 0 && (
              <p className="mt-4 text-sm font-semibold text-rose-600">لديك {unanswered} سؤال بدون إجابة، وسيُحتسب خطأً عند التسليم.</p>
            )}
            <div className="mt-6 flex gap-3">
              <button type="button" className="btn btn-primary flex-1" onClick={() => void submit()} disabled={submitting}>
                {submitting ? "جارٍ التسليم..." : "نعم، سلّم الآن"}
              </button>
              <button type="button" className="btn btn-outline flex-1" onClick={() => setShowConfirm(false)}>
                متابعة الحل
              </button>
            </div>
          </div>
        </div>
      )}

      {submitting && !showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/70 text-primary-foreground backdrop-blur-sm">
          <div className="text-center">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-gold-500" />
            <p className="font-black">جارٍ تصحيح الاختبار وإعداد النتيجة...</p>
          </div>
        </div>
      )}
    </div>
  );
}