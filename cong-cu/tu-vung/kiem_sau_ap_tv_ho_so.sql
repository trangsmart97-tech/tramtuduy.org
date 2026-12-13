-- Kiểm ngay sau khi áp 20261219200001_tv_ho_so.sql trên kho thật. CHỈ ĐỌC.
--   supabase db query --remote=pqildzyhzpudfkjinhyx --read-only -f cong-cu/tu-vung/kiem_sau_ap_tv_ho_so.sql
-- Đạt khi: ba cột "co_*" là true, lech_bac = 0 ở mọi em, so_tu_kho = so_tu_nhat_ky ở mọi em.
-- Không in mã hay tên học sinh: mỗi em chỉ là một số thứ tự (em_so).
select 'cau_truc' as muc,
  to_regclass('public.tv_bac') is not null as co_bang_tv_bac,
  exists (select 1 from pg_trigger where tgname = 'tv_hs_tu_bac' and not tgisinternal) as co_trigger,
  to_regprocedure('public.tv_ho_so(text, date)') is not null as co_ham_tv_ho_so,
  null::bigint as em_so, null::bigint as so_tu_kho, null::bigint as so_tu_nhat_ky, null::bigint as lech_bac, null::bigint as so_luot
union all
select 'tung_em', null, null, null, row_number() over (order by h.id),
  (select count(*) from public.tv_hs_tu t where t.hoc_sinh_id = h.id),
  (select count(distinct b.tu_id) from public.tv_bac b where b.hoc_sinh_id = h.id),
  (select count(*) from public.tv_hs_tu t
     left join lateral (select b.bac_sau from public.tv_bac b where b.hoc_sinh_id = t.hoc_sinh_id and b.tu_id = t.tu_id
                        order by b.ngay desc, b.luc desc, b.id desc limit 1) b on true
   where t.hoc_sinh_id = h.id and b.bac_sau is distinct from t.bac),
  (select count(*) from public.tv_luot l where l.hoc_sinh_id = h.id)
from public.hoc_sinh h
where exists (select 1 from public.tv_luot l where l.hoc_sinh_id = h.id)
   or exists (select 1 from public.tv_hs_tu t where t.hoc_sinh_id = h.id)
order by muc, em_so;
