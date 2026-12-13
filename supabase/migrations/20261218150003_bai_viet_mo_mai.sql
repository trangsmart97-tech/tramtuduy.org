-- QĐ-098 (cô Trang 13/12/2026): các tuần đã qua luôn làm lại được; em nào làm lại thì ghi vào hồ sơ.
-- Bài viết (loai bai_viet) đóng cùng ngày với Tầng 3: 23:59 ngày 31/07/2027 giờ Việt Nam.
-- Chỉ dời giờ ĐÓNG về sau; không đụng giờ mở, nội dung đề, đáp án hay lượt thi. Chạy lại vẫn an toàn.
-- Cốt lõi (tu_kiem) CHƯA đổi: chờ phiên Cốt lõi (QĐ-094) và cô quyết.
update public.de_thi
   set dong = timestamp '2027-07-31 23:59' at time zone 'Asia/Ho_Chi_Minh'
 where loai = 'bai_viet'
   and dong < timestamp '2027-07-31 23:59' at time zone 'Asia/Ho_Chi_Minh';

-- Kiểm: phải ra 0 dòng.
-- select ma, dong from public.de_thi where loai = 'bai_viet' and dong <> timestamp '2027-07-31 23:59' at time zone 'Asia/Ho_Chi_Minh';
