-- Aviso para saldar y resumen del año (3.31.0).
-- La función «avisar» apunta en push_digests lo que ya ha mandado, para no repetirlo:
-- ahora también el recordatorio de saldar (una vez por semana, period = lunes de esa
-- semana) y el aviso del resumen del año (period = el año, «2026»).
-- Sin esta migración la función simplemente no manda esos dos avisos.

alter table public.push_digests drop constraint if exists push_digests_kind_check;
alter table public.push_digests add constraint push_digests_kind_check
  check (kind in ('week', 'month', 'settle', 'year'));

insert into supabase_migrations.schema_migrations (version, name) values ('0020', 'saldar_y_resumen_anual')
on conflict (version) do nothing;
