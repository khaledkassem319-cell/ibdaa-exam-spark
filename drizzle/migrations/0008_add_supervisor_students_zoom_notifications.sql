ALTER TABLE public.exams ADD COLUMN IF NOT EXISTS supervisor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS exams_supervisor_id_idx ON public.exams(supervisor_id);

CREATE TABLE public.supervisor_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supervisor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supervisor_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supervisor_students TO authenticated;
GRANT ALL ON public.supervisor_students TO service_role;
ALTER TABLE public.supervisor_students ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.zoom_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supervisor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  notify_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.zoom_meetings TO authenticated;
GRANT ALL ON public.zoom_meetings TO service_role;
ALTER TABLE public.zoom_meetings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.zoom_meeting_recipients (
  meeting_id uuid NOT NULL REFERENCES public.zoom_meetings(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (meeting_id, student_id)
);
GRANT SELECT, INSERT, DELETE ON public.zoom_meeting_recipients TO authenticated;
GRANT ALL ON public.zoom_meeting_recipients TO service_role;
ALTER TABLE public.zoom_meeting_recipients ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  meeting_id uuid NOT NULL REFERENCES public.zoom_meetings(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  url text NOT NULL,
  available_at timestamptz NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (meeting_id, user_id)
);
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX notifications_user_available_idx ON public.notifications(user_id, available_at, read_at);

CREATE OR REPLACE FUNCTION public.is_supervisor_student(_supervisor_id uuid, _student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.supervisor_students
    WHERE supervisor_id = _supervisor_id AND student_id = _student_id
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_supervisor_student(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_supervisor_student(uuid, uuid) TO authenticated, service_role;

CREATE POLICY "Supervisor scope can view assignments"
ON public.supervisor_students FOR SELECT TO authenticated
USING (supervisor_id = auth.uid() OR student_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert supervisor assignments"
ON public.supervisor_students FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update supervisor assignments"
ON public.supervisor_students FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete supervisor assignments"
ON public.supervisor_students FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Users or admins can view profiles" ON public.profiles;
CREATE POLICY "Users or admins can view profiles"
ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.is_supervisor_student(auth.uid(), id));

DROP POLICY IF EXISTS "Users or admins can view attempts" ON public.attempts;
CREATE POLICY "Users or admins can view attempts"
ON public.attempts FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR (user_id IS NOT NULL AND public.is_supervisor_student(auth.uid(), user_id)));

DROP POLICY IF EXISTS "Anon can view published exams" ON public.exams;
DROP POLICY IF EXISTS "Authenticated can view exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can insert exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can update exams" ON public.exams;
DROP POLICY IF EXISTS "Admins can delete exams" ON public.exams;
CREATE POLICY "Anon can view published exams"
ON public.exams FOR SELECT TO anon USING (published = true AND supervisor_id IS NULL);
CREATE POLICY "Authenticated can view exams"
ON public.exams FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR supervisor_id = auth.uid()
  OR (published = true AND (supervisor_id IS NULL OR EXISTS (SELECT 1 FROM public.supervisor_students ss WHERE ss.supervisor_id = exams.supervisor_id AND ss.student_id = auth.uid())))
);
CREATE POLICY "Admins and supervisors can insert exams"
ON public.exams FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR (public.has_role(auth.uid(), 'supervisor') AND supervisor_id = auth.uid()));
CREATE POLICY "Admins and supervisors can update exams"
ON public.exams FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR supervisor_id = auth.uid())
WITH CHECK (public.has_role(auth.uid(), 'admin') OR supervisor_id = auth.uid());
CREATE POLICY "Admins and supervisors can delete exams"
ON public.exams FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR supervisor_id = auth.uid());

DROP POLICY IF EXISTS "Anon can view published exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Authenticated can view exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Admins can insert exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Admins can update exam questions" ON public.exam_questions;
DROP POLICY IF EXISTS "Admins can delete exam questions" ON public.exam_questions;
CREATE POLICY "Anon can view published exam questions"
ON public.exam_questions FOR SELECT TO anon
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.published = true AND e.supervisor_id IS NULL));
CREATE POLICY "Authenticated can view exam questions"
ON public.exam_questions FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND (public.has_role(auth.uid(), 'admin') OR e.supervisor_id = auth.uid() OR (e.published = true AND (e.supervisor_id IS NULL OR public.is_supervisor_student(e.supervisor_id, auth.uid()))))));
CREATE POLICY "Admins and supervisors can insert exam questions"
ON public.exam_questions FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND (public.has_role(auth.uid(), 'admin') OR e.supervisor_id = auth.uid())));
CREATE POLICY "Admins and supervisors can update exam questions"
ON public.exam_questions FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND (public.has_role(auth.uid(), 'admin') OR e.supervisor_id = auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND (public.has_role(auth.uid(), 'admin') OR e.supervisor_id = auth.uid())));
CREATE POLICY "Admins and supervisors can delete exam questions"
ON public.exam_questions FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND (public.has_role(auth.uid(), 'admin') OR e.supervisor_id = auth.uid())));

CREATE POLICY "Supervisors and admins can view zoom meetings"
ON public.zoom_meetings FOR SELECT TO authenticated
USING (supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Supervisors can insert zoom meetings"
ON public.zoom_meetings FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'supervisor') AND supervisor_id = auth.uid());
CREATE POLICY "Supervisors and admins can update zoom meetings"
ON public.zoom_meetings FOR UPDATE TO authenticated
USING (supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Supervisors and admins can delete zoom meetings"
ON public.zoom_meetings FOR DELETE TO authenticated
USING (supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Supervisors and admins can view zoom recipients"
ON public.zoom_meeting_recipients FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.zoom_meetings z WHERE z.id = meeting_id AND (z.supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Supervisors can insert zoom recipients"
ON public.zoom_meeting_recipients FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.zoom_meetings z WHERE z.id = meeting_id AND z.supervisor_id = auth.uid()) AND public.is_supervisor_student(auth.uid(), student_id));
CREATE POLICY "Supervisors and admins can delete zoom recipients"
ON public.zoom_meeting_recipients FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.zoom_meetings z WHERE z.id = meeting_id AND (z.supervisor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));

CREATE POLICY "Students can view available notifications"
ON public.notifications FOR SELECT TO authenticated
USING ((user_id = auth.uid() AND available_at <= now()) OR public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.zoom_meetings z WHERE z.id = meeting_id AND z.supervisor_id = auth.uid()));
CREATE POLICY "Students can mark notifications read"
ON public.notifications FOR UPDATE TO authenticated
USING (user_id = auth.uid() AND available_at <= now())
WITH CHECK (user_id = auth.uid() AND available_at <= now());