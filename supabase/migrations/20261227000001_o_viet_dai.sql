-- 27/12/2026: câu viết ở Tầng 3 được dài hơn (QĐ-116: bài viết dài không trừ điểm).
-- ld_t3_luu cắt chữ học sinh gõ ở 500 ký tự mà không báo; nay 2000. Trang tang3.html cho gõ tối đa 1500.
-- Thân hàm chép nguyên từ 20261221000001, chỉ đổi hai số 500 thành 2000. Không đổi quyền.
-- Cột ld_cau_lam.dien có khoá length(dien) <= 500 (20261206000001); nới thành 2000, nếu không thì bài dài bị từ chối lưu. Không đổi dữ liệu đã có.
-- Chạy tệp này TRƯỚC khi đẩy trang tang3.html mới.

alter table public.ld_cau_lam
  drop constraint if exists ld_cau_lam_dien_check,
  add constraint ld_cau_lam_dien_check check (length(dien) <= 2000);

create or replace function public.ld_t3_luu(p_ma text, p_de text, p_cac jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi; de public.de_thi; r record; v jsonb; ids text[]; tra jsonb;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is not null then return jsonb_build_object('daNop', true); end if;
  de := noi_bo.ld_t3_de(p_de);
  if jsonb_typeof(p_cac) <> 'object' or pg_column_size(p_cac) > 100000 then raise exception 'Dữ liệu lưu chưa đúng. Bạn tải lại trang nhé.'; end if;
  select array_agg(m->>'id') into ids from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan';
  tra := l.tra_loi;
  for r in select key, value from jsonb_each(p_cac) loop
    if not (r.key = any(ids)) or jsonb_typeof(r.value) <> 'object' then continue; end if;
    v := r.value;
    insert into public.ld_cau_lam as c (luot_thi_id, ma_cau, chon, dien, gach, dau, chac, giay, ghe, doi, lan_dau_qua, luc)
    values (l.id, r.key,
      case when jsonb_typeof(v->'chon') = 'number' then (v->>'chon')::int end,
      left(nullif(v->>'dien', ''), 2000),
      coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(v->'gach') = 'array' then v->'gach' else '[]' end) x
                where x ~ '^[0-9]$'), '{}'),
      coalesce((v->>'dau')::boolean, false),
      case when v->>'chac' in ('chac','hoi','doan') then v->>'chac' end,
      least(greatest(coalesce((v->>'giay')::numeric, 0), 0), 36000)::int,
      noi_bo.ld_so_khong_am(v->'ghe', 10000),
      noi_bo.ld_so_khong_am(v->'doi', 10000),
      coalesce(v->'quaDau' = 'true'::jsonb, false),
      now())
    on conflict (luot_thi_id, ma_cau) do update set chon = excluded.chon, dien = excluded.dien, gach = excluded.gach,
      dau = excluded.dau, chac = excluded.chac, giay = greatest(c.giay, excluded.giay),
      ghe = greatest(c.ghe, excluded.ghe), doi = greatest(c.doi, excluded.doi), lan_dau_qua = c.lan_dau_qua or excluded.lan_dau_qua,
      luc = now();
    tra := case when jsonb_typeof(v->'chon') = 'number' then tra || jsonb_build_object(r.key, (v->>'chon')::int)
                when nullif(btrim(v->>'dien'), '') is not null then tra || jsonb_build_object(r.key, left(v->>'dien', 2000))
                else tra - r.key end;
  end loop;
  update public.luot_thi set tra_loi = tra where id = l.id;
  return jsonb_build_object('ok', true, 'nay', noi_bo.ld_ms(now()));
end $$;
