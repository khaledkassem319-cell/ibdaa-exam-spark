import { ClientOnly } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <ClientOnly
        fallback={<div className="no-print h-[68px] border-b border-brand-100 bg-card" />}
      >
        <SiteHeader />
      </ClientOnly>
      <main className="min-h-[70vh]">{children}</main>
      <ClientOnly fallback={<div className="no-print" />}>
        <SiteFooter />
      </ClientOnly>
    </>
  );
}
