-- CHƯA ÁP. Cô Trang chạy sau khi phiên Review mã soát (QĐ-085), sau 20261219210003.
-- Ô theo dõi tuần chỉ hiện bài Cốt lõi của tuần hiện hành (điều phối giao S3 13/12; QĐ-098, QĐ-103).
-- Cốt lõi mở tới 31/07/2027 để làm lại, nên "đang mở" không còn nghĩa là "của tuần này". Bản trước (20261204000001) liệt kê
-- mọi bài tu_kiem đang mở: các tuần cũ sẽ dồn lại như việc còn nợ.
-- Nay: chỉ các bài tu_kiem của tuần Cốt lõi mới nhất đã mở (tuần lớn nhất có mo <= p_luc), tức bài mở 08:00 thứ Sáu tới trước
-- 08:00 thứ Sáu sau (nghỉ Tết thì bài tuần 7 hiện tới khi tuần 8 mở). Bài tuần cũ vẫn làm lại được trên luyende và vẫn vào hồ sơ;
-- chỉ không hiện ở đây. Xếp theo môn: Toán, Tiếng Anh, Tiếng Việt, Khoa học, Lịch sử – Địa lí.
-- Chỉ đổi noi_bo.tn_trang_thai; tn_vao, tn_ph_vao (gọi hàm này) giữ nguyên. Thử: node cong-cu/luyen-de/thu_tn_cot_loi.mjs (PGlite).
create or replace function noi_bo.tn_trang_thai(p_hs uuid, p_luc timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with tuan_nay as (
    select max(d.tuan) n from public.de_thi d where d.loai = 'tu_kiem' and d.tuan is not null and d.mo <= p_luc and p_luc < d.dong
  )
  select jsonb_build_object(
    'tuanNgay', noi_bo.tn_tuan(p_luc),
    'moTu', date '2026-12-19',
    'daDienLuc', (select noi_bo.ld_ms(t.luc) from public.theo_doi_tuan t where t.hoc_sinh_id = p_hs and t.tuan_ngay = noi_bo.tn_tuan(p_luc)),
    'tuanCotLoi', (select n from tuan_nay),
    'tuKiem', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'dong', noi_bo.ld_ms(d.dong),
                                     'daNop', exists (select 1 from public.luot_thi l where l.ma_de = d.ma and l.hoc_sinh_id = p_hs and l.nop is not null))
                                   order by d.mo, array_position(array['toan','tieng-anh','tieng-viet','khoa-hoc','ls-dl'],
                                                                 substring(d.ma from '^cot-loi-tuan-[0-9]+-(.+)$')), d.ma)
                        from public.de_thi d where d.loai = 'tu_kiem' and d.mo <= p_luc and p_luc < d.dong
                          and d.tuan = (select n from tuan_nay)), '[]'::jsonb))
$$;
revoke execute on function noi_bo.tn_trang_thai(uuid, timestamptz) from public, anon, authenticated;

-- Cách kiểm sau khi chạy (chỉ đọc): một dòng, true.
-- select pg_get_functiondef('noi_bo.tn_trang_thai(uuid,timestamptz)'::regprocedure) like '%tuan_nay%';
