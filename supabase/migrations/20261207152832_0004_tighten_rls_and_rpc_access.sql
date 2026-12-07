REVOKE EXECUTE ON FUNCTION public.get_public_catalog_stats() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_catalog_stats() TO service_role;

-- announcements
DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
DROP POLICY IF EXISTS "Anyone can view published announcements" ON public.announcements;

CREATE POLICY "Anon can view published announcements"
ON public.announcements FOR SELECT TO anon
USING (published = true);

CREATE POLICY "Authenticated can view announcements"
ON public.announcements FOR SELECT TO authenticated
USING (published = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert announcements"
ON public.announcements FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update announcements"
ON public.announcements FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete announcements"
ON public.announcements FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- attempts
DROP POLICY IF EXISTS "Admins can view all attempts" ON public.attempts;
DROP POLICY IF EXISTS "Users can view own attempts" ON public.attempts;

CREATE POLICY "Users or admins can view attempts"
ON public.attempts FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- exam_questions
DROP POLICY IF EXISTS "Admins can manage exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Anyone can view published exam questions" ON public.exam_questions;

CREATE POLICY "Anon can view published exam questions"
ON public.exam_questions FOR SELECT TO anon
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.published = true));

CREATE POLICY "Authenticated can view exam questions"
ON public.exam_questions FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.published = true)
  OR public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can insert exam questions"
ON public.exam_questions FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update exam questions"
ON public.exam_questions FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete exam questions"
ON public.exam_questions FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- exams
DROP POLICY IF EXISTS "Admins can manage all exams" ON public.exams;
DROP POLICY IF EXISTS "Anyone can view published exams" ON public.exams;

CREATE POLICY "Anon can view published exams"
ON public.exams FOR SELECT TO anon
USING (published = true);

CREATE POLICY "Authenticated can view exams"
ON public.exams FOR SELECT TO authenticated
USING (published = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert exams"
ON public.exams FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update exams"
ON public.exams FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete exams"
ON public.exams FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- profiles
DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users or admins can view profiles"
ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users or admins can update profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert profiles"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete profiles"
ON public.profiles FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- questions
DROP POLICY IF EXISTS "Admins can manage all questions" ON public.questions;
DROP POLICY IF EXISTS "Authenticated users can view active questions" ON public.questions;

CREATE POLICY "Authenticated can view questions"
ON public.questions FOR SELECT TO authenticated
USING (active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert questions"
ON public.questions FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update questions"
ON public.questions FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete questions"
ON public.questions FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- sections
DROP POLICY IF EXISTS "Admins can manage sections" ON public.sections;
DROP POLICY IF EXISTS "Anyone can view sections" ON public.sections;

CREATE POLICY "Anon can view sections"
ON public.sections FOR SELECT TO anon
USING (true);

CREATE POLICY "Authenticated can view sections"
ON public.sections FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Admins can insert sections"
ON public.sections FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update sections"
ON public.sections FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete sections"
ON public.sections FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- settings
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
DROP POLICY IF EXISTS "Anyone can view settings" ON public.settings;

CREATE POLICY "Anon can view public settings"
ON public.settings FOR SELECT TO anon
USING (
  key IN (
    'siteName', 'schoolName', 'schoolNameEn', 'tagline', 'logoUrl',
    'heroTitle', 'heroSubtitle', 'phone', 'email', 'whatsapp', 'address', 'footerNote'
  )
);

CREATE POLICY "Authenticated can view settings"
ON public.settings FOR SELECT TO authenticated
USING (
  key IN (
    'siteName', 'schoolName', 'schoolNameEn', 'tagline', 'logoUrl',
    'heroTitle', 'heroSubtitle', 'phone', 'email', 'whatsapp', 'address', 'footerNote'
  )
  OR public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can insert settings"
ON public.settings FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update settings"
ON public.settings FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete settings"
ON public.settings FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- tracks
DROP POLICY IF EXISTS "Admins can manage tracks" ON public.tracks;
DROP POLICY IF EXISTS "Anyone can view tracks" ON public.tracks;

CREATE POLICY "Anon can view tracks"
ON public.tracks FOR SELECT TO anon
USING (true);

CREATE POLICY "Authenticated can view tracks"
ON public.tracks FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Admins can insert tracks"
ON public.tracks FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update tracks"
ON public.tracks FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete tracks"
ON public.tracks FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- user_roles
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;

CREATE POLICY "Users or admins can view roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
