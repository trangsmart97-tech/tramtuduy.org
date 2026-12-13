-- CHƯA ÁP. Cô Trang chạy, sau khi phiên Review mã 2 soát (QĐ-085). Chạy trước khi đăng bài Cốt lõi mới (trước 22:00 17/12/2026).
-- QĐ-103 Q4 (cô Trang duyệt tối 13/12): ĐÓNG, KHÔNG XOÁ ba bài “Tự kiểm CỐT LÕI” cũ (mã cot-loi-tuan-1, -2, -3, loại tu_kiem).
-- Bài Cốt lõi mới có mã cot-loi-tuan-n-<môn> (năm bài mỗi tuần), nên ba bài cũ không còn dùng.
-- Chỉ đóng khi ba bài chưa có lượt làm nào (điều phối kiểm 0 lượt trưa 13/12). Có lượt thì DỪNG, không đổi gì, báo điều phối.
-- Đóng = giờ đóng là lúc chạy lệnh; giờ mở lùi về trước đó 1 phút nếu đang ở tương lai (bảng de_thi bắt buộc đóng sau mở).
-- Đề, đáp án, tệp hình giữ nguyên trong kho. Bài đóng thì không còn hiện ở “Bài của bạn” và ô theo dõi tuần.
-- Sau lệnh này, migration 20261218130002_cot_loi_8_gio.sql (dời 06:00 → 08:00) không còn bài nào để đổi; chạy hay không đều được.

do $kiem$ declare n int; begin
  select count(*) into n from public.luot_thi where ma_de in ('cot-loi-tuan-1', 'cot-loi-tuan-2', 'cot-loi-tuan-3');
  if n > 0 then
    raise exception 'Ba bài Cốt lõi cũ đã có % lượt làm. Dừng, không đóng; báo điều phối (QĐ-103 Q4 chỉ đóng khi 0 lượt).', n;
  end if;
end $kiem$;

update public.de_thi
   set mo = least(mo, now() - interval '1 minute'),
       dong = now()
 where ma in ('cot-loi-tuan-1', 'cot-loi-tuan-2', 'cot-loi-tuan-3')
   and loai = 'tu_kiem'
   and dong > now();

-- Cách kiểm (chỉ đọc): ba dòng, cột da_dong đều true, so_luot đều 0.
-- select d.ma, d.dong <= now() da_dong, (select count(*) from public.luot_thi l where l.ma_de = d.ma) so_luot
--   from public.de_thi d where d.ma in ('cot-loi-tuan-1','cot-loi-tuan-2','cot-loi-tuan-3') order by d.ma;
