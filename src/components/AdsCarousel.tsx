import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { safeLinkUrl } from "@/lib/format";

export interface Slide {
  id: number;
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
}

const GRADIENTS = [
  "from-brand-900 via-brand-800 to-brand-600",
  "from-brand-950 via-brand-900 to-brand-700",
  "from-brand-800 via-brand-700 to-brand-500",
];

export function AdsCarousel({ slides }: { slides: Slide[] }) {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  if (slides.length === 0) return null;
  const go = (n: number) => setIndex((n + slides.length) % slides.length);

  return (
    <div
      className="relative overflow-hidden rounded-3xl shadow-xl shadow-brand-900/15"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      <div className="relative h-[260px] sm:h-[320px] md:h-[360px]">
        {slides.map((s, i) => {
          const safeUrl = safeLinkUrl(s.linkUrl);
          const external = Boolean(safeUrl && !safeUrl.startsWith("/"));
          return (
            <div
              key={s.id}
              className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
              aria-hidden={i !== index}
            >
              {s.imageUrl ? (
                <img src={s.imageUrl} alt={s.title} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <div className={`absolute inset-0 bg-gradient-to-br ${GRADIENTS[i % GRADIENTS.length]}`}>
                  <div className="dots-bg absolute inset-0 opacity-60" />
                  <div className="absolute -start-20 -top-20 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-l from-brand-950/85 via-brand-950/55 to-transparent" />
              <div className="relative flex h-full max-w-2xl flex-col justify-center gap-3 px-8 py-8 text-primary-foreground sm:px-14">
                <span className="badge w-fit bg-gold-500 text-brand-950">📢 إعلان</span>
                <h3 className="text-2xl font-black leading-tight sm:text-3xl md:text-4xl">{s.title}</h3>
                {s.body && <p className="line-clamp-3 text-sm leading-7 text-brand-100 sm:text-base">{s.body}</p>}
                {safeUrl &&
                  (external ? (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-1 w-fit">
                      {s.linkLabel || "اعرف المزيد"} ←
                    </a>
                  ) : (
                    <a
                      href={safeUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        void navigate({ href: safeUrl });
                      }}
                      className="btn btn-gold mt-1 w-fit"
                    >
                      {s.linkLabel || "اعرف المزيد"} ←
                    </a>
                  ))}
              </div>
            </div>
          );
        })}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="السابق"
            className="absolute start-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-xl text-primary-foreground backdrop-blur transition hover:bg-white/40"
          >
            ›
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="التالي"
            className="absolute end-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-xl text-primary-foreground backdrop-blur transition hover:bg-white/40"
          >
            ‹
          </button>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`الانتقال إلى الإعلان ${i + 1}`}
                className={`h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-gold-500" : "w-2.5 bg-white/50 hover:bg-white/80"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}