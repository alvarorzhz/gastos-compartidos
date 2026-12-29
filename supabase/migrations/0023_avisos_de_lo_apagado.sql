-- Lo que cada uno apaga en Ajustes → Lo que usáis tampoco le llega como aviso (versión 3.35.2).
--
-- Hasta ahora apagar los retos o las historias solo las escondía en ese móvil, pero la función
-- «avisar» seguía mandando sus avisos. Cada móvil guarda ahora aquí lo que tiene apagado y la
-- función se lo salta.
-- Ejecutar en Supabase después de 0022_estado_y_avisos_de_errores.sql.

alter table public.push_subscriptions
  add column if not exists muted text[] not null default '{}'
  check (muted <@ array['retos', 'deseos', 'mapa', 'historias', 'coach']::text[]);

insert into supabase_migrations.schema_migrations (version, name) values ('0023', 'avisos_de_lo_apagado')
on conflict (version) do nothing;
