-- Điểm danh một chạm trên Bàn làm việc → tab Cô Ngọc · Giáo vụ (G7, cô Trang duyệt G2–G12 tối 13/12/2026, QĐ-102).
-- CHƯA ÁP: cô Trang chạy một lệnh sau khi phiên Review mã soát, TRƯỚC khi đẩy web điểm danh (trang ghi bằng upsert cần khoá). Chạy lại vẫn an toàn.
--
-- Bảng chuyen_can đã có từ đầu (20261118000001) nhưng chưa ai ghi được cho học sinh thật (216 dòng, toàn học sinh mẫu; kho đọc 13/12 19:00).
-- Nay mỗi bạn mỗi ngày học có đúng một dòng: cô bấm một lần là "Có mặt", bấm lần nữa là "Vắng", lần nữa là xoá.
-- 1. Một dòng cho mỗi bạn mỗi ngày (khoá duy nhất hoc_sinh_id, ngay), để trang ghi bằng upsert, không sinh dòng trùng.
--    Trước khi tạo khoá: nếu có dòng trùng thì DỪNG, không tự xoá (cô Trang xem và quyết tay). Kho thật 13/12: 0 nhóm trùng.
-- 2. nguoi_ghi do máy chủ tự điền bằng vai của người ghi (giao_vu, giang_day…), không lấy từ trang, không ghi email
--    (ba mẹ đọc được dòng chuyên cần của con).
-- Quyền giữ như cũ: ghi được khi noi_bo.co_vai('giao_vu') (cô Ngọc, và cô Trang là quản trị); ai xem được hồ sơ bạn nào thì đọc
-- được chuyên cần bạn ấy. Mọi lần sửa vẫn vào nhật ký (trigger nhat_ky_chuyen_can).
-- Tầng 3 chờ cả lớp (noi_bo.ld_t3_lop) đã bỏ bạn có dòng vắng ngày hôm ấy: ghi vắng đúng ngày thì Soi lại mở đúng lúc.
-- Phiên Kế hoạch tuần đọc em vắng buổi nào bằng: node cong-cu/ho-so/chuyen-can.mjs (chỉ đọc).

do $$ declare n int; begin
  select count(*) into n from (select 1 from public.chuyen_can group by hoc_sinh_id, ngay having count(*) > 1) t;
  if n > 0 then
    raise exception 'chuyen_can có % nhóm trùng (cùng bạn, cùng ngày). Cô xem: select hoc_sinh_id, ngay, count(*) from public.chuyen_can group by 1, 2 having count(*) > 1; xoá tay dòng thừa rồi chạy lại.', n;
  end if;
end $$;
create unique index if not exists chuyen_can_hs_ngay on public.chuyen_can (hoc_sinh_id, ngay);
drop index if exists public.chuyen_can_hoc_sinh_id_ngay_idx;

create or replace function noi_bo.cc_nguoi_ghi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.nguoi_ghi := coalesce((select n.vai from public.nhan_su n where n.email = noi_bo.toi_email() limit 1), new.nguoi_ghi);
  return new;
end $$;
revoke execute on function noi_bo.cc_nguoi_ghi() from public, anon, authenticated;
drop trigger if exists cc_nguoi_ghi on public.chuyen_can;
create trigger cc_nguoi_ghi before insert or update on public.chuyen_can
  for each row execute function noi_bo.cc_nguoi_ghi();

-- Kiểm sau khi chạy (chỉ đọc):
--   select indexdef from pg_indexes where tablename = 'chuyen_can';   -- có chuyen_can_hs_ngay (UNIQUE), không còn chuyen_can_hoc_sinh_id_ngay_idx
--   select tgname from pg_trigger where tgrelid = 'public.chuyen_can'::regclass and not tgisinternal;   -- cc_nguoi_ghi, nhat_ky_chuyen_can
