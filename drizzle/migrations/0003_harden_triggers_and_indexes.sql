REVOKE EXECUTE ON FUNCTION public.guard_profile_sensitive_columns() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_sync() FROM public, anon, authenticated;

CREATE INDEX IF NOT EXISTS attempts_exam_id_idx ON public.attempts(exam_id);
CREATE INDEX IF NOT EXISTS attempts_track_id_idx ON public.attempts(track_id);
CREATE INDEX IF NOT EXISTS exam_questions_question_id_idx ON public.exam_questions(question_id);
CREATE INDEX IF NOT EXISTS exams_track_id_idx ON public.exams(track_id);
