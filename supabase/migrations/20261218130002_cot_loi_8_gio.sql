-- CHƯA ÁP. Cô Trang chạy (trước 06:00 thứ Sáu 18/12/2026).
-- Cô Trang 12/12: phiếu Cốt lõi cô gửi lúc 8:00 sáng thứ Sáu. Trên máy chủ ba bài Cốt lõi tuần 1–3 đang mở 06:00
-- (kiểm 12/12 09:43, chỉ đọc: cot-loi-tuan-1 18/12 06:00, cot-loi-tuan-2 25/12 06:00, cot-loi-tuan-3 01/01 06:00).
-- Lệnh này dời giờ mở sang 08:00 cùng ngày. Chỉ đổi bài loại tu_kiem có giờ mở đúng 06:00; không đụng bài nào khác.
-- Tệp đề gốc (07 ĐỀ THI VÀ MỐC/CỐT LÕI TUẦN, 08 CHỜ ĐĂNG WEB) đã đổi moDe sang 08:00, nên đăng lại cũng giữ 08:00.
update public.de_thi
   set mo = mo + interval '2 hours'
 where loai = 'tu_kiem'
   and to_char(mo at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') = '06:00';

-- Cách kiểm (chạy sau lệnh trên): ba dòng, cột mo_vn đều 08:00 thứ Sáu.
-- select ma, (mo at time zone 'Asia/Ho_Chi_Minh')::text mo_vn from public.de_thi where loai = 'tu_kiem' order by tuan;
