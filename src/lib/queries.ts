import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getSessionProfile } from "@/lib/auth.functions";
import {
  getCatalog,
  getHomeStats,
  getPublicAnnouncements,
  getPublishedExams,
  getSiteSettings,
} from "@/lib/public.functions";
import type { SessionUser } from "@/lib/types";

export const settingsQueryOptions = queryOptions({
  queryKey: ["site-settings"],
  queryFn: () => getSiteSettings(),
  staleTime: 60_000,
});

export const catalogQueryOptions = queryOptions({
  queryKey: ["catalog"],
  queryFn: () => getCatalog(),
  staleTime: 30_000,
});

export const homeStatsQueryOptions = queryOptions({
  queryKey: ["home-stats"],
  queryFn: () => getHomeStats(),
  staleTime: 30_000,
});

export const announcementsQueryOptions = queryOptions({
  queryKey: ["public-announcements"],
  queryFn: () => getPublicAnnouncements(),
  staleTime: 30_000,
});

export const publishedExamsQueryOptions = queryOptions({
  queryKey: ["published-exams"],
  queryFn: () => getPublishedExams(),
  staleTime: 30_000,
});

export const sessionQueryOptions = queryOptions({
  queryKey: ["session-user"],
  queryFn: async (): Promise<SessionUser | null> => {
    if (typeof window === "undefined") return null;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    try {
      return await getSessionProfile();
    } catch {
      return null;
    }
  },
  staleTime: 30_000,
});