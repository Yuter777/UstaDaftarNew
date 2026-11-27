-- Lokal ishlab chiqish uchun seed. Ataylab bo‘sh: foydalanuvchi va brigada
-- birinchi kirishda trigger orqali avtomatik yaratiladi.
-- USD kursi (cbu.uz ishlamasa ham lokal sinov uchun):
insert into public.fx_rates (date, ccy, rate) values (current_date, 'USD', 11980)
on conflict do nothing;
