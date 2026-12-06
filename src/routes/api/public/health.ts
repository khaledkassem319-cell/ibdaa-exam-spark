import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { createPublicServerClient } = await import("@/lib/supabase-public.server");
          const supabase = createPublicServerClient();
          const { error } = await supabase.from("tracks").select("id").limit(1);
          if (error) return Response.json({ ok: false }, { status: 500 });
          return Response.json({ ok: true });
        } catch {
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});