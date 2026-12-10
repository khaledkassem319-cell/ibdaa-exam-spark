import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { formatAuthError, predictScore, safeLinkUrl, safeNext, scoreTone } from "@/lib/format";
import { routeTree } from "@/routeTree.gen";

describe("Migrated school testing platform routes and rules", () => {
  it("matches every migrated public, student, and admin route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const paths = [
      "/",
      "/exams",
      "/exams/1",
      "/tracks/nafes",
      "/login",
      "/register",
      "/auth/callback",
      "/reset-password",
      "/dashboard",
      "/bank",
      "/training",
      "/attempt/1",
      "/results/1",
      "/admin",
      "/admin/questions",
      "/admin/questions/new",
      "/admin/questions/1",
      "/admin/questions/import",
      "/admin/exams",
      "/admin/exams/new",
      "/admin/exams/1",
      "/admin/announcements",
      "/admin/students",
      "/admin/supervisors",
      "/supervisor",
      "/supervisor/exams",
      "/supervisor/exams/new",
      "/supervisor/zoom",
      "/supervisor/students/00000000-0000-0000-0000-000000000000",
      "/admin/results",
      "/admin/settings",
    ];
    for (const p of paths) {
      const matches = router.matchRoutes(p);
      expect(matches.at(-1)?.routeId, `route ${p} should match`).not.toBe(rootRouteId);
    }
  });

  it("computes scaled and percent predicted scores accurately", () => {
    expect(predictScore(0.8, "scaled")).toBe(90);
    expect(predictScore(0, "scaled")).toBe(50);
    expect(predictScore(0.8, "percent")).toBe(80);
  });

  it("blocks open-redirect paths in safeNext", () => {
    expect(safeNext("/dashboard", "/")).toBe("/dashboard");
    expect(safeNext("//evil.example", "/dashboard")).toBe("/dashboard");
    expect(safeNext("https://evil.example", "/dashboard")).toBe("/dashboard");
    expect(safeNext("/\\evil", "/dashboard")).toBe("/dashboard");
  });

  it("classifies score tones by thresholds", () => {
    expect(scoreTone(90).label).toBe("ممتاز");
    expect(scoreTone(75).label).toBe("جيد جداً");
    expect(scoreTone(55).label).toBe("مقبول");
    expect(scoreTone(40).label).toBe("يحتاج تحسين");
  });

  it("translates weak/pwned password and auth errors into clear Arabic messages", () => {
    expect(
      formatAuthError(
        { code: "weak_password", message: "Password is known to be weak and easy to guess" },
        "خطأ",
      ),
    ).toContain("ضعيفة");
    expect(
      formatAuthError({ code: "email_not_confirmed", message: "Email not confirmed" }, "خطأ"),
    ).toContain("تأكيد بريدك");
    expect(
      formatAuthError({ code: "user_already_exists", message: "User already registered" }, "خطأ"),
    ).toContain("مسجّل مسبقاً");
  });

  it("allows only safe relative or http(s) URLs in safeLinkUrl", () => {
    expect(safeLinkUrl("/exams")).toBe("/exams");
    expect(safeLinkUrl("/training?track=nafes")).toBe("/training?track=nafes");
    expect(safeLinkUrl("https://example.com/news")).toBe("https://example.com/news");
    expect(safeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(safeLinkUrl("//evil.example")).toBeNull();
  });
});
