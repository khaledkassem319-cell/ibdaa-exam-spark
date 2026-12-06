export const difficultyLabels: Record<string, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

export const difficultyStyles: Record<string, string> = {
  easy: "bg-emerald-100 text-emerald-800",
  medium: "bg-amber-100 text-amber-800",
  hard: "bg-rose-100 text-rose-800",
};

export const optionLetters = ["أ", "ب", "ج", "د", "هـ", "و"];

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function fmtShortDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m === 0) return `${sec} ثانية`;
  return sec === 0 ? `${m} دقيقة` : `${m} دقيقة و${sec} ثانية`;
}

export function scoreTone(pct: number): {
  text: string;
  bg: string;
  stroke: string;
  label: string;
} {
  if (pct >= 85)
    return { text: "text-emerald-700", bg: "bg-emerald-100", stroke: "#059669", label: "ممتاز" };
  if (pct >= 70)
    return { text: "text-brand-700", bg: "bg-brand-100", stroke: "#2b6fd6", label: "جيد جداً" };
  if (pct >= 50)
    return { text: "text-amber-700", bg: "bg-amber-100", stroke: "#d97706", label: "مقبول" };
  return { text: "text-rose-700", bg: "bg-rose-100", stroke: "#e11d48", label: "يحتاج تحسين" };
}

export function predictScore(weighted: number, scale: string): number {
  return scale === "scaled" ? Math.round(50 + 50 * weighted) : Math.round(weighted * 100);
}

export function shuffleArr<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

export function toInt(v: string | number | null | undefined, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}