import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { settingsQueryOptions } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import { Logo } from "@/components/Logo";

const TRACK_LINKS = [
  { slug: "nafes", label: "اختبارات نافس" },
  { slug: "qudrat-verbal", label: "القدرات — اللفظي" },
  { slug: "qudrat-quant", label: "القدرات — الكمي" },
  { slug: "central", label: "الاختبارات المركزية" },
  { slug: "tahsili", label: "الاختبار التحصيلي" },
];

export function SiteFooter() {
  const { data } = useQuery(settingsQueryOptions);
  const s = data ?? DEFAULT_SETTINGS;

  return (
    <footer className="no-print mt-20 bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <Logo
            light
            src={s.logoUrl || null}
            name={s.schoolName}
            nameEn={s.schoolNameEn}
            tagline={s.tagline}
            size="lg"
          />
          <p className="mt-4 max-w-sm text-sm leading-7 text-brand-200">
            {s.siteName} — بيئة تعليمية رقمية متكاملة تُعدّ طلابنا لاجتياز الاختبارات الوطنية بثقة وتميّز.
          </p>
        </div>
        <div>
          <h3 className="mb-4 text-base font-black text-primary-foreground">المسارات</h3>
          <ul className="space-y-2.5 text-sm">
            {TRACK_LINKS.map((l) => (
              <li key={l.slug}>
                <Link
                  to="/tracks/$slug"
                  params={{ slug: l.slug }}
                  className="text-brand-200 transition hover:text-primary-foreground"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-base font-black text-primary-foreground">روابط وتواصل</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/exams" className="text-brand-200 hover:text-primary-foreground">
                الاختبارات المحاكية
              </Link>
            </li>
            <li>
              <Link to="/training" className="text-brand-200 hover:text-primary-foreground">
                التدريب الذكي
              </Link>
            </li>
            <li>
              <Link to="/bank" className="text-brand-200 hover:text-primary-foreground">
                بنك الأسئلة
              </Link>
            </li>
            {s.phone && (
              <li className="text-brand-200">
                📞 <span dir="ltr">{s.phone}</span>
              </li>
            )}
            {s.email && (
              <li className="text-brand-200">
                ✉️ <span dir="ltr">{s.email}</span>
              </li>
            )}
            {s.whatsapp && (
              <li className="text-brand-200">
                💬 واتساب: <span dir="ltr">{s.whatsapp}</span>
              </li>
            )}
            {s.address && <li className="text-brand-200">📍 {s.address}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-brand-300">
        {s.footerNote}
      </div>
    </footer>
  );
}