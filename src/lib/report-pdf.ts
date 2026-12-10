import type { getSupervisorStudentReport } from "@/lib/supervisor.functions";
import cairoRegularUrl from "@/assets/Cairo-Regular.ttf?url";
import cairoBoldUrl from "@/assets/Cairo-Bold.ttf?url";

type ReportData = NonNullable<Awaited<ReturnType<typeof getSupervisorStudentReport>>>;

async function fontAsBase64(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Font download failed");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)),
    );
  }
  return btoa(binary);
}

export async function downloadStudentReportPdf(report: ReportData) {
  const [{ jsPDF }, regular, bold] = await Promise.all([
    import("jspdf"),
    fontAsBase64(cairoRegularUrl),
    fontAsBase64(cairoBoldUrl),
  ]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.addFileToVFS("Cairo-Regular.ttf", regular);
  doc.addFont("Cairo-Regular.ttf", "Cairo", "normal");
  doc.addFileToVFS("Cairo-Bold.ttf", bold);
  doc.addFont("Cairo-Bold.ttf", "Cairo", "bold");
  doc.setLanguage("ar");
  const width = 210;
  const right = 190;
  let y = 24;

  const ensureSpace = (needed: number) => {
    if (y + needed <= 280) return;
    doc.addPage();
    y = 22;
  };
  const heading = (text: string, size = 16) => {
    ensureSpace(14);
    doc.setFont("Cairo", "bold");
    doc.setFontSize(size);
    doc.setTextColor(23, 37, 84);
    doc.text(text, right, y, { align: "right" });
    y += 9;
  };
  const paragraph = (text: string, options?: { bold?: boolean; size?: number; gap?: number }) => {
    const size = options?.size ?? 11;
    doc.setFont("Cairo", options?.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(40, 50, 70);
    const lines = doc.splitTextToSize(text, 170) as string[];
    ensureSpace(lines.length * 6 + 3);
    doc.text(lines, right, y, { align: "right", lineHeightFactor: 1.5 });
    y += lines.length * 6 + (options?.gap ?? 3);
  };
  const metric = (label: string, value: string) =>
    paragraph(`${label}: ${value}`, { bold: true, gap: 1 });

  doc.setFillColor(23, 37, 84);
  doc.rect(0, 0, width, 16, "F");
  heading("تقرير مستوى ومهارات الطالب", 18);
  paragraph(report.student.name, { bold: true, size: 16 });
  paragraph(`${report.student.grade ?? "طالب"} — أعدّه ${report.supervisorName}`, { size: 10 });
  paragraph(
    `تاريخ التقرير: ${new Intl.DateTimeFormat("ar", { dateStyle: "long" }).format(new Date(report.generatedAt))}`,
    { size: 10 },
  );
  y += 3;

  heading("ملخص الأداء");
  metric("متوسط النتائج", `${Math.round(report.perf.avgScore)}%`);
  metric(
    "دقة الإجابات",
    `${report.perf.totalPresented ? Math.round((report.perf.totalCorrect / report.perf.totalPresented) * 100) : 0}%`,
  );
  metric("المحاولات المكتملة", String(report.perf.attemptCount));
  metric("الأسئلة المحلولة", String(report.perf.totalPresented));
  y += 4;

  heading("المستوى حسب المسار");
  if (!report.perf.perTrack.length) paragraph("لا توجد نتائج مكتملة بعد.");
  for (const track of report.perf.perTrack) {
    paragraph(
      `${track.icon} ${track.name}: ${track.predicted}${track.scoreScale === "scaled" ? " من 100" : "%"} — دقة ${Math.round(track.accuracy * 100)}% (${track.correct}/${track.presented})`,
      { bold: true, gap: 2 },
    );
  }
  y += 3;

  heading("تحليل المهارات والأقسام");
  if (!report.perf.perSection.length) paragraph("لم تُسجّل مهارات بعد.");
  for (const section of report.perf.perSection) {
    paragraph(
      `${section.name} — ${section.trackShort}: ${Math.round(section.accuracy * 100)}% (${section.correct}/${section.presented})`,
      { gap: 1 },
    );
  }
  y += 4;

  heading("نقاط القوة");
  if (!report.strengths.length) paragraph("تظهر نقاط القوة بعد إكمال المزيد من الأسئلة.");
  for (const section of report.strengths)
    paragraph(`• ${section.name}: ${Math.round(section.accuracy * 100)}%`, { gap: 1 });
  y += 3;
  heading("مهارات تحتاج تطويراً");
  if (!report.weaknesses.length) paragraph("لا توجد مهارات منخفضة حالياً.");
  for (const section of report.weaknesses)
    paragraph(`• ${section.name}: ${Math.round(section.accuracy * 100)}%`, { gap: 1 });
  y += 3;

  if (report.recommendations.length) {
    heading("التوصيات");
    report.recommendations.forEach((recommendation, index) =>
      paragraph(`${index + 1}. ${recommendation}`, { gap: 2 }),
    );
    y += 3;
  }

  heading("سجل الاختبارات والتدريبات");
  if (!report.attempts.length) paragraph("لا توجد محاولات مكتملة بعد.");
  for (const attempt of report.attempts) {
    const date = attempt.submittedAt
      ? new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(new Date(attempt.submittedAt))
      : "—";
    paragraph(
      `${attempt.title} — ${date}: ${Math.round(attempt.scorePercent)}% (${attempt.correct}/${attempt.total})`,
      { gap: 2 },
    );
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("Cairo", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 110, 130);
    doc.text(`صفحة ${page} من ${pages}`, 105, 291, { align: "center" });
  }
  doc.save(`student-report-${report.student.id}.pdf`);
}
