import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSessionProfile, requestMigratedAccountSetup } from "@/lib/auth.functions";
import { formatAuthError, safeNext } from "@/lib/format";

const GRADES = [
  "الصف الثالث الابتدائي",
  "الصف السادس الابتدائي",
  "الصف الثالث المتوسط",
  "الصف الأول الثانوي",
  "الصف الثاني الثانوي",
  "الصف الثالث الثانوي",
  "خريج",
];

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const getProfileFn = useServerFn(getSessionProfile);
  const setupMigratedFn = useServerFn(requestMigratedAccountSetup);

  const [firstLoginMode, setFirstLoginMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [grade, setGrade] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isLogin = mode === "login";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const cleanEmail = email.trim().toLowerCase();

    if (firstLoginMode) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError("البريد الإلكتروني غير صحيح");
        return;
      }
      setPending(true);
      try {
        const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
        const res = await setupMigratedFn({ data: { email: cleanEmail, redirectTo } });
        if (!res.ok) setError(res.message);
        else setNotice(res.message);
      } catch {
        setError("تعذر إرسال رابط التحقق، حاول مرة أخرى");
      } finally {
        setPending(false);
      }
      return;
    }

    if (!cleanEmail || !password) {
      setError("أدخل البريد الإلكتروني وكلمة المرور");
      return;
    }

    if (!isLogin) {
      if (name.trim().length < 3) {
        setError("الاسم يجب ألا يقل عن 3 أحرف");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError("البريد الإلكتروني غير صحيح");
        return;
      }
      if (password.length < 8) {
        setError("كلمة المرور يجب ألا تقل عن 8 أحرف");
        return;
      }
      if (password !== confirm) {
        setError("كلمتا المرور غير متطابقتين");
        return;
      }
    }

    setPending(true);
    try {
      if (isLogin) {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) {
          setError(formatAuthError(signInErr, "بيانات الدخول غير صحيحة"));
          setPending(false);
          return;
        }
        const profile = await getProfileFn();
        if (profile && !profile.active) {
          await supabase.auth.signOut();
          setError("هذا الحساب موقوف، يرجى التواصل مع إدارة المدرسة");
          setPending(false);
          return;
        }
        queryClient.setQueryData(["session-user"], profile);
        const defaultTarget =
          profile?.role === "admin"
            ? "/admin"
            : profile?.role === "supervisor"
              ? "/supervisor"
              : "/dashboard";
        const target = safeNext(next, defaultTarget);
        await navigate({ href: target, replace: true });
      } else {
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              name: name.trim(),
              grade: grade.trim() || null,
              phone: phone.trim() || null,
            },
          },
        });
        if (signUpErr) {
          setError(
            formatAuthError(signUpErr, "تعذر إنشاء الحساب، تأكد من البيانات وحاول مرة أخرى"),
          );
          setPending(false);
          return;
        }
        if (signUpData.session) {
          const profile = await getProfileFn();
          queryClient.setQueryData(["session-user"], profile);
          const target = safeNext(next, "/dashboard");
          await navigate({ href: target, replace: true });
        } else if (
          signUpData.user &&
          Array.isArray(signUpData.user.identities) &&
          signUpData.user.identities.length === 0
        ) {
          setError("هذا البريد الإلكتروني مسجّل مسبقاً، جرّب تسجيل الدخول.");
          setPending(false);
        } else {
          setNotice("تم إنشاء الحساب بنجاح! تفقد بريدك الإلكتروني لتأكيد عنوانك ثم سجّل الدخول.");
          setPending(false);
        }
      }
    } catch {
      setError("حدث خطأ غير متوقع، حاول مرة أخرى");
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {!isLogin && !firstLoginMode && (
        <div>
          <label className="label" htmlFor="name">
            الاسم الكامل
          </label>
          <input
            id="name"
            name="name"
            required
            className="input"
            placeholder="اسم الطالب"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">
          البريد الإلكتروني
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          dir="ltr"
          className="input text-start"
          placeholder="name@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {!isLogin && !firstLoginMode && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="grade">
              الصف الدراسي
            </label>
            <select
              id="grade"
              name="grade"
              className="input"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            >
              <option value="">اختر الصف</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="phone">
              رقم الجوال (اختياري)
            </label>
            <input
              id="phone"
              name="phone"
              dir="ltr"
              className="input text-start"
              placeholder="05xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>
      )}
      {!firstLoginMode && (
        <div>
          <div className={isLogin ? "" : "grid gap-4 sm:grid-cols-2"}>
            <div>
              <label className="label" htmlFor="password">
                كلمة المرور
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                dir="ltr"
                className="input text-start"
                placeholder="••••••••"
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {!isLogin && (
              <div>
                <label className="label" htmlFor="confirm">
                  تأكيد كلمة المرور
                </label>
                <input
                  id="confirm"
                  name="confirm"
                  type="password"
                  required
                  dir="ltr"
                  className="input text-start"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            )}
          </div>
          {!isLogin && (
            <p className="mt-1.5 text-xs text-slate-500">
              8 أحرف على الأقل، ويُفضّل مزج حروف وأرقام وتجنّب الكلمات الشائعة (مثل 12345678).
            </p>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
        >
          {notice}
        </div>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full py-3 text-base">
        {pending
          ? "جارٍ المعالجة..."
          : firstLoginMode
            ? "إرسال رابط التحقق وتعيين كلمة المرور"
            : isLogin
              ? "تسجيل الدخول"
              : "إنشاء الحساب"}
      </button>

      {isLogin && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setFirstLoginMode((v) => !v);
              setError("");
              setNotice("");
            }}
            className="text-xs font-bold text-brand-600 hover:underline"
          >
            {firstLoginMode
              ? "العودة لتسجيل الدخول بكلمة المرور"
              : "مستخدم سابق أو نسيت كلمة المرور؟ تحقّق من بريدك واختر كلمة مرور جديدة"}
          </button>
        </div>
      )}

      <p className="text-center text-sm text-slate-600">
        {isLogin ? "ليس لديك حساب؟ " : "لديك حساب بالفعل؟ "}
        <Link
          to={isLogin ? "/register" : "/login"}
          search={next ? { next } : {}}
          className="font-bold text-brand-600 hover:underline"
        >
          {isLogin ? "سجّل الآن" : "سجّل الدخول"}
        </Link>
      </p>
    </form>
  );
}
