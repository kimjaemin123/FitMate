-- FitMate v1.6. Safe to run again, including after the previous workout_records setup.
begin;
create table if not exists public.workout_records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id text not null,
  exercise text not null check(exercise in ('squat','pushup','situp','pullup')),
  session_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key(user_id,session_id)
);
alter table public.workout_records enable row level security;
revoke all on public.workout_records from public, anon, authenticated;
grant select, insert, update, delete on public.workout_records to authenticated;
grant select, insert, update, delete on public.workout_records to service_role;
drop policy if exists fitmate_select_own on public.workout_records;
drop policy if exists fitmate_insert_own on public.workout_records;
drop policy if exists fitmate_update_own on public.workout_records;
drop policy if exists fitmate_delete_own on public.workout_records;
create policy fitmate_select_own on public.workout_records for select to authenticated using ((select auth.uid())=user_id);
create policy fitmate_insert_own on public.workout_records for insert to authenticated with check ((select auth.uid())=user_id);
create policy fitmate_update_own on public.workout_records for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy fitmate_delete_own on public.workout_records for delete to authenticated using ((select auth.uid())=user_id);

-- Keep server-generated GPT reports separate from user-editable workout records.
create table if not exists public.fitmate_gpt (
  user_id uuid not null,
  session_id text not null,
  status text not null default 'processing' check(status in ('processing','complete','failed')),
  result jsonb,
  model text,
  created_at timestamptz not null default now(),
  primary key(user_id,session_id),
  foreign key(user_id,session_id) references public.workout_records(user_id,session_id) on delete cascade
);
alter table public.fitmate_gpt enable row level security;
revoke all on public.fitmate_gpt from public, anon, authenticated;
grant select on public.fitmate_gpt to authenticated;
grant select, insert, update, delete on public.fitmate_gpt to service_role;
drop policy if exists fitmate_gpt_read_own on public.fitmate_gpt;
create policy fitmate_gpt_read_own on public.fitmate_gpt for select to authenticated using ((select auth.uid())=user_id);

-- Daily reservations remain even when workouts are deleted; deleting a workout cannot reset the daily budget.
create table if not exists public.fitmate_usage (
  day date not null,
  user_id uuid not null,
  calls integer not null default 0 check(calls>=0),
  primary key(day,user_id)
);
alter table public.fitmate_usage enable row level security;
revoke all on public.fitmate_usage from public, anon, authenticated;
grant select, insert, update, delete on public.fitmate_usage to service_role;

create or replace function public.fitmate_reserve(p_user_id uuid,p_session_id text)
returns text language plpgsql security definer set search_path='' as $$
declare
  d date := (now() at time zone 'Asia/Seoul')::date;
  old_status text;
  own_calls integer;
  total_calls bigint;
begin
  -- Serialize reservation and quota checks across concurrent phones/PCs.
  perform pg_catalog.pg_advisory_xact_lock(6216042026::bigint);
  select status into old_status from public.fitmate_gpt where user_id=p_user_id and session_id=p_session_id;
  if found then return old_status; end if;
  if not exists(select 1 from public.workout_records where user_id=p_user_id and session_id=p_session_id) then return 'not_found'; end if;
  select coalesce(sum(calls),0) into total_calls from public.fitmate_usage where day=d;
  select coalesce(sum(calls),0)::integer into own_calls from public.fitmate_usage where day=d and user_id=p_user_id;
  if total_calls>=20 or own_calls>=3 then return 'limit'; end if;
  insert into public.fitmate_gpt(user_id,session_id) values(p_user_id,p_session_id);
  insert into public.fitmate_usage(day,user_id,calls) values(d,p_user_id,1)
    on conflict(day,user_id) do update set calls=fitmate_usage.calls+1;
  return 'reserved';
end;
$$;
revoke all on function public.fitmate_reserve(uuid,text) from public, anon, authenticated;
grant execute on function public.fitmate_reserve(uuid,text) to service_role;
commit;
