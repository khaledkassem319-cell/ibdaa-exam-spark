import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { SiteFrame } from "@/components/SiteFrame";
import { supabase } from "@/integrations/supabase/client";
import { formatAuthError } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة | منصة مدرسة ريادة الأعمال" },
      { name: "description", content: "اختر كلمة مرور جديدة لحسابك بعد التحقق من البريد الإلكتروني." },
      { property: "og:title", content: "تعيين كلمة مرور جديدة" },
      { property: "og:description", content: "تعيين كلمة مرور جديدة لحسابك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("كلمة المرور يجب ألا تقل عن 8 أحرف");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }
    setPending(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (err) {
      setError(
        formatAuthError(err, "تعذر تحديث كلمة المرور. تأكد من فتح الرابط من بريدك الإلكتروني."),
      );
      return;
    }
    setDone(true);
    setTimeout(() => {
      void navigate({ to: "/dashboard", replace: true });
    }, 1200);
  }

  return (
    <SiteFrame>
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="card rounded-3xl p-8">
          <h1 className="text-2xl font-black text-brand-900">تعيين كلمة مرور جديدة</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">
            تم التحقق من بريدك الإلكتروني. اختر كلمة مرور جديدة لحسابك للمتابعة.
          </p>
          {done ? (
            <div className="rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
              ✓ تم تحديث كلمة المرور بنجاح! جارٍ تحويلك إلى لوحتك...
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="label" htmlFor="new-password">كلمة المرور الجديدة</label>
                <input
                  id="new-password"
                  type="password"
                  required
                  dir="ltr"
                  className="input text-start"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  8 أحرف على الأقل، ويُفضّل مزج حروف وأرقام وتجنّب الأرقام المتسلسلة أو المتكررة.
                </p>
              </div>
              <div>
                <label className="label" htmlFor="confirm-password">تأكيد كلمة المرور</label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  dir="ltr"
                  className="input text-start"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
              {error && (
                <div role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                  {error}
                </div>
              )}
              <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
                {pending ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
              </button>
            </form>
          )}
        </div>
      </div>
    </SiteFrame>
  );
}