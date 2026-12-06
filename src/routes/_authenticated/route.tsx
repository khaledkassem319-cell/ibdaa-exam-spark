import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sessionQueryOptions, settingsQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/login", search: { next: location.href } });
    }
    const profile = await context.queryClient.ensureQueryData(sessionQueryOptions);
    if (profile && !profile.active) {
      await supabase.auth.signOut();
      throw redirect({ to: "/login" });
    }
    await context.queryClient.ensureQueryData(settingsQueryOptions);
    return { profile };
  },
  component: () => <Outlet />,
});