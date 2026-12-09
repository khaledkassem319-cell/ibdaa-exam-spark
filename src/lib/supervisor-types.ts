export type StudentStatus = "active" | "suspended" | "banned";

export interface StudentExamItem {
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
  supervisorName?: string;
}
