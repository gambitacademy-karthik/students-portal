-- Harden online_games display fields against spoofing and stored-XSS payloads.
--
-- Students can insert/update their own online_games rows, which include the
-- denormalized white_name / black_name columns rendered in the portal. Derive
-- those names from public.students for real student accounts and bound the
-- length of every stored display name (bot opponents keep their own label).

create or replace function public.portal_online_games_normalize_participants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  select nullif(btrim(coalesce(s.f_name, '') || ' ' || coalesce(s.l_name, '')), '')
    into v_name
  from public.students s
  where s.id::text = new.white_id::text
  limit 1;
  if v_name is not null then
    new.white_name := left(v_name, 80);
  else
    new.white_name := left(btrim(regexp_replace(coalesce(new.white_name, ''), '[[:cntrl:]]', '', 'g')), 80);
  end if;

  v_name := null;
  select nullif(btrim(coalesce(s.f_name, '') || ' ' || coalesce(s.l_name, '')), '')
    into v_name
  from public.students s
  where s.id::text = new.black_id::text
  limit 1;
  if v_name is not null then
    new.black_name := left(v_name, 80);
  else
    new.black_name := left(btrim(regexp_replace(coalesce(new.black_name, ''), '[[:cntrl:]]', '', 'g')), 80);
  end if;

  return new;
end;
$$;

revoke all on function public.portal_online_games_normalize_participants() from public, anon, authenticated;

drop trigger if exists portal_online_games_normalize_participants on public.online_games;
create trigger portal_online_games_normalize_participants
  before insert or update on public.online_games
  for each row
  execute function public.portal_online_games_normalize_participants();

-- Backfill existing rows so previously injected display names are neutralised.
update public.online_games g
set white_name = left(student_name, 80)
from (
  select g2.id,
         coalesce(
           nullif(btrim(coalesce(s.f_name, '') || ' ' || coalesce(s.l_name, '')), ''),
           left(btrim(regexp_replace(coalesce(g2.white_name, ''), '[[:cntrl:]]', '', 'g')), 80)
         ) as student_name
  from public.online_games g2
  left join public.students s on s.id::text = g2.white_id::text
) matched
where g.id = matched.id
  and g.white_name is distinct from matched.student_name;

update public.online_games g
set black_name = left(student_name, 80)
from (
  select g2.id,
         coalesce(
           nullif(btrim(coalesce(s.f_name, '') || ' ' || coalesce(s.l_name, '')), ''),
           left(btrim(regexp_replace(coalesce(g2.black_name, ''), '[[:cntrl:]]', '', 'g')), 80)
         ) as student_name
  from public.online_games g2
  left join public.students s on s.id::text = g2.black_id::text
) matched
where g.id = matched.id
  and g.black_name is distinct from matched.student_name;

notify pgrst, 'reload schema';
