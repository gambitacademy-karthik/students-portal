DO $accounts$
DECLARE
  student_id_type text;
BEGIN
  SELECT format_type(attribute.atttypid, attribute.atttypmod)
  INTO student_id_type
  FROM pg_attribute AS attribute
  WHERE attribute.attrelid = 'public.students'::regclass
    AND attribute.attname = 'id'
    AND attribute.attnum > 0
    AND NOT attribute.attisdropped;

  IF student_id_type IS NULL THEN
    RAISE EXCEPTION 'Required column public.students.id is missing';
  END IF;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.portal_student_accounts (
      student_id %s PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
      auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now()
    )',
    student_id_type
  );
END
$accounts$;

CREATE TABLE IF NOT EXISTS public.portal_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone_hash text NOT NULL,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portal_login_attempts_phone_created_at_idx
  ON public.portal_login_attempts (phone_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS portal_login_attempts_ip_created_at_idx
  ON public.portal_login_attempts (ip_hash, created_at DESC);

ALTER TABLE public.portal_student_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portal_student_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.portal_login_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.portal_login_attempts_id_seq FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.portal_student_accounts TO service_role;
GRANT ALL ON TABLE public.portal_login_attempts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.portal_login_attempts_id_seq TO service_role;

CREATE OR REPLACE FUNCTION public.portal_current_student_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT account.student_id::text
  FROM public.portal_student_accounts AS account
  WHERE account.auth_user_id = auth.uid()
  LIMIT 1
$function$;

REVOKE ALL ON FUNCTION public.portal_current_student_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_current_student_id() TO authenticated;

DO $migration$
DECLARE
  policy_row record;
  table_name text;
  protected_tables text[] := ARRAY[
    'students',
    'student_activity_summary',
    'student_study_activity',
    'student_practice_activity',
    'online_games',
    'puzzles',
    'studies',
    'opening_studies',
    'training_methods',
    'practice_positions'
  ];
BEGIN
  FOREACH table_name IN ARRAY protected_tables LOOP
    IF to_regclass(format('public.%I', table_name)) IS NULL THEN
      RAISE EXCEPTION 'Required portal table public.% is missing', table_name;
    END IF;

    FOR policy_row IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = table_name
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', policy_row.policyname, table_name);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', table_name);
  END LOOP;
END
$migration$;

GRANT SELECT ON TABLE
  public.students,
  public.puzzles,
  public.studies,
  public.opening_studies,
  public.training_methods,
  public.practice_positions
TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.student_activity_summary TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.student_study_activity TO authenticated;
GRANT SELECT, INSERT ON TABLE public.student_practice_activity TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.online_games TO authenticated;

DO $sequences$
DECLARE
  sequence_name text;
  sequence_names text[] := ARRAY[
    'student_activity_summary_id_seq',
    'student_study_activity_id_seq',
    'student_practice_activity_id_seq'
  ];
BEGIN
  FOREACH sequence_name IN ARRAY sequence_names LOOP
    IF to_regclass(format('public.%I', sequence_name)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON SEQUENCE public.%I FROM PUBLIC, anon, authenticated', sequence_name);
      EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE public.%I TO authenticated', sequence_name);
    END IF;
  END LOOP;
END
$sequences$;

CREATE POLICY portal_students_select_self
  ON public.students FOR SELECT TO authenticated
  USING (id::text = public.portal_current_student_id());

CREATE POLICY portal_student_activity_select_self
  ON public.student_activity_summary FOR SELECT TO authenticated
  USING (student_id::text = public.portal_current_student_id());
CREATE POLICY portal_student_activity_insert_self
  ON public.student_activity_summary FOR INSERT TO authenticated
  WITH CHECK (student_id::text = public.portal_current_student_id());
CREATE POLICY portal_student_activity_update_self
  ON public.student_activity_summary FOR UPDATE TO authenticated
  USING (student_id::text = public.portal_current_student_id())
  WITH CHECK (student_id::text = public.portal_current_student_id());

CREATE POLICY portal_study_activity_select_self
  ON public.student_study_activity FOR SELECT TO authenticated
  USING (student_id::text = public.portal_current_student_id());
CREATE POLICY portal_study_activity_insert_self
  ON public.student_study_activity FOR INSERT TO authenticated
  WITH CHECK (student_id::text = public.portal_current_student_id());
CREATE POLICY portal_study_activity_update_self
  ON public.student_study_activity FOR UPDATE TO authenticated
  USING (student_id::text = public.portal_current_student_id())
  WITH CHECK (student_id::text = public.portal_current_student_id());

CREATE POLICY portal_practice_activity_select_self
  ON public.student_practice_activity FOR SELECT TO authenticated
  USING (student_id::text = public.portal_current_student_id());
CREATE POLICY portal_practice_activity_insert_self
  ON public.student_practice_activity FOR INSERT TO authenticated
  WITH CHECK (student_id::text = public.portal_current_student_id());

CREATE POLICY portal_online_games_select_participant
  ON public.online_games FOR SELECT TO authenticated
  USING (
    white_id::text = public.portal_current_student_id()
    OR black_id::text = public.portal_current_student_id()
  );
CREATE POLICY portal_online_games_insert_participant
  ON public.online_games FOR INSERT TO authenticated
  WITH CHECK (
    white_id::text = public.portal_current_student_id()
    OR black_id::text = public.portal_current_student_id()
  );
CREATE POLICY portal_online_games_update_participant
  ON public.online_games FOR UPDATE TO authenticated
  USING (
    white_id::text = public.portal_current_student_id()
    OR black_id::text = public.portal_current_student_id()
  )
  WITH CHECK (
    white_id::text = public.portal_current_student_id()
    OR black_id::text = public.portal_current_student_id()
  );

CREATE POLICY portal_puzzles_select_authenticated
  ON public.puzzles FOR SELECT TO authenticated USING (true);
CREATE POLICY portal_studies_select_authenticated
  ON public.studies FOR SELECT TO authenticated USING (true);
CREATE POLICY portal_opening_studies_select_authenticated
  ON public.opening_studies FOR SELECT TO authenticated USING (true);
CREATE POLICY portal_training_methods_select_authenticated
  ON public.training_methods FOR SELECT TO authenticated USING (true);
CREATE POLICY portal_practice_positions_select_authenticated
  ON public.practice_positions FOR SELECT TO authenticated USING (true);

DO $publication$
DECLARE
  table_name text;
  realtime_tables text[] := ARRAY[
    'student_activity_summary',
    'student_study_activity',
    'student_practice_activity',
    'online_games',
    'puzzles',
    'studies',
    'opening_studies',
    'training_methods'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH table_name IN ARRAY realtime_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = table_name
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
      END IF;
    END LOOP;
  END IF;
END
$publication$;
