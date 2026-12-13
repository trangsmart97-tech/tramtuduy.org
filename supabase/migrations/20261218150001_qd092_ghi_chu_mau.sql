-- QĐ-092 (cô Trang 13/12/2026): "Thực chiến" là tinh thần của khoá (Tầng 3, Mốc, đề thi chặng 2), không phải một loại bài.
-- Sửa ghi chú coach của học sinh mẫu (khách xem được ở Bàn làm việc bản xem thử). Chỉ đụng hàng của học sinh mẫu.
-- CHƯA ÁP: cô Trang chạy khi tiện; chạy lại nhiều lần vẫn an toàn.
update public.ghi_chu_coach g
   set van_de   = replace(g.van_de, 'Điểm Thực chiến giảm hai tuần liền', 'Điểm Tầng 3 giảm hai tuần liền'),
       ke_hoach = replace(g.ke_hoach, 'theo dõi lại sau Thực chiến tuần 7', 'theo dõi lại sau Tầng 3 tuần 7')
  from public.hoc_sinh h
 where h.id = g.hoc_sinh_id and h.la_mau
   and (g.van_de ilike '%Thực chiến%' or g.ke_hoach ilike '%Thực chiến%');

-- Kiểm: kết quả phải là 0.
-- select count(*) from public.ghi_chu_coach where van_de ilike '%Thực chiến%' or ke_hoach ilike '%Thực chiến%';
