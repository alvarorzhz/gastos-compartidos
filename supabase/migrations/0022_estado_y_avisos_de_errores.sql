-- Enterarse de los fallos y panel de estado de la app (versión 3.35.0).
--
-- 1. Cuando la app apunta un error en app_errors, el servidor llama al momento a la función
--    «avisar», que manda un aviso al móvil de quien administra la app (cada error una sola vez:
--    columna notified_at). Lo que no salga entonces se manda en el trabajo de cada mañana.
-- 2. app_health(): todo lo que enseña Ajustes → Estado de la app (copias, trabajo de las 8:00,
--    errores, avisos, espacio usado y migraciones). Solo para quien administra la app.
-- 3. mark_external_backup(): la copia semanal de GitHub (copia.yml) apunta aquí cuándo se hizo,
--    para que el panel sepa si está funcionando.
--
-- Quien administra la app: automation.admin_user_id si se pone a mano; si no, quien entró
-- primero (quien creó el espacio).
-- Ejecutar en Supabase después de 0021_extraordinarios.sql.

-- ---------------------------------------------------------------------------
-- Quién administra la app.
-- ---------------------------------------------------------------------------

alter table public.automation add column if not exists admin_user_id uuid references auth.users (id) on delete set null;
-- Última copia semanal fuera de Supabase (GitHub Actions) y qué llevaba.
alter table public.automation add column if not exists external_backup_at timestamptz;
alter table public.automation add column if not exists external_backup_note text;
-- Último aviso de errores al momento: como mucho uno cada 10 minutos (el resto, por la mañana).
alter table public.automation add column if not exists errors_pushed_at timestamptz;

create or replace function public.app_admin_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select admin_user_id from automation where id = 1),
    (select user_id from members order by joined_at, user_id limit 1)
  );
$$;
revoke all on function public.app_admin_id() from public, anon, authenticated;

-- Se fija ya quién administra (quien entró primero), para que no dependa de una fecha.
update public.automation
set admin_user_id = (select user_id from public.members order by joined_at, user_id limit 1)
where id = 1 and admin_user_id is null;

-- Y la fecha de entrada no la cambia nadie (cada uno puede editar su fila de members, y con
-- ella podría colarse como «quien entró primero»).
create or replace function public.keep_joined_at()
returns trigger
language plpgsql
as $$
begin
  new.joined_at := old.joined_at;
  return new;
end;
$$;
drop trigger if exists members_keep_joined_at on public.members;
create trigger members_keep_joined_at
  before update on public.members
  for each row execute function public.keep_joined_at();

create or replace function public.is_app_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and auth.uid() = public.app_admin_id();
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Aviso al momento de cada error nuevo.
-- ---------------------------------------------------------------------------

alter table public.app_errors add column if not exists notified_at timestamptz;
create index if not exists app_errors_unnotified_idx on public.app_errors (happened_at) where notified_at is null;

create or replace function public.notify_app_errors()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  a automation%rowtype;
begin
  select * into a from automation where id = 1;
  -- pg_net solo existe en Supabase; la llamada sale después y no hace esperar a la app.
  if a.function_url is not null and exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 15000)'
      using a.function_url, jsonb_build_object('errors', true, 'secret', a.secret), jsonb_build_object('Content-Type', 'application/json');
  end if;
  return null;
exception when others then
  -- Si no se puede avisar, el error se guarda igual y sale en el aviso de la mañana.
  return null;
end;
$$;
revoke all on function public.notify_app_errors() from public, anon, authenticated;

drop trigger if exists app_errors_notify on public.app_errors;
create trigger app_errors_notify
  after insert on public.app_errors
  for each statement execute function public.notify_app_errors();

-- ---------------------------------------------------------------------------
-- La copia semanal de GitHub apunta cuándo se hizo.
-- ---------------------------------------------------------------------------

create or replace function public.mark_external_backup(p_note text)
returns void
language sql security definer set search_path = public
as $$
  update automation set external_backup_at = now(), external_backup_note = left(p_note, 300) where id = 1;
$$;
revoke all on function public.mark_external_backup(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Estado de la app, para el panel.
-- ---------------------------------------------------------------------------

create or replace function public.app_health()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  jobs jsonb;
  h uuid;
  result jsonb;
begin
  if not public.is_app_admin() then
    raise exception 'Solo para quien administra la app' using errcode = '42501';
  end if;
  select household_id into h from members where user_id = auth.uid();

  -- Los trabajos programados (pg_cron) y cómo fue su última vez. Fuera de Supabase no hay.
  begin
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', j.jobname, 'schedule', j.schedule, 'active', j.active,
        'last_status', d.status, 'last_start', d.start_time, 'last_message', left(d.return_message, 200)
      ) order by j.jobname), '[]'::jsonb)
      from cron.job j
      left join lateral (
        select status, start_time, return_message from cron.job_run_details x
        where x.jobid = j.jobid order by start_time desc limit 1
      ) d on true
    $q$ into jobs;
  exception when others then
    jobs := null;
  end;

  select jsonb_build_object(
    'checked_at', now(),
    'db_bytes', pg_database_size(current_database()),
    'migration', (select max(version) from supabase_migrations.schema_migrations),
    'jobs', jobs,
    'automation', (
      select jsonb_build_object(
        'scheduled', a.scheduled, 'last_run_at', a.last_run_at, 'last_result', a.last_result,
        'last_notified_at', a.last_notified_at,
        'external_backup_at', a.external_backup_at, 'external_backup_note', a.external_backup_note
      ) from automation a where a.id = 1
    ),
    'backups', (select jsonb_build_object('last_at', max(taken_at), 'count', count(*)) from backups),
    'errors', (
      select jsonb_build_object(
        'day', count(*) filter (where happened_at > now() - interval '1 day'),
        'week', count(*) filter (where happened_at > now() - interval '7 days'),
        'total', count(*),
        'last_at', max(happened_at),
        'unnotified', count(*) filter (where notified_at is null)
      ) from app_errors
    ),
    'push', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', m.display_name,
        'devices', (select count(*) from push_subscriptions s where s.user_id = m.user_id)
      ) order by m.joined_at), '[]'::jsonb)
      from members m where m.household_id = h
    ),
    'users', (select count(*) from auth.users)
  ) into result;
  return result;
end;
$$;
revoke all on function public.app_health() from public, anon;
grant execute on function public.app_health() to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.app_admin_id() to service_role;
    grant execute on function public.mark_external_backup(text) to service_role;
  end if;
end $$;

insert into supabase_migrations.schema_migrations (version, name) values ('0022', 'estado_y_avisos_de_errores')
on conflict (version) do nothing;
