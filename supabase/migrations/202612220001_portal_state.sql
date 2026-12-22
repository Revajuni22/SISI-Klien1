create table if not exists public.portal_state (
  id smallint primary key check (id = 1),
  revision bigint not null default 0,
  state jsonb not null
);

alter table public.portal_state enable row level security;

create or replace function public.save_portal_state(p_state jsonb, p_expected_revision bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_rows integer;
begin
  update public.portal_state
  set state = p_state,
      revision = revision + 1
  where id = 1 and revision = p_expected_revision;

  get diagnostics updated_rows = row_count;
  return updated_rows = 1;
end;
$$;

revoke all on public.portal_state from anon, authenticated;
revoke all on function public.save_portal_state(jsonb, bigint) from public, anon, authenticated;
grant select, insert on public.portal_state to service_role;
grant execute on function public.save_portal_state(jsonb, bigint) to service_role;

insert into public.portal_state (id, revision, state)
values (
  1,
  0,
  '{"initialized":false,"users":[],"students":[],"lecturers":[],"courses":[],"classes":[],"sessions":{}}'::jsonb
)
on conflict (id) do nothing;
