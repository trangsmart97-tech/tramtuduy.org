-- Khách làm thử phiếu Tầng 3 tuần 1 (cô Trang 07/12/2026): mở miễn phí, không cần mã, để phụ huynh và bạn mới
-- thấy cách Trạm Tư Duy tổ chức bài. CHỈ ÁP KHI CÔ NÓI THẲNG.
--
-- Luật:
--   1. Chỉ đề có de_thi.mo_cho_khach = true (8 phiếu tuần 1) mới làm thử được. Đề khác: báo lỗi.
--      Không dùng lại cong_khai/ld_thu_* (20261205000003_trang_dich.sql): migration đó CHƯA ÁP lên Supabase, và ld_thu_nop
--      không trả Gợi mở, kỹ năng, câu mẫu đủ, lại bỏ bài đọc (Soi lại Tầng 3 cần cả bốn).
--   2. Không ghi bảng nào: bài làm của khách chỉ giữ trên trình duyệt. Hai hàm đều "stable".
--   3. Đáp án vẫn chỉ ở Supabase: ld_khach_de trả bản học sinh (như ld_bat_dau); ld_khach_cham chấm và trả lời giải
--      để Soi lại ngay (khách không chờ cả lớp, không sổ lỗi, không bậc hồ sơ).
--   4. Học sinh có mã giữ nguyên luật cũ (QĐ-016): không hàm nào của học sinh bị đổi.
-- Hệ quả cô đã được báo: học sinh lớp xem được đề tuần 1 trước buổi học (14/12).

alter table public.de_thi add column if not exists mo_cho_khach boolean not null default false;
update public.de_thi set mo_cho_khach = true
where ma in ('tang3-tuan-1-toan-1','tang3-tuan-1-toan-2','tang3-tuan-1-tieng-anh-1','tang3-tuan-1-tieng-anh-2',
             'tang3-tuan-1-tieng-viet-1','tang3-tuan-1-tieng-viet-2','tang3-tuan-1-khoa-hoc-1','tang3-tuan-1-lich-su-1');

create or replace function noi_bo.ld_khach_de_cua(p_de text) returns public.de_thi
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  select * into de from public.de_thi where ma = p_de and loai = 'tang3' and mo_cho_khach;
  if not found then raise exception 'Phiếu này chưa mở cho khách làm thử.'; end if;
  return de;
end $$;

-- Đề bản học sinh (không đáp án) + thông tin cho Ngưỡng cửa.
create or replace function public.ld_khach_de(p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  de := noi_bo.ld_khach_de_cua(p_de);
  return jsonb_build_object('tieuDe', de.tieu_de, 'tuan', de.tuan, 'de', de.noi_dung, 'nay', noi_bo.ld_ms(now()),
    'phut', (select coalesce(sum((p->>'phut')::numeric), 0) from jsonb_array_elements(de.noi_dung->'phan') p),
    'soCau', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan'),
    'soDien', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' = 'dien'),
    'soViet', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' = 'viet'));
end $$;

-- Chấm bài khách: p_tra_loi = { id: số phương án | chữ }. Trả cùng dạng ld_t3_ket_qua (phần Soi lại cần), không ghi gì.
create or replace function public.ld_khach_cham(p_de text, p_tra_loi jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi; da jsonb; kq jsonb; ma_kn text[];
begin
  de := noi_bo.ld_khach_de_cua(p_de);
  if p_tra_loi is null or jsonb_typeof(p_tra_loi) <> 'object' or pg_column_size(p_tra_loi) > 50000 then
    raise exception 'Bài làm chưa đúng dạng. Bạn tải lại trang nhé.';
  end if;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  if da is null then raise exception 'Phiếu này chưa có lời giải.'; end if;
  kq := noi_bo.ld_cham(da, p_tra_loi);
  select array_agg(distinct v->>'kyNang') into ma_kn from jsonb_each(da->'cau') t(k, v);
  return jsonb_build_object('moSoi', true, 'khach', true, 'lan', 1,
    'diem', kq->'diemMay', 'toiDa', (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric,
    'de', jsonb_set(de.noi_dung, '{phan}', coalesce((select jsonb_agg(jsonb_set(ph, '{muc}', coalesce((select jsonb_agg(m order by j)
              from jsonb_array_elements(ph->'muc') with ordinality u(m, j) where not coalesce((m->>'anSauThi')::boolean, false)), '[]'::jsonb)) order by i)
            from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(ph, i)), '[]'::jsonb)),
    'chiTiet', (select coalesce(jsonb_object_agg(t.k, jsonb_build_object('dung', coalesce((kq->'chiTiet'->t.k->>'dung')::boolean, false),
                  'choCham', coalesce((kq->'chiTiet'->t.k->>'choCham')::boolean, false),
                  'dapAn', case when t.v->>'loai' = 'chon' then t.v->'dung' else noi_bo.ld_mang(coalesce(t.v->'dapAn', t.v->'chapNhan')) end,
                  'goiMo', coalesce(t.v->>'goiMo', ''), 'giaiThich', coalesce(t.v->>'giaiThich', ''), 'meo', coalesce(t.v->>'meo', ''),
                  'kyNang', t.v->>'kyNang')), '{}'::jsonb)
                from jsonb_each(da->'cau') t(k, v)),
    'kyNang', coalesce((select jsonb_object_agg(k.ma, k.ten) from public.ky_nang k where k.ma = any(ma_kn)), '{}'::jsonb));
end $$;

-- Hình của câu (nếu đề có tệp riêng).
create or replace function public.ld_khach_tep(p_de text, p_ten text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.tep_de;
begin
  perform noi_bo.ld_khach_de_cua(p_de);
  select * into t from public.tep_de where ma_de = p_de and ten = p_ten;
  if not found then raise exception 'Thiếu tệp %.', p_ten; end if;
  return jsonb_build_object('loai', t.loai, 'duLieu', translate(encode(t.du_lieu, 'base64'), E'\n', ''));
end $$;

revoke execute on function noi_bo.ld_khach_de_cua(text) from public, anon, authenticated;
revoke execute on function public.ld_khach_de(text), public.ld_khach_cham(text, jsonb), public.ld_khach_tep(text, text) from public;
grant execute on function public.ld_khach_de(text), public.ld_khach_cham(text, jsonb), public.ld_khach_tep(text, text) to anon, authenticated;
