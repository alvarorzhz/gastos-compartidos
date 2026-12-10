-- Gastos extraordinarios: una mudanza, una boda, un viaje grande…
-- Cuentan en el total y en el saldo como siempre, pero la app no los usa
-- para medias, previsiones, límites propuestos ni comparaciones.
-- Las copias (run_backup) y el historial copian la fila entera, así que ya lo incluyen.

alter table public.expenses
  add column if not exists extraordinary boolean not null default false;

alter table public.personal_entries
  add column if not exists extraordinary boolean not null default false;

insert into supabase_migrations.schema_migrations (version, name) values ('0021', 'extraordinarios')
on conflict (version) do nothing;
