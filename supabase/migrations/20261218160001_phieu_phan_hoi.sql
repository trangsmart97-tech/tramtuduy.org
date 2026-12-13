-- Phiếu phản hồi trong Phòng học (cô Trang chọn cách A ngày 13/12/2026): học sinh tự bấm sau buổi hướng dẫn,
-- Trạm ghi theo tài khoản từng bạn, thay phiếu giấy in ra rồi chụp tay.
-- Câu hỏi: "11 TRUYỀN THÔNG/HƯỚNG DẪN HỌC 13-12/PHIEU PHAN HOI TRUC TUYEN - cau hoi.md".
--
-- Một bảng ph_phieu, bật RLS: chỉ các cô (nhan_su) đọc thẳng được; khách và học sinh không đọc, không ghi thẳng.
-- Học sinh đi qua ph_doc, ph_ghi có p_ma (noi_bo.ld_hoc_sinh kiểm mã): mỗi bạn chỉ đọc, chỉ sửa phiếu của chính mình.
-- Các cô xem cả lớp qua ph_co_xem (kiểm noi_bo.la_nhan_su()).

begin;

create table if not exists public.ph_phieu (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  buoi text not null check (buoi ~ '^[a-z0-9-]{3,40}$'),          -- vd 'huong-dan-13-12'
  tra_loi jsonb not null default '{}'::jsonb,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  primary key (hoc_sinh_id, buoi)
);

alter table public.ph_phieu enable row level security;
drop policy if exists doc_ph_phieu on public.ph_phieu;
create policy doc_ph_phieu on public.ph_phieu for select using (noi_bo.la_nhan_su());
revoke all on public.ph_phieu from anon;
revoke insert, update, delete on public.ph_phieu from authenticated;

-- Chỉ giữ các ô đã biết, mỗi ô một giá trị trong danh sách; câu nhắn cô tối đa 200 chữ.
create or replace function noi_bo.ph_lam_sach(p jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare kq jsonb := '{}'::jsonb; k text; v text;
  buoc constant text[] := array['duoc', 'xem-lai', 'can-giup'];
begin
  if p is null or jsonb_typeof(p) <> 'object' then return kq; end if;
  for k, v in select key, value #>> '{}' from jsonb_each(p) loop
    if (k = 'thiet-bi' and v = any(array['ipad', 'may-tinh', 'ca-hai']))
      or (k ~ '^b[1-9]$' and v = any(buoc))
      or (k = 'thich' and v = any(array['tang3', 'luyen-nghe', 'tu-vung', 'ho-so', 'phong-thi']))
      or (k = 'loi-web' and v = any(array['khong', 'co'])) then
      kq := kq || jsonb_build_object(k, v);
    elsif k = 'nhan' and v is not null then
      v := left(btrim(regexp_replace(v, '[[:cntrl:]]', ' ', 'g')), 200);
      if v <> '' then kq := kq || jsonb_build_object(k, v); end if;
    end if;
  end loop;
  return kq;
end $$;

-- Bạn mở phiếu: trả phiếu đã lưu (để sửa) hoặc rỗng.
create or replace function public.ph_doc(p_ma text, p_buoi text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; r public.ph_phieu;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into r from public.ph_phieu where hoc_sinh_id = hs.id and buoi = p_buoi;
  return jsonb_build_object('ok', true, 'ten', hs.ten_goi, 'traLoi', coalesce(r.tra_loi, '{}'::jsonb), 'suaLuc', r.sua_luc);
end $$;

-- Bạn bấm một lựa chọn: gộp vào phiếu (bấm là lưu, bấm lại là sửa). p_xoa: các ô bạn bỏ chọn.
create or replace function public.ph_ghi(p_ma text, p_buoi text, p_tra_loi jsonb, p_xoa jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; moi jsonb; cu jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if p_buoi is null or p_buoi !~ '^[a-z0-9-]{3,40}$' then raise exception 'Phiếu này chưa đúng. Bạn tải lại trang nhé.'; end if;
  moi := noi_bo.ph_lam_sach(p_tra_loi);
  select tra_loi into cu from public.ph_phieu where hoc_sinh_id = hs.id and buoi = p_buoi for update;
  cu := coalesce(cu, '{}'::jsonb);
  if jsonb_typeof(p_xoa) = 'array' then
    cu := cu - coalesce((select array_agg(x) from jsonb_array_elements_text(p_xoa) x where x ~ '^[a-z0-9-]{1,20}$'), '{}'::text[]);
  end if;
  insert into public.ph_phieu (hoc_sinh_id, buoi, tra_loi) values (hs.id, p_buoi, cu || moi)
  on conflict (hoc_sinh_id, buoi) do update set tra_loi = excluded.tra_loi, sua_luc = now();
  return jsonb_build_object('ok', true, 'traLoi', cu || moi);
end $$;

-- Các cô: phiếu cả lớp của một buổi.
create or replace function public.ph_co_xem(p_buoi text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.la_nhan_su() then raise exception 'permission denied: trang này dành cho các cô'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('maHs', h.ma_hs, 'ten', h.ten_goi, 'traLoi', p.tra_loi, 'suaLuc', p.sua_luc)
    order by h.ma_hs) from public.ph_phieu p join public.hoc_sinh h on h.id = p.hoc_sinh_id where p.buoi = p_buoi), '[]'::jsonb);
end $$;

revoke execute on function noi_bo.ph_lam_sach(jsonb) from public, anon, authenticated;
revoke execute on function public.ph_doc(text, text), public.ph_ghi(text, text, jsonb, jsonb), public.ph_co_xem(text) from public;
grant execute on function public.ph_doc(text, text), public.ph_ghi(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.ph_co_xem(text) to authenticated;
revoke execute on function public.ph_co_xem(text) from anon;

commit;
