import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { startExamAttempt } from "@/lib/attempts.functions";

export function StartExamButton({
  examId,
  loggedIn,
  label = "ابدأ الاختبار",
  className = "btn btn-gold px-8 py-3 text-base",
}: {
  examId: number;
  loggedIn: boolean;
  label?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const startFn = useServerFn(startExamAttempt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!loggedIn) {
    return (
      <Link to="/login" search={{ next: `/exams/${examId}` }} className={className}>
        سجّل الدخول للبدء
      </Link>
    );
  }

  async function start() {
    setLoading(true);
    setError("");
    try {
      const res = await startFn({ data: { examId } });
      if ("error" in res) throw new Error(res.error);
      await navigate({ to: "/attempt/$id", params: { id: String(res.id) } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر بدء الاختبار");
      setLoading(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void start()} disabled={loading} className={className}>
        {loading ? "جارٍ التجهيز..." : label}
      </button>
      {error && <p className="mt-2 text-sm font-bold text-rose-600">{error}</p>}
    </div>
  );
}