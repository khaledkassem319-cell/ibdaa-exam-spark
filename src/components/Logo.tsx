import { useEffect, useState } from "react";

type MarkProps = { light?: boolean; className?: string };

export function LogoMark({ light = false, className }: MarkProps) {
  const c = light
    ? { book: "#ffffff", arrow: "#ffffff", b1: "#cfe2fa", b2: "#8fb9f0", b3: "#5b95e6" }
    : { book: "#0a1a6b", arrow: "#0a1a6b", b1: "#a9ccf5", b2: "#6aa2e6", b3: "#2b6fd6" };
  return (
    <svg
      viewBox="360 210 870 640"
      className={className}
      role="img"
      aria-label="شعار مدارس ريادة الأعمال"
    >
      <polygon points="375,277 745,480 745,830 375,640" fill={c.book} />
      <polygon points="768,578 893,512 893,748 768,830" fill={c.b1} />
      <polygon points="920,490 1028,432 1028,668 920,752" fill={c.b2} />
      <polygon points="1052,408 1140,358 1140,640 1052,688" fill={c.b3} />
      <polygon
        points="768,478 1100,303 1090,258 1213,227 1163,352 1140,332 768,550"
        fill={c.arrow}
      />
    </svg>
  );
}

type LogoProps = {
  src?: string | null;
  light?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  stacked?: boolean;
  name?: string;
  nameEn?: string;
  tagline?: string;
};

const sizes = {
  sm: { mark: "h-8 w-11", title: "text-sm", sub: "text-[8px]" },
  md: { mark: "h-11 w-14", title: "text-base", sub: "text-[9px]" },
  lg: { mark: "h-16 w-20", title: "text-xl", sub: "text-[11px]" },
  xl: { mark: "h-28 w-36", title: "text-3xl", sub: "text-sm" },
};

export function Logo({
  src,
  light = false,
  size = "md",
  showText = true,
  stacked = false,
  name = "مدارس ريادة الأعمال",
  nameEn = "BILINGUAL SCHOOLS OF ENTREPRENEURSHIP",
  tagline = "ثنائية اللغة",
}: LogoProps) {
  const s = sizes[size];
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const logoSrc = hydrated ? src : null;
  const displayName = hydrated ? name : "مدارس ريادة الأعمال";
  const displayNameEn = hydrated ? nameEn : "BILINGUAL SCHOOLS OF ENTREPRENEURSHIP";
  const displayTagline = hydrated ? tagline : "ثنائية اللغة";
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-2 sm:gap-3 ${stacked ? "flex-col text-center" : ""}`}
    >
      {logoSrc ? (
        <img
          src={logoSrc}
          alt={displayName}
          className={`${s.mark} object-contain ${light ? "rounded-lg bg-card p-1" : ""}`}
        />
      ) : (
        <LogoMark light={light} className={`${s.mark} shrink-0`} />
      )}
      {showText && (
        <span className={`flex min-w-0 flex-col leading-tight ${stacked ? "items-center" : ""}`}>
          <span
            className={`${s.title} truncate font-black ${light ? "text-primary-foreground" : "text-brand-900"}`}
          >
            {displayName}
          </span>
          <span
            dir="ltr"
            className={`${s.sub} mt-0.5 hidden truncate font-bold tracking-wide sm:block ${light ? "text-brand-200" : "text-brand-600"}`}
          >
            {displayNameEn}
          </span>
          {size !== "sm" && (
            <span
              className={`mt-0.5 truncate text-[11px] font-semibold ${light ? "text-brand-300" : "text-brand-500"}`}
            >
              {displayTagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
