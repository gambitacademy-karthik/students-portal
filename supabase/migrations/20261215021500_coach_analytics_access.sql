-- Coach access is granted only through trusted Supabase app_metadata.
CREATE OR REPLACE FUNCTION public.portal_is_coach()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $function$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'portal_role') = 'coach', false)
$function$;

REVOKE ALL ON FUNCTION public.portal_is_coach() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_is_coach() TO authenticated;

GRANT SELECT ON TABLE
  public.students,
  public.student_activity_summary,
  public.student_study_activity
TO authenticated;

DROP POLICY IF EXISTS portal_students_select_self ON public.students;
CREATE POLICY portal_students_select_self
  ON public.students FOR SELECT TO authenticated
  USING (
    id::text = public.portal_current_student_id()
    OR public.portal_is_coach()
  );

DROP POLICY IF EXISTS portal_student_activity_select_self ON public.student_activity_summary;
CREATE POLICY portal_student_activity_select_self
  ON public.student_activity_summary FOR SELECT TO authenticated
  USING (
    student_id::text = public.portal_current_student_id()
    OR public.portal_is_coach()
  );

DROP POLICY IF EXISTS portal_study_activity_select_self ON public.student_study_activity;
CREATE POLICY portal_study_activity_select_self
  ON public.student_study_activity FOR SELECT TO authenticated
  USING (
    student_id::text = public.portal_current_student_id()
    OR public.portal_is_coach()
  );
