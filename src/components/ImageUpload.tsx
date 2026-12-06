import { useRef, useState } from "react";

export function ImageUpload({
  value,
  onChange,
  maxSize = 1400,
  format = "jpeg",
  label = "الصورة",
}: {
  value: string;
  onChange: (next: string) => void;
  maxSize?: number;
  format?: "jpeg" | "png";
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("الملف المختار ليس صورة");
      return;
    }
    setBusy(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setBusy(false);
      setError("تعذّرت قراءة الملف");
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setBusy(false);
        setError("تعذّر تحميل الصورة");
      };
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setBusy(false);
          return;
        }
        if (format === "jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        const url = format === "png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.82);
        if (url.length > 4_000_000) setError("حجم الصورة كبير جداً، اختر صورة أصغر");
        else onChange(url);
        setBusy(false);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? "جارٍ المعالجة..." : `📤 رفع ${label}`}
        </button>
        {value && (
          <button type="button" className="btn btn-ghost btn-sm text-rose-600" onClick={() => onChange("")}>
            إزالة
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <input
        type="text"
        className="input"
        dir="ltr"
        placeholder="أو الصق رابط الصورة https://..."
        value={value.startsWith("data:") ? "" : value}
        onChange={(e) => onChange(e.target.value.trim())}
      />
      {value && (
        <div className="overflow-hidden rounded-xl border border-brand-100 bg-brand-50 p-2">
          <img src={value} alt="معاينة" className="max-h-40 rounded-lg object-contain" />
        </div>
      )}
      {error && <p className="text-sm font-bold text-rose-600">{error}</p>}
    </div>
  );
}