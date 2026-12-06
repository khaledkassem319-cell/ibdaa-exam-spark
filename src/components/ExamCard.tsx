import { Link } from "@tanstack/react-router";
import type { PublishedExam } from "@/lib/types";

export function ExamCard({ exam }: { exam: PublishedExam }) {
  return (
    <div className="card flex flex-col p-6 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-brand-900/10">
      <div className="mb-3 flex items-center justify-between">
        <span className="badge bg-brand-100 text-brand-700">
          {exam.trackIcon} {exam.trackName}
        </span>
        <span className="text-xs font-bold text-slate-500">النجاح ≥ {exam.passPercent}%</span>
      </div>
      <h3 className="text-lg font-black leading-snug text-brand-900">{exam.title}</h3>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-7 text-slate-600">{exam.description}</p>
      <div className="mt-4 flex items-center gap-4 text-sm font-bold text-brand-800">
        <span>📝 {exam.qCount} سؤال</span>
        <span>⏱ {exam.durationMinutes} دقيقة</span>
      </div>
      <Link to="/exams/$id" params={{ id: String(exam.id) }} className="btn btn-primary mt-5 w-full">
        عرض الاختبار
      </Link>
    </div>
  );
}