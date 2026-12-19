-- CHƯA ÁP. Cô Trang chạy, sau khi phiên Review mã soát (QĐ-085).
-- Màn “Chấm phiếu giấy” (cô Trang giao 19/12/2026): các cô chấm phần tự luận trên phiếu giấy theo khung điểm, từng em, từng tuần.
-- Ba loại: Toán tự luận 8 điểm · Đọc hiểu 8 điểm · Viết Tiếng Anh 10 điểm. (Viết đoạn Tiếng Việt đã có màn Kỹ năng viết.)
-- Điểm chưa duyệt nằm ở bảng riêng cham_phieu, chỉ các cô đọc qua hàm; ba mẹ không đọc được.
-- Cô Trang duyệt thì mới tạo bai_lam loại 'de_giay' và các dòng cham_tay để điểm lên hồ sơ. Bỏ duyệt thì gỡ khỏi hồ sơ, bản chấm còn nguyên.
-- Chỉ thêm mới, không đổi bảng cũ.

create table public.cham_phieu_khung (
  loai text not null, ma text not null, thu_tu int not null, ten text not null, goi_y text not null, toi_da numeric not null check (toi_da > 0),
  primary key (loai, ma)
);
insert into public.cham_phieu_khung (loai, ma, thu_tu, ten, goi_y, toi_da) values
 ('toan','T1',1,'Hiểu đề','Nêu đúng điều đã cho và điều phải tìm.',1),
 ('toan','T2',2,'Cách làm','Chọn cách giải đúng; các bước theo thứ tự.',3),
 ('toan','T3',3,'Tính đúng','Phép tính và đơn vị đúng.',2),
 ('toan','T4',4,'Trình bày, đáp số','Có lời giải cho mỗi phép tính; có đáp số.',1),
 ('toan','T5',5,'Giải thích vì sao','Nói được vì sao chọn cách làm ấy.',1),
 ('doc_hieu','D1',1,'Tìm chi tiết','Dẫn đúng chi tiết có trong bài đọc.',2),
 ('doc_hieu','D2',2,'Biện pháp tu từ','Gọi đúng tên biện pháp và nói được tác dụng.',2),
 ('doc_hieu','D3',3,'Điều bài đọc muốn nói','Nêu được thông điệp bằng lời của mình.',2),
 ('doc_hieu','D4',4,'Ý kiến của mình','Có ý kiến, có lý do hoặc ví dụ.',2),
 ('viet_anh','E1',1,'Đủ ý đề hỏi','Trả lời đủ các ý trong đề.',3),
 ('viet_anh','E2',2,'Ngữ pháp','Đúng thì, đúng trật tự câu.',3),
 ('viet_anh','E3',3,'Từ vựng','Dùng từ đúng nghĩa, có từ đã học.',2),
 ('viet_anh','E4',4,'Mạch lạc','Câu nối với câu, đọc lên hiểu ngay.',1),
 ('viet_anh','E5',5,'Chính tả, dấu câu','Viết hoa, dấu chấm, đúng chữ.',1);
alter table public.cham_phieu_khung enable row level security;
revoke all on public.cham_phieu_khung from anon, authenticated;

create table public.cham_phieu (
  id uuid primary key default gen_random_uuid(),
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tuan int not null check (tuan between 1 and 26),
  loai text not null check (loai in ('toan', 'doc_hieu', 'viet_anh')),
  phieu int not null check (phieu between 1 and 5),
  ngay date not null,
  diem jsonb not null,
  tot text, tiep text, ghi_chu text,
  nguoi text not null, luc timestamptz not null default now(),
  bai_lam_id uuid references public.bai_lam(id) on delete set null,
  duyet_luc timestamptz, duyet_boi text,
  unique (hoc_sinh_id, tuan, loai, phieu)
);
create index cham_phieu_bai_lam on public.cham_phieu (bai_lam_id);
alter table public.cham_phieu enable row level security;
revoke all on public.cham_phieu from anon, authenticated;

create function noi_bo.cp_ten(p_loai text) returns text language sql immutable set search_path = '' as $$
  select case p_loai when 'toan' then 'Toán tự luận' when 'doc_hieu' then 'Đọc hiểu' else 'Viết Tiếng Anh' end $$;

-- Gỡ điểm khỏi hồ sơ (bản chấm giữ nguyên).
create function noi_bo.cp_go(p_id uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare v uuid;
begin
  select bai_lam_id into v from public.cham_phieu where id = p_id for update;
  update public.cham_phieu set bai_lam_id = null, duyet_luc = null, duyet_boi = null where id = p_id;
  if v is not null then delete from public.bai_lam where id = v and loai = 'de_giay'; end if;
end $$;

create function public.cp_co_bang(p_tuan int, p_loai text, p_phieu int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return jsonb_build_object(
    'khung', (select coalesce(jsonb_agg(jsonb_build_object('ma', k.ma, 'ten', k.ten, 'goiY', k.goi_y, 'toiDa', k.toi_da) order by k.thu_tu), '[]'::jsonb)
              from public.cham_phieu_khung k where k.loai = p_loai),
    'em', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'maHs', h.ma_hs, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi,
              'phieu', case when c.id is null then null else jsonb_build_object('id', c.id, 'ngay', c.ngay, 'diem', c.diem, 'tot', c.tot, 'tiep', c.tiep,
                 'ghiChu', c.ghi_chu, 'nguoi', coalesce((select n.ho_ten from public.nhan_su n where n.email = c.nguoi), c.nguoi), 'luc', c.luc, 'duyetLuc', c.duyet_luc) end) order by h.ma_hs), '[]'::jsonb)
           from public.hoc_sinh h left join public.cham_phieu c on c.hoc_sinh_id = h.id and c.tuan = p_tuan and c.loai = p_loai and c.phieu = p_phieu
           where h.dang_hoc and not h.la_mau),
    'choDuyet', (select count(*) from public.cham_phieu c where c.duyet_luc is null));
end $$;

create function public.cp_co_ghi(p_hs uuid, p_tuan int, p_loai text, p_phieu int, p_ngay date, p_diem jsonb, p_tot text, p_tiep text, p_ghi_chu text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare k record; v_id uuid; d numeric; cu public.cham_phieu; moi jsonb := '{}'::jsonb;
begin
  if not (noi_bo.co_vai('cham_bai') or noi_bo.co_vai('giao_vu') or noi_bo.co_vai('giang_day')) then
    raise exception 'Cô Ngọc, cô Nguyên và cô Trang ghi được điểm phiếu giấy.'; end if;
  if not exists (select 1 from public.cham_phieu_khung where loai = p_loai) then raise exception 'Chưa có khung điểm cho loại phiếu này.'; end if;
  if not exists (select 1 from public.hoc_sinh where id = p_hs and dang_hoc) then raise exception 'Không tìm thấy bạn này trong lớp.'; end if;
  if p_ngay is null or p_ngay > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'Ngày làm bài cần là hôm nay hoặc ngày trước đó.'; end if;
  for k in select * from public.cham_phieu_khung where loai = p_loai order by thu_tu loop
    if jsonb_typeof(p_diem->k.ma) is distinct from 'number' then raise exception 'Còn thiếu điểm mục “%”.', k.ten; end if;
    d := (p_diem->>k.ma)::numeric;
    if d < 0 or d > k.toi_da or d * 4 <> trunc(d * 4) then
      raise exception 'Điểm mục “%” cần từ 0 đến %, theo bước 0,25.', k.ten, trim_scale(k.toi_da); end if;
    moi := moi || jsonb_build_object(k.ma, d);
  end loop;
  if length(coalesce(p_tot, '')) > 400 or length(coalesce(p_tiep, '')) > 400 or length(coalesce(p_ghi_chu, '')) > 400 then
    raise exception 'Mỗi lời nhận xét tối đa 400 chữ cái.'; end if;
  select * into cu from public.cham_phieu where hoc_sinh_id = p_hs and tuan = p_tuan and loai = p_loai and phieu = p_phieu for update;
  -- Sửa điều ba mẹ đang thấy thì phải qua cô Trang duyệt lại.
  if cu.duyet_luc is not null and (cu.diem, cu.ngay, coalesce(cu.tot, ''), coalesce(cu.tiep, ''))
       is distinct from (moi, p_ngay, coalesce(btrim(p_tot), ''), coalesce(btrim(p_tiep), '')) then perform noi_bo.cp_go(cu.id); end if;
  insert into public.cham_phieu (hoc_sinh_id, tuan, loai, phieu, ngay, diem, tot, tiep, ghi_chu, nguoi)
  values (p_hs, p_tuan, p_loai, p_phieu, p_ngay, moi, nullif(btrim(p_tot), ''), nullif(btrim(p_tiep), ''), nullif(btrim(p_ghi_chu), ''), noi_bo.toi_email())
  on conflict (hoc_sinh_id, tuan, loai, phieu) do update set ngay = excluded.ngay, diem = excluded.diem, tot = excluded.tot, tiep = excluded.tiep,
    ghi_chu = excluded.ghi_chu, nguoi = excluded.nguoi, luc = now()
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'duyet', (select duyet_luc is not null from public.cham_phieu where id = v_id));
end $$;

create function public.cp_co_duyet(p_id uuid[], p_co boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare c public.cham_phieu; v_bai uuid; n int := 0;
begin
  if not noi_bo.co_vai('giang_day') then raise exception 'Chỉ cô Trang duyệt được điểm phiếu giấy.'; end if;
  for c in select * from public.cham_phieu where id = any(p_id) and (duyet_luc is null) = p_co for update loop
    if p_co then
      insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, ghi_chu, duyet_luc, duyet_boi)
      values (c.hoc_sinh_id, 'de_giay', 'phieu-' || replace(c.loai, '_', '-') || '-tuan-' || c.tuan || '-' || c.phieu,
        noi_bo.cp_ten(c.loai) || ' tuần ' || c.tuan || ', phiếu ' || c.phieu, c.ngay, c.tuan, 3,
        nullif(concat_ws(E'\n', 'Con làm tốt: ' || c.tot, 'Con làm tiếp: ' || c.tiep), ''), now(), noi_bo.toi_email())
      returning id into v_bai;
      insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da, nguoi_cham)
      select v_bai, k.ma, k.ten, (c.diem->>k.ma)::numeric, k.toi_da, c.nguoi from public.cham_phieu_khung k where k.loai = c.loai order by k.thu_tu;
      update public.bai_lam set diem = t.d, diem_toi_da = t.m
        from (select sum(diem) d, sum(diem_toi_da) m from public.cham_tay where bai_lam_id = v_bai) t where id = v_bai;
      update public.cham_phieu set bai_lam_id = v_bai, duyet_luc = now(), duyet_boi = noi_bo.toi_email() where id = c.id;
    else
      perform noi_bo.cp_go(c.id);
    end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'so', n);
end $$;

-- Việc chờ cô Trang duyệt, mọi tuần.
create function public.cp_co_cho() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'hoTen', h.ho_ten, 'maHs', h.ma_hs, 'tuan', c.tuan, 'loai', c.loai, 'phieu', c.phieu, 'ngay', c.ngay,
      'tot', c.tot, 'tiep', c.tiep, 'ghiChu', c.ghi_chu, 'nguoi', coalesce((select n.ho_ten from public.nhan_su n where n.email = c.nguoi), c.nguoi), 'duyetLuc', c.duyet_luc,
      'muc', (select jsonb_agg(jsonb_build_object('ten', k.ten, 'diem', (c.diem->>k.ma)::numeric, 'toiDa', k.toi_da) order by k.thu_tu) from public.cham_phieu_khung k where k.loai = c.loai))
      order by c.duyet_luc desc nulls first, c.tuan desc, c.loai, h.ma_hs)
    from public.cham_phieu c join public.hoc_sinh h on h.id = c.hoc_sinh_id
    where c.duyet_luc is null or c.duyet_luc > now() - interval '14 days'), '[]'::jsonb);
end $$;

-- Hồ sơ học sinh, ba mẹ (mở bằng mã): chỉ phiếu cô Trang đã duyệt, mới nhất trước.
create function public.ld_phieu_giay(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return coalesce((select jsonb_agg(jsonb_build_object('ten', noi_bo.cp_ten(c.loai) || ' tuần ' || c.tuan || ', phiếu ' || c.phieu, 'ngay', c.ngay,
      'diem', b.diem, 'toi', b.diem_toi_da, 'tot', c.tot, 'tiep', c.tiep,
      'muc', (select jsonb_agg(jsonb_build_array(k.ten, (c.diem->>k.ma)::numeric, k.toi_da) order by k.thu_tu) from public.cham_phieu_khung k where k.loai = c.loai))
      order by c.ngay desc, c.tuan desc, c.loai, c.phieu desc)
    from public.cham_phieu c join public.bai_lam b on b.id = c.bai_lam_id
    where c.hoc_sinh_id = hs.id and c.duyet_luc is not null), '[]'::jsonb);
end $$;

revoke execute on function public.ld_phieu_giay(text) from public;
grant execute on function public.ld_phieu_giay(text) to anon, authenticated;
revoke execute on function noi_bo.cp_ten(text), noi_bo.cp_go(uuid) from public, anon, authenticated;
revoke execute on function public.cp_co_bang(int, text, int), public.cp_co_cho(), public.cp_co_duyet(uuid[], boolean),
  public.cp_co_ghi(uuid, int, text, int, date, jsonb, text, text, text) from public, anon;
grant execute on function public.cp_co_bang(int, text, int), public.cp_co_cho(), public.cp_co_duyet(uuid[], boolean),
  public.cp_co_ghi(uuid, int, text, int, date, jsonb, text, text, text) to authenticated;

-- Cách kiểm (chỉ đọc): phải ra 14.
-- select count(*) from public.cham_phieu_khung;
