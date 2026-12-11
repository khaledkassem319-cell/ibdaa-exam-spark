import type { getSupervisorStudentReport } from "@/lib/supervisor.functions";

type ReportData = NonNullable<Awaited<ReturnType<typeof getSupervisorStudentReport>>>;

export async function downloadStudentReportPdf(report: ReportData, element: HTMLElement) {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const canvas = await toCanvas(element, {
    pixelRatio: 1.6,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const margin = 10;
  const imageWidth = 190;
  const pageImageHeight = 277;
  const sliceHeight = Math.floor(canvas.width * (pageImageHeight / imageWidth));
  let offset = 0;
  let page = 0;

  while (offset < canvas.height) {
    const currentHeight = Math.min(sliceHeight, canvas.height - offset);
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = currentHeight;
    const context = pageCanvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(
      canvas,
      0,
      offset,
      canvas.width,
      currentHeight,
      0,
      0,
      canvas.width,
      currentHeight,
    );
    if (page > 0) doc.addPage();
    doc.addImage(
      pageCanvas.toDataURL("image/jpeg", 0.94),
      "JPEG",
      margin,
      margin,
      imageWidth,
      (currentHeight / canvas.width) * imageWidth,
      undefined,
      "FAST",
    );
    offset += currentHeight;
    page += 1;
  }
  doc.save(`student-report-${report.student.id}.pdf`);
}
