-- Luyện nghe câu 5–6 (QĐ-096) và G8 (QĐ-102): mọi số của trang Đôi tai lấy từ kho, không lấy từ máy học sinh.
-- Thoả thuận phiên Luyện nghe với S4 ngày 13/12 (ghi chú chung ho-so-nghe-tra-loi.md, S4-chia-viec-G2-G12.md mục C).
-- Đi sau 20261213000001_ln_ho_so_chung.sql. Giữ mọi khoá cũ của khối nghe; chỉ thêm:
--   sanSang {dung, tong, tuMoiPhut}  "Sẵn sàng cho đề thật" của tuần này (và của từng tuần trong lichSu[]): câu điền
--                                    ở lần nộp đầu, nghe không quá 2 lượt, không nghe chậm; đúng là đúng cả chính tả (như đề thật).
--                                    tuMoiPhut = tốc độ trung bình (làm tròn) của các bài ấy; chưa có bài thì null.
--   soDuHaiLuot                      số lần nộp đã nghe đủ 2 lượt trước khi viết (mọi lần nộp).
--   chac {tong, dung}                câu bấm "Chắc" ở lần nộp đầu, đúng bao nhiêu.
--   tuiTu [{cum, bai, doan, luc}]    Túi từ: cụm điền đúng (mọi lần nộp) hoặc tự sửa đúng; 60 cụm mới nhất,
--                                    bỏ trùng không phân biệt hoa thường (giữ lần gần nhất); doan = đoạn bản ghi để nghe lại.
-- Bảng: ln_cau.tra (chữ bạn viết ở câu điền, tối đa 200 ký tự), ln_cau.tu_sua_chu (chữ bạn viết khi tự sửa).
-- ln_tu_sua: chỉ còn MỘT bản 4 tham số (p_viet default null). Trang cũ gọi 3 tham số vẫn chạy; xoá bản 3 tham số để
-- PostgREST không báo "could not choose the best candidate function".
-- Bài nộp trước migration (chưa có tra): câu điền đúng lấy cách viết đầu tiên của đáp án.
-- Sửa kèm: noi_bo.ln_bac đếm đúng câu chọn bấm "Chắc" mà sai (trước đây ra NULL nên bị bỏ qua).

begin;

-- ===== 1. Cột mới =====
alter table public.ln_cau add column if not exists tra text check (length(tra) <= 200);
alter table public.ln_cau add column if not exists tu_sua_chu text check (length(tu_sua_chu) <= 200);

-- ===== 2. ln_nop: như bản 20261213000001, thêm ghi chữ bạn viết ở câu điền vào ln_cau.tra =====
create or replace function public.ln_nop(p_ma text, p_bai text, p_tra_loi jsonb, p_lan_nghe integer default 0,
  p_phut numeric default null, p_chi_tiet jsonb default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare hs public.hoc_sinh; da jsonb; kq jsonb; bai uuid; lan int; nay timestamptz := now(); r record;
  ct jsonb := coalesce(p_chi_tiet, '{}'::jsonb); cc jsonb; do_dai numeric; so_tu int; dung_cau boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if length(coalesce(p_tra_loi, '{}'::jsonb)::text) > 5000 then raise exception 'Bài làm dài quá mức cho phép. Bạn báo cô nhé.'; end if;
  if length(ct::text) > 5000 then raise exception 'Bài làm dài quá mức cho phép. Bạn báo cô nhé.'; end if;
  da := noi_bo.ln_dap_an(p_bai);
  perform pg_advisory_xact_lock(hashtext(hs.id::text || p_bai));  -- hai lần bấm nộp cùng lúc không đếm sai số lần
  if (select count(*) from public.bai_lam where hoc_sinh_id = hs.id and loai = 'nghe' and ma_bai = p_bai
      and tao_luc > nay - interval '24 hours') >= 10 then
    raise exception 'Bạn đã nộp bài này 10 lần trong hôm nay. Ngày mai bạn làm lại nhé.';
  end if;
  select count(*) + 1 into lan from public.bai_lam where hoc_sinh_id = hs.id and loai = 'nghe' and ma_bai = p_bai;
  kq := noi_bo.ld_cham(da, coalesce(p_tra_loi, '{}'::jsonb));

  insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da, thoi_gian_phut, ghi_chu)
  values (hs.id, 'nghe', p_bai, (da->>'tieuDe') || ' (lần ' || lan || ')', (nay at time zone 'Asia/Ho_Chi_Minh')::date,
    nullif(da->>'tuan', '')::int, 2, (kq->>'diemMay')::numeric, (kq->>'toiDaMay')::numeric,
    case when p_phut is null then null else round(least(greatest(p_phut, 0), 60), 1) end,
    'Nghe ' || greatest(coalesce(p_lan_nghe, 0), 0) || ' lần trước khi nộp.')
  returning id into bai;

  for r in select key, value from jsonb_each(da->'cau') loop
    cc := case when jsonb_typeof(ct->'cau'->r.key) = 'object' then ct->'cau'->r.key else '{}'::jsonb end;
    dung_cau := (kq->'chiTiet'->r.key->>'dung')::boolean;
    insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da, chac)
    values (bai, r.key, coalesce(nullif(r.value->>'nhom', ''), 'Khác'),
      (select c.ma from public.chu_de c where c.ma = r.value->>'chuDe'),
      (select k.ma from public.ky_nang k where k.ma = r.value->>'kyNang'),
      case when r.value->>'bloom' in ('Nhớ','Hiểu','Vận dụng','Phân tích','Đánh giá','Sáng tạo') then r.value->>'bloom' end,
      dung_cau, (kq->'chiTiet'->r.key->>'diem')::numeric, coalesce((r.value->>'diem')::numeric, 0),
      case when cc->>'chac' in ('chac', 'hoi', 'doan') then cc->>'chac' end);
    insert into public.ln_cau (bai_lam_id, ma_cau, viec, doi_cach, loi, tra)
    values (bai, r.key, noi_bo.ln_viec(r.value->>'loai', r.value->>'kyNangNghe', r.value->>'viec'),
      case when r.value->>'doiCach' in ('mot-tu', 'ca-cau') then r.value->>'doiCach' end,
      case when r.value->>'loai' = 'dien' and dung_cau is false
           then noi_bo.ln_chan_doan(coalesce(p_tra_loi, '{}'::jsonb)->>r.key, r.value->'dapAn') end,
      case when r.value->>'loai' = 'dien' then nullif(left(btrim(coalesce(p_tra_loi, '{}'::jsonb)->>r.key), 200), '') end);
  end loop;

  -- Số từ mỗi phút: đếm chữ của bản chép lời, bỏ tên người nói ("Anna:") và dòng ghi chú trong ngoặc.
  do_dai := case when (ct->>'doDai') ~ '^[0-9]+(\.[0-9]+)?$' then least((ct->>'doDai')::numeric, 3600) end;
  select count(*) into so_tu from regexp_split_to_table(
    regexp_replace(regexp_replace(coalesce(da->>'banChepLoi', ''), '(^|\n)\([^\n]*\)', '', 'g'), '(^|\n)[^\n:]{1,30}:', '\1', 'g'),
    '\s+') w where w ~ '[A-Za-z0-9]';
  insert into public.ln_lam (bai_lam_id, lan, lan_nghe, cham, giong, tu_moi_phut, do_dai_giay)
  values (bai, lan, least(greatest(coalesce(p_lan_nghe, 0), 0), 50), coalesce(ct->'cham' = 'true'::jsonb, false),
    left(coalesce(nullif(da->>'giong', ''), nullif(ct->>'giong', '')), 20),
    case when do_dai > 5 and so_tu > 0 then round(so_tu / (do_dai / 60.0)) end, round(do_dai, 1));

  return noi_bo.ln_tra_ve(da, kq) || jsonb_build_object('vaoHoSo', true, 'lan', lan,
    'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten));
end $function$;
revoke execute on function public.ln_nop(text, text, jsonb, int, numeric, jsonb) from public;
grant execute on function public.ln_nop(text, text, jsonb, int, numeric, jsonb) to anon, authenticated;

-- ===== 3. ln_tu_sua một bản 4 tham số =====
drop function if exists public.ln_tu_sua(text, text, text);
create or replace function public.ln_tu_sua(p_ma text, p_bai text, p_cau text, p_viet text default null) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; bai uuid; viet text := nullif(left(btrim(coalesce(p_viet, '')), 200), '');
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select b.id into bai from public.bai_lam b where b.hoc_sinh_id = hs.id and b.loai = 'nghe' and b.ma_bai = p_bai
  order by b.tao_luc desc limit 1;
  if bai is null then return false; end if;
  update public.ln_cau l set tu_sua_luc = coalesce(l.tu_sua_luc, now()), tu_sua_chu = coalesce(viet, l.tu_sua_chu)
  where l.bai_lam_id = bai and l.ma_cau = p_cau
    and exists (select 1 from public.cau_tra_loi c where c.bai_lam_id = bai and c.ma_cau = p_cau and c.dung is false);
  return found;
end $$;
revoke execute on function public.ln_tu_sua(text, text, text, text) from public;
grant execute on function public.ln_tu_sua(text, text, text, text) to anon, authenticated;

-- ===== 4. Sẵn sàng cho đề thật của tuần W (tuần lịch của khoá) =====
create or replace function noi_bo.ln_san_sang(p_hs uuid, p_w int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with cau as (
    select b.id, l.tu_moi_phut, c.dung
    from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
      join public.cau_tra_loi c on c.bai_lam_id = b.id
      join public.dap_an_nghe d on d.ma_bai = b.ma_bai
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and l.lan_nghe <= 2 and not l.cham
      and noi_bo.ln_tuan_lich(b.ngay) = p_w and c.dung is not null
      and d.noi_dung->'cau'->c.ma_cau->>'loai' = 'dien')
  select jsonb_build_object('dung', count(*) filter (where dung), 'tong', count(*),
    'tuMoiPhut', (select round(avg(tu_moi_phut))::int from (select distinct id, tu_moi_phut from cau) x where tu_moi_phut is not null))
  from cau
$$;

-- ===== 5. Túi từ =====
create or replace function noi_bo.ln_tui_tu(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with nguon as (
    select b.ma_bai bai, d.noi_dung->'cau'->q.ma_cau dc,
      case when c.dung then coalesce(
             (select x from jsonb_array_elements_text(noi_bo.ld_mang(d.noi_dung->'cau'->q.ma_cau->'dapAn')) x
              where q.tra is not null and noi_bo.ld_chuan(x) = noi_bo.ld_chuan(q.tra) limit 1),
             q.tra, noi_bo.ld_mang(d.noi_dung->'cau'->q.ma_cau->'dapAn')->>0)
           else coalesce(q.tu_sua_chu, noi_bo.ld_mang(d.noi_dung->'cau'->q.ma_cau->'dapAn')->>0) end cum,
      case when c.dung then b.tao_luc else q.tu_sua_luc end luc
    from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
      join public.cau_tra_loi c on c.bai_lam_id = q.bai_lam_id and c.ma_cau = q.ma_cau
      join public.dap_an_nghe d on d.ma_bai = b.ma_bai
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and d.noi_dung->'cau'->q.ma_cau->>'loai' = 'dien'
      and (c.dung is true or q.tu_sua_luc is not null)),
  gon as (
    select distinct on (lower(btrim(cum))) btrim(cum) cum, bai, dc->'doan' doan, luc
    from nguon where coalesce(btrim(cum), '') <> ''
    order by lower(btrim(cum)), luc desc, bai)
  select coalesce(jsonb_agg(jsonb_build_object('cum', cum, 'bai', bai, 'doan', doan, 'luc', luc) order by luc desc, cum), '[]'::jsonb)
  from (select * from gon order by luc desc, cum limit 60) t
$$;

-- ===== 5b. Sửa ln_bac (phiên Hồ sơ A báo 13/12): dung_nghe = (c.dung or loi = 'chinh-ta') ra NULL khi câu sai không có kiểu lỗi
-- (câu chọn), nên "Chắc mà sai" của câu chọn không bị đếm và có thể nâng nhầm lên bậc 4. Thân hàm như 20261213000001, chỉ đổi dòng ấy.
create or replace function noi_bo.ln_bac(p_hs uuid, p_w int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with dau as (
    select b.id, b.tao_luc, l.lan_nghe, l.cham,
           (coalesce(l.giong, 'Mỹ') <> 'Mỹ' or coalesce(l.do_dai_giay, 0) >= 90 or coalesce(l.tu_moi_phut, 0) >= 140) kho
    from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1
      and noi_bo.ln_tuan_lich(b.ngay) between p_w - 3 and p_w),
  cau as (
    select d.*, q.viec, q.loi, q.doi_cach, c.chac,
           coalesce(c.dung or q.loi = 'chinh-ta', false) dung_nghe,   -- chính tả không hạ bậc nghe; câu sai chưa có kiểu lỗi (câu chọn) là sai, không phải NULL
           (d.lan_nghe <= 2 and not d.cham) dk_thi
    from dau d join public.cau_tra_loi c on c.bai_lam_id = d.id join public.ln_cau q on q.bai_lam_id = d.id and q.ma_cau = c.ma_cau
    where q.viec is not null and c.dung is not null),
  gan_nhat as (
    select bool_or(loi in ('am-cuoi', 'mao-tu')) giai_ma from cau
    where viec = 'NG2' and id = (select id from cau where viec = 'NG2' order by tao_luc desc limit 1)),
  tinh as (
    select viec, count(*) tong, count(*) filter (where dung_nghe) dung, count(distinct id) so_bai,
      count(*) filter (where dk_thi) n_thi, count(distinct id) filter (where dk_thi) b_thi,
      count(*) filter (where dk_thi and dung_nghe) d_thi,
      count(*) filter (where dk_thi and coalesce(chac, '') <> 'doan') n_thi_kd,
      count(*) filter (where dk_thi and dung_nghe and coalesce(chac, '') <> 'doan') d_thi_kd,
      bool_or(dk_thi and kho) co_kho,
      count(*) filter (where chac = 'chac') n_chac, count(*) filter (where chac = 'chac' and not dung_nghe) chac_sai,
      bool_or(doi_cach = 'ca-cau' and dung_nghe) co_ca_cau
    from cau group by viec),
  bac as (
    select t.viec, t.dung, t.tong, t.so_bai,
      case when t.tong < 4 or t.so_bai < 2 then 0     -- luật 2: chưa đủ căn cứ
      else least(
        case
          when t.n_thi >= 10 and t.b_thi >= 3 and t.co_kho and t.n_thi_kd > 0 and t.d_thi_kd >= 0.7 * t.n_thi_kd
               and t.chac_sai <= 0.15 * t.n_chac and t.d_thi >= 0.7 * t.n_thi then 4
          when t.n_thi >= 6 and t.b_thi >= 2 and t.d_thi >= 0.7 * t.n_thi then 3
          when t.dung >= 0.7 * t.tong then 2
          else 1 end,
        case when t.viec = 'NG2' and coalesce((select giai_ma from gan_nhat), false) then 2
             when t.viec = 'NG4' and not coalesce(t.co_ca_cau, false) then 3 else 4 end) end bac
    from tinh t)
  select coalesce(jsonb_object_agg(viec, jsonb_build_object('bac', bac, 'dung', dung, 'tong', tong, 'bai', so_bai)), '{}'::jsonb) from bac
$$;

-- ===== 6. Khối nghe chung: như bản 20261213000001, thêm sanSang, soDuHaiLuot, chac, tuiTu và lichSu[].sanSang =====
create or replace function noi_bo.ln_khoi_nghe(p_hs uuid, p_ngay date default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare w_nay int := noi_bo.ln_tuan_lich(coalesce(p_ngay, nullif(current_setting('ln.ngay_thu', true), '')::date,
    (now() at time zone 'Asia/Ho_Chi_Minh')::date)); w_dau int; ls jsonb := '[]'::jsonb; w int;
  dau_tuan record; truot jsonb; tu_sua int;
begin
  select min(noi_bo.ln_tuan_lich(b.ngay)) into w_dau from public.bai_lam b where b.hoc_sinh_id = p_hs and b.loai = 'nghe';
  if w_dau is not null then
    for w in greatest(w_dau, w_nay - 29)..w_nay loop
      select coalesce(sum(b.thoi_gian_phut), 0) phut, sum(b.diem) filter (where l.lan = 1) dung,
             sum(b.diem_toi_da) filter (where l.lan = 1) tong, count(*) filter (where l.lan = 1) so_bai
        into dau_tuan
        from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and noi_bo.ln_tuan_lich(b.ngay) = w;
      select coalesce(jsonb_object_agg(loi, n), '{}'::jsonb) into truot from (
        select q.loi, count(*) n from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and q.loi is not null and noi_bo.ln_tuan_lich(b.ngay) = w
        group by q.loi) x;
      select count(*) into tu_sua from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and q.tu_sua_luc is not null
          and noi_bo.ln_tuan_lich((q.tu_sua_luc at time zone 'Asia/Ho_Chi_Minh')::date) = w;
      ls := ls || jsonb_build_object('tuan', w, 'tu', to_char(noi_bo.ln_ngay_tuan(w), 'DD/MM'), 'viec', noi_bo.ln_bac(p_hs, w),
        'truot', truot, 'tuSua', tu_sua, 'phut', round(dau_tuan.phut, 1), 'dung', dau_tuan.dung, 'tong', dau_tuan.tong,
        'soBai', dau_tuan.so_bai, 'sanSang', noi_bo.ln_san_sang(p_hs, w),
        'giot', dau_tuan.phut >= 24 and coalesce(dau_tuan.tong, 0) > 0 and dau_tuan.dung >= 0.7 * dau_tuan.tong);
    end loop;
  end if;
  return jsonb_build_object(
    'tuanNay', w_nay,
    'sanSang', noi_bo.ln_san_sang(p_hs, w_nay),
    -- Số lần nộp đã nghe đủ hai lượt trước khi viết (mọi lần nộp, cả lần làm lại).
    'soDuHaiLuot', (select count(*) from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
                    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan_nghe >= 2),
    -- Câu bấm "Chắc" ở lần nộp đầu: bao nhiêu câu, đúng bao nhiêu.
    'chac', (select jsonb_build_object('tong', count(*), 'dung', count(*) filter (where c.dung))
             from public.cau_tra_loi c join public.bai_lam b on b.id = c.bai_lam_id join public.ln_lam l on l.bai_lam_id = b.id
             where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and c.chac = 'chac' and c.dung is not null),
    'tuiTu', noi_bo.ln_tui_tu(p_hs),
    'viec', noi_bo.ln_bac(p_hs, w_nay),
    'truot', coalesce((select jsonb_object_agg(loi, n) from (
        select q.loi, count(*) n from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and q.loi is not null
          and noi_bo.ln_tuan_lich(b.ngay) between w_nay - 3 and w_nay group by q.loi) x), '{}'::jsonb),
    'tuSua', (select count(*) from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
              where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and q.tu_sua_luc is not null),
    'soBai', (select count(*) from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
              where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1),
    'tuan', coalesce((select jsonb_agg(jsonb_build_object('tuan', tuan, 'phut', phut, 'dung', dung, 'tong', tong,
              'giot', phut >= 24 and tong > 0 and dung >= 0.7 * tong) order by tuan) from (
        select b.tuan, round(coalesce(sum(b.thoi_gian_phut), 0), 1) phut,
          sum(b.diem) filter (where l.lan = 1) dung, sum(b.diem_toi_da) filter (where l.lan = 1) tong
        from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and b.tuan is not null group by b.tuan) t), '[]'::jsonb),
    'lichSu', ls,
    'bai', coalesce((select jsonb_agg(x order by x->>'ngay' desc, x->>'ma') from (
        select jsonb_build_object('ma', b.ma_bai, 'ten', regexp_replace(coalesce(b.ten_bai, b.ma_bai), ' \(lần \d+\)$', ''),
          'tuan', b.tuan, 'tuanLich', noi_bo.ln_tuan_lich(b.ngay), 'ngay', b.ngay, 'dung', b.diem, 'tong', b.diem_toi_da,
          'lanNghe', l.lan_nghe, 'cham', l.cham,
          'chacSai', coalesce((select jsonb_agg(c.ma_cau order by c.ma_cau) from public.cau_tra_loi c
              left join public.ln_cau q on q.bai_lam_id = c.bai_lam_id and q.ma_cau = c.ma_cau
              where c.bai_lam_id = b.id and c.chac = 'chac' and c.dung is false and coalesce(q.loi, '') <> 'chinh-ta'), '[]'::jsonb),
          'truot', coalesce((select jsonb_object_agg(loi, n) from (select q.loi, count(*) n from public.ln_cau q
              where q.bai_lam_id = b.id and q.loi is not null group by q.loi) y), '{}'::jsonb),
          'tuSua', (select count(*) from public.ln_cau q join public.bai_lam b2 on b2.id = q.bai_lam_id
              where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe' and q.tu_sua_luc is not null),
          'phut', (select round(coalesce(sum(b2.thoi_gian_phut), 0), 1) from public.bai_lam b2
              where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe'),
          'soLan', (select count(*) from public.bai_lam b2 where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe')) x
        from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1
        order by b.ngay desc limit 60) z), '[]'::jsonb));
end $$;


revoke execute on function noi_bo.ln_san_sang(uuid, int), noi_bo.ln_tui_tu(uuid), noi_bo.ln_khoi_nghe(uuid, date)
  from public, anon, authenticated;

commit;
