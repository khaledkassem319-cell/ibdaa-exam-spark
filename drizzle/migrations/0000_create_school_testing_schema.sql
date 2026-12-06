CREATE TYPE public.app_role AS ENUM ('student', 'admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users can view own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_user_id integer UNIQUE,
  name text NOT NULL,
  email text NOT NULL,
  grade text,
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT TO authenticated
USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

CREATE POLICY "Admins can manage all profiles"
ON public.profiles FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.active := OLD.active;
    NEW.legacy_user_id := OLD.legacy_user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_sensitive_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

CREATE TABLE public.imported_users (
  legacy_user_id integer PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  role public.app_role NOT NULL DEFAULT 'student',
  grade text,
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_by_user_id uuid UNIQUE,
  claimed_at timestamptz
);
GRANT ALL ON public.imported_users TO service_role;
ALTER TABLE public.imported_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tracks (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '📘',
  score_scale text NOT NULL DEFAULT 'percent',
  sort_order integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.tracks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tracks TO authenticated;
GRANT ALL ON public.tracks TO service_role;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view tracks"
ON public.tracks FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can manage tracks"
ON public.tracks FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.sections (
  id serial PRIMARY KEY,
  track_id integer NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX sections_track_idx ON public.sections(track_id);
GRANT SELECT ON public.sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sections TO authenticated;
GRANT ALL ON public.sections TO service_role;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view sections"
ON public.sections FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can manage sections"
ON public.sections FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.questions (
  id serial PRIMARY KEY,
  section_id integer NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  passage text,
  text text NOT NULL,
  options jsonb NOT NULL,
  correct_index integer NOT NULL,
  explanation text,
  difficulty text NOT NULL DEFAULT 'medium',
  keep_order boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX questions_section_idx ON public.questions(section_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT ALL ON public.questions TO service_role;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active questions"
ON public.questions FOR SELECT TO authenticated
USING (active = true);

CREATE POLICY "Admins can manage all questions"
ON public.questions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.exams (
  id serial PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  track_id integer NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  duration_minutes integer NOT NULL DEFAULT 30,
  pass_percent integer NOT NULL DEFAULT 60,
  shuffle_questions boolean NOT NULL DEFAULT false,
  shuffle_options boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.exams TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published exams"
ON public.exams FOR SELECT TO anon, authenticated
USING (published = true);

CREATE POLICY "Admins can manage all exams"
ON public.exams FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.exam_questions (
  exam_id integer NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id integer NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (exam_id, question_id)
);
GRANT SELECT ON public.exam_questions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_questions TO authenticated;
GRANT ALL ON public.exam_questions TO service_role;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published exam questions"
ON public.exam_questions FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.published = true));

CREATE POLICY "Admins can manage exam questions"
ON public.exam_questions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.attempts (
  id serial PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  legacy_user_id integer,
  exam_id integer REFERENCES public.exams(id) ON DELETE SET NULL,
  track_id integer REFERENCES public.tracks(id) ON DELETE SET NULL,
  mode text NOT NULL DEFAULT 'practice',
  title text NOT NULL,
  instant_feedback boolean NOT NULL DEFAULT false,
  pass_percent integer,
  questions jsonb NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz,
  submitted_at timestamptz,
  status text NOT NULL DEFAULT 'in_progress',
  total integer NOT NULL DEFAULT 0,
  correct integer NOT NULL DEFAULT 0,
  score_percent real NOT NULL DEFAULT 0,
  time_spent_seconds integer NOT NULL DEFAULT 0
);
CREATE INDEX attempts_user_idx ON public.attempts(user_id);
CREATE INDEX attempts_legacy_user_idx ON public.attempts(legacy_user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attempts TO authenticated;
GRANT ALL ON public.attempts TO service_role;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own attempts"
ON public.attempts FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own attempts"
ON public.attempts FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own attempts"
ON public.attempts FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all attempts"
ON public.attempts FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete attempts"
ON public.attempts FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.announcements (
  id serial PRIMARY KEY,
  kind text NOT NULL DEFAULT 'ad',
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  image_url text,
  link_url text,
  link_label text,
  student_name text,
  badge text,
  pinned boolean NOT NULL DEFAULT false,
  published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published announcements"
ON public.announcements FOR SELECT TO anon, authenticated
USING (published = true);

CREATE POLICY "Admins can manage announcements"
ON public.announcements FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view settings"
ON public.settings FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can manage settings"
ON public.settings FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_auth_user_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_grade text;
  v_phone text;
  v_imp public.imported_users%ROWTYPE;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, ''), '@', 1),
    'طالب'
  );
  v_grade := NULLIF(trim(NEW.raw_user_meta_data->>'grade'), '');
  v_phone := NULLIF(trim(NEW.raw_user_meta_data->>'phone'), '');

  INSERT INTO public.profiles (id, name, email, grade, phone)
  VALUES (NEW.id, v_name, lower(COALESCE(NEW.email, '')), v_grade, v_phone)
  ON CONFLICT (id) DO UPDATE
    SET email = lower(COALESCE(NEW.email, EXCLUDED.email));

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student')
  ON CONFLICT (user_id, role) DO NOTHING;

  IF NEW.email_confirmed_at IS NOT NULL AND NEW.email IS NOT NULL THEN
    SELECT * INTO v_imp
    FROM public.imported_users
    WHERE lower(email) = lower(NEW.email)
      AND claimed_by_user_id IS NULL
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.imported_users
      SET claimed_by_user_id = NEW.id,
          claimed_at = now()
      WHERE legacy_user_id = v_imp.legacy_user_id;

      UPDATE public.profiles
      SET legacy_user_id = v_imp.legacy_user_id,
          name = COALESCE(NULLIF(trim(v_imp.name), ''), name),
          grade = COALESCE(v_imp.grade, grade),
          phone = COALESCE(v_imp.phone, phone),
          active = v_imp.active
      WHERE id = NEW.id;

      INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, v_imp.role)
      ON CONFLICT (user_id, role) DO NOTHING;

      UPDATE public.attempts
      SET user_id = NEW.id
      WHERE legacy_user_id = v_imp.legacy_user_id
        AND user_id IS NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_or_verified
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_sync();

CREATE OR REPLACE FUNCTION public.get_public_catalog_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'sectionCounts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('section_id', section_id, 'n', n))
      FROM (
        SELECT section_id, count(*)::int AS n
        FROM public.questions
        WHERE active = true
        GROUP BY section_id
      ) s
    ), '[]'::jsonb),
    'totalQuestions', (SELECT count(*)::int FROM public.questions WHERE active = true),
    'totalStudents', (SELECT count(*)::int FROM public.user_roles WHERE role = 'student'),
    'totalExams', (SELECT count(*)::int FROM public.exams WHERE published = true),
    'totalAttempts', (SELECT count(*)::int FROM public.attempts WHERE status = 'submitted')
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_public_catalog_stats() TO anon, authenticated, service_role;
