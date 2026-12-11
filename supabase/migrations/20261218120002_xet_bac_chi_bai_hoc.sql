-- Bậc chủ đề chỉ tính từ bài học thật (QĐ-082, review mã 12/12 lỗi #2 và #7). CHƯA ÁP: review-ma áp sau khi cô cho phép.
-- 1. noi_bo.ld_xet_bac chỉ xét bài Tầng 3, Mốc, thi thực chiến. Đề đầu vào, đề thử, Luyện nghe… không gắn bậc "Nhớ" nữa:
--    trước đây mỗi em nhận 34 chủ đề bậc Nhớ từ Đề đầu vào (09/12), nên ngày 14/12 chủ đề có câu Vận dụng đúng
--    sẽ nhảy thẳng lên bậc Vận dụng ngay lần đầu (14/12 − 09/12 ≥ 7 ngày tính sai từ ngày Nhớ giả).
-- 2. Đúng/sai từng câu lấy theo noi_bo.ld_cau_sau_cham (một luật với hồ sơ): câu tự luận chưa chấm không tính là sai,
--    câu điền cô chấm tay đủ điểm là đúng. "Quá nửa" tính trên các câu đã có đúng/sai.
-- 3. Cô chấm xong câu cuối cùng của một bài (ld_co_cham → trigger ld_cong_diem) thì bài được xét bậc lại (bậc chỉ lên).
-- 4. Dọn dữ liệu: xoá dòng ld_bac_chu_de bậc 1, chưa có hieu_luc, mà chủ đề không có trong bài Tầng 3/Mốc/thực chiến
--    nào của em ấy (bậc giả từ Đề đầu vào). Dòng còn lại: ngày Nhớ đưa về lần đầu chủ đề ấy có trong bài học thật.
--    Kho thật, đọc 15:01 11/12: 273 dòng (HS-01…07 mỗi em 34, THU-CO 35) → xoá 270, giữ 3 (THU-CO).
--    Câu đếm trước/sau (chạy trong cùng giao dịch khi áp):
--      select count(*) from public.ld_bac_chu_de;                         -- trước 273, sau 3
--      select count(*) from public.ld_bac_chu_de d where not exists (select 1 from public.bai_lam b
--        join public.cau_tra_loi c on c.bai_lam_id = b.id where b.hoc_sinh_id = d.hoc_sinh_id
--        and c.ma_chu_de = d.ma_chu_de and b.loai in ('tang3','moc','thuc_chien'));   -- sau phải là 0
-- Không đổi bảng, không đổi trang.

create or replace function noi_bo.ld_xet_bac(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare b public.bai_lam; r record; qua_nua boolean; cd public.ld_bac_chu_de; nay timestamptz := now(); so_ngay int;
begin
  select * into b from public.bai_lam where id = p_bai;
  if not found or b.loai not in ('tang3', 'moc', 'thuc_chien') then return; end if;
  select 2 * count(*) filter (where q.dung) > count(*) into qua_nua
  from noi_bo.ld_cau_sau_cham(p_bai) q where q.dung is not null;
  for r in select c.ma_chu_de,
      bool_or(q.dung and c.bloom = 'Vận dụng') vd,
      bool_or(q.dung and c.bloom in ('Phân tích','Đánh giá','Sáng tạo') and c.chac = 'chac') vdc
    from public.cau_tra_loi c join noi_bo.ld_cau_sau_cham(p_bai) q on q.ma_cau = c.ma_cau
    where c.bai_lam_id = p_bai and c.ma_chu_de is not null group by c.ma_chu_de
  loop
    insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac, nho_luc) values (b.hoc_sinh_id, r.ma_chu_de, 1, nay)
    on conflict do nothing;
    select * into cd from public.ld_bac_chu_de where hoc_sinh_id = b.hoc_sinh_id and ma_chu_de = r.ma_chu_de for update;
    so_ngay := b.ngay - (cd.nho_luc at time zone 'Asia/Ho_Chi_Minh')::date;
    if b.loai = 'tang3' and qua_nua and cd.bac < 2 then
      cd.bac := 2; cd.hieu_luc := nay;
    end if;
    if coalesce(r.vd, false) and cd.bac = 2 and so_ngay >= 7 then
      cd.bac := 3; cd.van_dung_luc := nay;
    end if;
    if coalesce(r.vdc, false) and cd.bac = 3 and (b.loai = 'moc' or so_ngay between 21 and 42) then
      cd.bac := 4; cd.van_dung_cao_luc := nay;
    end if;
    update public.ld_bac_chu_de set bac = cd.bac, hieu_luc = cd.hieu_luc, van_dung_luc = cd.van_dung_luc, van_dung_cao_luc = cd.van_dung_cao_luc
    where hoc_sinh_id = cd.hoc_sinh_id and ma_chu_de = cd.ma_chu_de;
  end loop;
end $$;

-- Điểm cô chấm cộng vào bài làm (giữ nguyên như 20261120000001), thêm: chấm xong câu cuối thì xét bậc lại bài ấy.
create or replace function noi_bo.ld_cong_diem() returns trigger
language plpgsql security definer set search_path = '' as $$
declare bai uuid := coalesce(new.bai_lam_id, old.bai_lam_id); cau text := coalesce(new.ma_cau, old.ma_cau); con int;
begin
  if not exists (select 1 from public.luot_thi where bai_lam_id = bai) then return null; end if;
  update public.cau_tra_loi c set diem = (select sum(t.diem) from public.cham_tay t where t.bai_lam_id = bai and t.ma_cau = cau)
  where c.bai_lam_id = bai and c.ma_cau = cau;
  select count(*) into con from public.cham_tay where bai_lam_id = bai and diem is null;
  update public.bai_lam b set
    diem = (select coalesce(sum(c.diem), 0) from public.cau_tra_loi c where c.bai_lam_id = bai),
    ghi_chu = concat_ws(' ',
      case when con > 0 then 'Điểm mới gồm phần máy chấm và phần cô đã chấm; còn ' || con || ' câu cô chấm.' end,
      case when (select nop_muon from public.luot_thi where bai_lam_id = bai limit 1) then 'Nộp sau giờ quy định.' end)
  where b.id = bai;
  if con = 0 and tg_op <> 'DELETE' then perform noi_bo.ld_xet_bac(bai); end if;
  return null;
end $$;

-- Dọn bậc giả từ Đề đầu vào và đề thử.
delete from public.ld_bac_chu_de d
where d.bac = 1 and d.hieu_luc is null
  and not exists (select 1 from public.bai_lam b join public.cau_tra_loi c on c.bai_lam_id = b.id
    where b.hoc_sinh_id = d.hoc_sinh_id and c.ma_chu_de = d.ma_chu_de and b.loai in ('tang3', 'moc', 'thuc_chien'));

update public.ld_bac_chu_de d set nho_luc = x.dau
from (select b.hoc_sinh_id, c.ma_chu_de, min(b.tao_luc) dau
      from public.bai_lam b join public.cau_tra_loi c on c.bai_lam_id = b.id
      where b.loai in ('tang3', 'moc', 'thuc_chien') and c.ma_chu_de is not null group by 1, 2) x
where x.hoc_sinh_id = d.hoc_sinh_id and x.ma_chu_de = d.ma_chu_de and d.nho_luc < x.dau;

revoke execute on function noi_bo.ld_xet_bac(uuid) from public, anon, authenticated;
