-- Align the Coach Portal with the production staff/student account model.
-- portal_staff_accounts is the source of truth for Coach Portal access.

INSERT INTO public.portal_staff_accounts (auth_user_id)
SELECT id
FROM auth.users
WHERE lower(email) = lower('rumakarthik@gmail.com')
ON CONFLICT (auth_user_id) DO NOTHING;

UPDATE public.user_roles AS role_row
SET role = 'student'
FROM public.portal_student_accounts AS student_account
WHERE role_row.user_id = student_account.auth_user_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.portal_staff_accounts AS staff_account
    WHERE staff_account.auth_user_id = role_row.user_id
  );

INSERT INTO public.user_roles (user_id, role)
SELECT auth_user_id, 'staff'
FROM public.portal_staff_accounts
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

INSERT INTO public.user_roles (user_id, role)
SELECT auth_user_id, 'student'
FROM public.portal_student_accounts
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'student')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN new;
END;
$function$;

DROP POLICY IF EXISTS portal_student_activity_select_staff ON public.student_activity_summary;
CREATE POLICY portal_student_activity_select_staff
  ON public.student_activity_summary FOR SELECT TO authenticated
  USING (public.portal_is_staff());

DROP POLICY IF EXISTS portal_study_activity_select_staff ON public.student_study_activity;
CREATE POLICY portal_study_activity_select_staff
  ON public.student_study_activity FOR SELECT TO authenticated
  USING (public.portal_is_staff());

DROP POLICY IF EXISTS portal_practice_activity_select_staff ON public.student_practice_activity;
CREATE POLICY portal_practice_activity_select_staff
  ON public.student_practice_activity FOR SELECT TO authenticated
  USING (public.portal_is_staff());

DROP POLICY IF EXISTS portal_online_games_select_staff ON public.online_games;
CREATE POLICY portal_online_games_select_staff
  ON public.online_games FOR SELECT TO authenticated
  USING (public.portal_is_staff());

DROP POLICY IF EXISTS portal_online_games_insert_staff ON public.online_games;
CREATE POLICY portal_online_games_insert_staff
  ON public.online_games FOR INSERT TO authenticated
  WITH CHECK (public.portal_is_staff());

DROP POLICY IF EXISTS portal_online_games_update_staff ON public.online_games;
CREATE POLICY portal_online_games_update_staff
  ON public.online_games FOR UPDATE TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.puzzles,
  public.studies,
  public.practice_positions,
  public.opening_studies,
  public.training_methods
TO authenticated;

DROP POLICY IF EXISTS portal_puzzles_manage_staff ON public.puzzles;
CREATE POLICY portal_puzzles_manage_staff
  ON public.puzzles FOR ALL TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());

DROP POLICY IF EXISTS portal_studies_manage_staff ON public.studies;
CREATE POLICY portal_studies_manage_staff
  ON public.studies FOR ALL TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());

DROP POLICY IF EXISTS portal_practice_positions_manage_staff ON public.practice_positions;
CREATE POLICY portal_practice_positions_manage_staff
  ON public.practice_positions FOR ALL TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());

DROP POLICY IF EXISTS portal_opening_studies_manage_staff ON public.opening_studies;
CREATE POLICY portal_opening_studies_manage_staff
  ON public.opening_studies FOR ALL TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());

DROP POLICY IF EXISTS portal_training_methods_manage_staff ON public.training_methods;
CREATE POLICY portal_training_methods_manage_staff
  ON public.training_methods FOR ALL TO authenticated
  USING (public.portal_is_staff())
  WITH CHECK (public.portal_is_staff());
