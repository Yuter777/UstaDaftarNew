-- Kech qolish (overtime) funksiyasi olib tashlandi (2026-11-28).
-- sites_view `s.*` bilan yaratilgan — ustunni o‘chirish uchun view qayta yaratiladi.

drop view if exists public.sites_view;

alter table public.attendance drop column if exists overtime_hours;
alter table public.sites drop column if exists overtime_rate_per_hour;

create view public.sites_view
with (security_invoker = true)
as
select
  s.*,
  (s.status = 'finished' and s.finished_at < now() - interval '2 days') as is_archived
from public.sites s;

-- 20261127000200_rls.sql dagi kabi: anonim foydalanuvchiga berilmaydi
revoke all on public.sites_view from anon;
