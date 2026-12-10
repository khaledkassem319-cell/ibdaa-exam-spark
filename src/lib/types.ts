export interface AttemptSnapshotItem {
  id: number;
  order: number[];
}

export interface RunnerQuestion {
  id: number;
  text: string;
  passage: string | null;
  section: string;
  difficulty: string;
  options: { i: number; t: string }[];
}

export interface Reveal {
  correctIndex: number;
  explanation: string | null;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin" | "supervisor";
  grade: string | null;
  phone: string | null;
  active: boolean;
}

export interface TrackPerformance {
  trackId: number;
  slug: string;
  name: string;
  shortName: string;
  icon: string;
  scoreScale: string;
  presented: number;
  correct: number;
  accuracy: number;
  weighted: number;
  predicted: number;
  confidence: "low" | "medium" | "high";
}

export interface SectionPerformance {
  sectionId: number;
  name: string;
  trackSlug: string;
  trackShort: string;
  presented: number;
  correct: number;
  accuracy: number;
}

export interface PublishedExam {
  id: number;
  title: string;
  description: string;
  trackId: number;
  trackName: string;
  trackSlug: string;
  trackIcon: string;
  durationMinutes: number;
  passPercent: number;
  qCount: number;
}
