-- CHƯA ÁP. Cô Trang chạy khi duyệt (không gấp: chỉ ảnh hưởng từ tuần 8, tháng 02/2027).
-- Sửa lỗi 12/12 (review mã #18, S3): máy chủ đếm tuần không trừ nghỉ Tết, nên phiếu tuần 8 mở 01/02 thay vì 15/02/2027.
-- Chuẩn là KHUNG CHƯƠNG TRÌNH 18 TUẦN v2 (web/public/phong-hoc/lich-khung-v2.js, tuan-hoc.js): tuần 7 thứ Hai 25/01/2027,
-- nghỉ Tết hai tuần, tuần 8 thứ Hai 15/02/2027; từ tuần 8 trở đi mỗi tuần muộn 14 ngày so với đếm thẳng.
-- Kiểm trước khi viết (11/12 15:30, chỉ đọc): de_thi chưa có phiếu nào từ tuần 6 tới 10, nên không phải dời giờ mở phiếu cũ.
-- Lệnh dưới vẫn dời các phiếu tuần >= 8 mở theo tuần (không có lop_mo) nếu sau này có, để chắc chắn.
create or replace function noi_bo.ld_mo_tuan(p_tuan int) returns timestamptz
language sql stable set search_path = '' as $$
  select ((noi_bo.ld_tuan_1() + 7 * (p_tuan - 1) + case when p_tuan >= 8 then 14 else 0 end)::timestamp)
         at time zone 'Asia/Ho_Chi_Minh'
$$;

update public.de_thi
   set mo = noi_bo.ld_mo_tuan(tuan)
 where tuan >= 8 and lop_mo is null
   and mo = ((noi_bo.ld_tuan_1() + 7 * (tuan - 1))::timestamp) at time zone 'Asia/Ho_Chi_Minh';
