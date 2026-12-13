-- G12 (QĐ-100, cô Trang duyệt 13/12/2026; QĐ-102): ghi thao tác phòng thi Tầng 3 và hồ sơ theo điểm kiến thức (diemKT).
-- Đặc tả: 11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN DE HOC SINH/do-phu-tang3/DAC TA G12.md. Trang tang3.html đã gửi khoá mới
-- (nhánh g12-thao-tac-phong-thi của luyende): p_cac[id].{ghe, doi, quaDau}; p_cac.raSoat, p_cac.conLai (cấp trên, trong ld_t3_nop).
-- Chạy sau 20261219200001. Tuần 1 thêm diemKT ở tệp riêng 20261221000002_diem_kt_tuan_1.sql.
--
-- 1. Cột mới (mặc định, nên trang Tầng 3 cũ chưa gửi khoá mới vẫn lưu, nộp như trước):
--    ld_cau_lam.ghe (số lần mở câu), .doi (số lần đổi đáp án), .lan_dau_qua (lần ghé đầu rời câu khi chưa trả lời);
--    luot_thi.ra_soat (giây ở màn rà soát), luot_thi.con_lai (giây còn lại khi nộp; tự nộp = 0);
--    cau_tra_loi.ma_diem_kt text[] (mã điểm kiến thức của câu, chép lúc nộp lần đầu).
--    KHÁC ĐẶC TẢ: raSoat, conLai ghi vào hai cột riêng, không ghi vào luot_thi.su_kien. su_kien là mảng các lần rời trang
--    (trang cô LuyenDe.tsx đếm jsonb_array_length(su_kien) và đọc từng {loai, luc}); ghi một đối tượng vào đó làm hỏng trang cô.
-- 2. ld_t3_luu: ghe, doi lưu bằng greatest (trang gửi số dồn; gói đến trễ không kéo lùi), lan_dau_qua lưu bằng OR.
--    ld_t3_nop: ghi ra_soat, con_lai (chỉ khi trang gửi) rồi nộp như cũ. ld_t3_bat_dau (qua ld_t3_cau_cua): trả thêm ghe, doi,
--    quaDau để tải lại trang giữa lượt không đếm lại từ 0.
-- 3. ma_diem_kt: trigger trước khi thêm dòng cau_tra_loi, đọc dap_an_de.noi_dung.cau[ma_cau].diemKT của bài (theo bai_lam.ma_bai).
--    Không sửa ld_nop (S3 đang sửa ld_nop cho Cốt lõi làm lại); trigger chạy cho mọi loại bài (Tầng 3, Cốt lõi tu_kiem, Mốc).
-- 4. Bốn kỹ năng phòng thi, mỗi lượt lần 1 của đề Tầng 3 (noi_bo.ld_kn_luot). Định mức một câu = phút của phần × 60 / số câu của phần.
--    KN06 Chia giờ: đạt khi không câu nào quá 2,5 lần định mức và không bị tự nộp khi còn câu trống; chưa đạt khi có câu quá
--         2,5 lần định mức và có câu trống đứng sau câu đó; trường hợp khác không tính. Lượt trang cũ (chưa có ghe) không tính.
--    KN07 Soát bài: không tính lượt tự nộp và lượt trang cũ (ra_soat trống). Đạt khi ra_soat ≥ 20 giây, hoặc có vào màn rà soát
--         và có câu mở từ hai lần trở lên (trang chưa ghi thứ tự ghé, nên "quay lại sau khi tới câu cuối" lấy gần đúng như vậy).
--    KN08 Hai lượt: đạt khi có câu đánh cờ hoặc bỏ qua ở lần ghé đầu, rồi quay lại (ghe ≥ 2) và có trả lời. Không đánh dấu,
--         không bỏ qua mà đúng hết: "không cần", không tính. Còn lại chưa đạt. Lượt trang cũ không tính.
--    KN03 Loại trừ: mỗi câu chọn có gạch là một lần quan sát (cả lượt trang cũ, vì gach đã ghi từ 06/12); đạt khi không gạch
--         phương án đúng.
--    Gộp theo em: {KN03: [đạt, quan sát], KN06: …, KN07: …, KN08: …} cùng dạng khối kyNang của ld_ho_so (trang tự xếp mức
--    Vững từ 8 lần quan sát và đạt từ 80%, Đang vững từ 60%; không hiện %). Thêm khongCan (số lượt KN08 "không cần").
-- 5. Trạng thái từng điểm kiến thức (noi_bo.ld_diem_kt), mỗi phiếu Tầng 3 đã nộp lần 1:
--    câu đo của điểm = câu lần 1 có mã đó trong ma_diem_kt, đã chấm (đúng/sai theo noi_bo.ld_cau_sau_cham; câu chờ cô chấm chưa tính).
--    'nam' Đã nắm: mọi câu đúng; điểm trọng tâm có từ 2 câu: đúng cả, hoặc đúng một câu bậc Vận dụng trở lên mà em chọn "Chắc".
--    'can' Cần gỡ: sai hết. 'dang' Đang nắm: còn lại.
--    go (Đã gỡ): điểm 'can' hay 'dang', sau giờ nộp lần 1 có một lần làm Tầng 3 lần làm lại (lan ≥ 2), bài Cốt lõi
--    (tu_kiem, mã cot-loi-tuan-n-<môn>) hoặc Mốc đúng MỌI câu mang mã ấy trong bài đó (luot_thi.dung_sai + dap_an_de).
--    (Đặc tả ghi "có câu cùng mã làm đúng"; điểm Đang nắm đã có câu đúng sẵn, làm lại đúng đúng câu ấy không phải là gỡ,
--    nên lấy "đúng mọi câu của mã trong lần đó".) Ghi lần gỡ sớm nhất {ngay, ma, lan}.
--    Không sửa số đo lần 1. Điểm không có câu đo (mức "hở") không có trong kết quả.
--    Tên, trọng tâm của điểm: de_thi.noi_dung.diemKT [{ma, ten, trongTam, muc, nheTay}]. nheTay (S4 13/12, DL02.1 tuần 2):
--    điểm dạy ngay trước giờ thi, đọc nhẹ tay: sai cả lần đầu vẫn để Đang nắm, chưa xếp Cần gỡ.
-- 6. public.ld_ho_so_diem(p_ma): {phongThi, khongCan, diemKT} cho trang hồ sơ (bạn, ba mẹ, cô). Hàm riêng, không đụng ld_ho_so
--    (thẻ B đang sửa ld_ho_so tới 16/12). Đối chiếu đêm: cong-cu/ho-so/tinh-phong-thi.mjs tính lại từ bảng gốc rồi so.

-- ===== 1. Cột =====
alter table public.ld_cau_lam add column if not exists ghe int not null default 0;
alter table public.ld_cau_lam add column if not exists doi int not null default 0;
alter table public.ld_cau_lam add column if not exists lan_dau_qua boolean not null default false;
alter table public.luot_thi add column if not exists ra_soat int;
alter table public.luot_thi add column if not exists con_lai int;
alter table public.cau_tra_loi add column if not exists ma_diem_kt text[];
do $$ begin
  alter table public.ld_cau_lam add constraint ld_cau_lam_ghe_doi check (ghe between 0 and 10000 and doi between 0 and 10000);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.luot_thi add constraint luot_thi_ra_soat_con_lai check (ra_soat between 0 and 36000 and con_lai between 0 and 36000);
exception when duplicate_object then null; end $$;

-- ===== 2. Ghi thao tác =====
-- Trạng thái từng câu của một lượt: { id: {chon, dien, gach, dau, chac, giay, ghe, doi, quaDau} }. Bản trước: 20261206000001.
create or replace function noi_bo.ld_t3_cau_cua(p_luot uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(ma_cau, jsonb_build_object('chon', chon, 'dien', coalesce(dien, ''), 'gach', to_jsonb(gach),
           'dau', dau, 'chac', chac, 'giay', giay, 'ghe', ghe, 'doi', doi, 'quaDau', lan_dau_qua)), '{}'::jsonb)
  from public.ld_cau_lam where luot_thi_id = p_luot
$$;

-- Số nguyên không âm từ một khoá jsonb (không phải số thì 0), kẹp trên.
create or replace function noi_bo.ld_so_khong_am(p jsonb, p_tran int) returns int
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number' then least(greatest(round((p #>> '{}')::numeric), 0), p_tran)::int else 0 end
$$;

-- Lưu các câu vừa đổi. Bản trước: 20261206000001 (giữ nguyên mọi khoá cũ; thêm ghe, doi, quaDau).
create or replace function public.ld_t3_luu(p_ma text, p_de text, p_cac jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi; de public.de_thi; r record; v jsonb; ids text[]; tra jsonb;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is not null then return jsonb_build_object('daNop', true); end if;
  de := noi_bo.ld_t3_de(p_de);
  if jsonb_typeof(p_cac) <> 'object' or pg_column_size(p_cac) > 100000 then raise exception 'Dữ liệu lưu chưa đúng. Bạn tải lại trang nhé.'; end if;
  select array_agg(m->>'id') into ids from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan';
  tra := l.tra_loi;
  for r in select key, value from jsonb_each(p_cac) loop
    if not (r.key = any(ids)) or jsonb_typeof(r.value) <> 'object' then continue; end if;
    v := r.value;
    insert into public.ld_cau_lam as c (luot_thi_id, ma_cau, chon, dien, gach, dau, chac, giay, ghe, doi, lan_dau_qua, luc)
    values (l.id, r.key,
      case when jsonb_typeof(v->'chon') = 'number' then (v->>'chon')::int end,
      left(nullif(v->>'dien', ''), 500),
      coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(v->'gach') = 'array' then v->'gach' else '[]' end) x
                where x ~ '^[0-9]$'), '{}'),
      coalesce((v->>'dau')::boolean, false),
      case when v->>'chac' in ('chac','hoi','doan') then v->>'chac' end,
      least(greatest(coalesce((v->>'giay')::numeric, 0), 0), 36000)::int,
      noi_bo.ld_so_khong_am(v->'ghe', 10000),
      noi_bo.ld_so_khong_am(v->'doi', 10000),
      coalesce(v->'quaDau' = 'true'::jsonb, false),
      now())
    on conflict (luot_thi_id, ma_cau) do update set chon = excluded.chon, dien = excluded.dien, gach = excluded.gach,
      dau = excluded.dau, chac = excluded.chac, giay = greatest(c.giay, excluded.giay),
      ghe = greatest(c.ghe, excluded.ghe), doi = greatest(c.doi, excluded.doi), lan_dau_qua = c.lan_dau_qua or excluded.lan_dau_qua,
      luc = now();
    tra := case when jsonb_typeof(v->'chon') = 'number' then tra || jsonb_build_object(r.key, (v->>'chon')::int)
                when nullif(btrim(v->>'dien'), '') is not null then tra || jsonb_build_object(r.key, left(v->>'dien', 500))
                else tra - r.key end;
  end loop;
  update public.luot_thi set tra_loi = tra where id = l.id;
  return jsonb_build_object('ok', true, 'nay', noi_bo.ld_ms(now()));
end $$;

-- Nộp. Bản trước: 20261206000001 (thêm ra_soat, con_lai; phần còn lại giữ nguyên).
create or replace function public.ld_t3_nop(p_ma text, p_de text, p_cac jsonb default '{}'::jsonb, p_tu_nop boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is null then
    if p_cac is not null and p_cac <> '{}'::jsonb then perform public.ld_t3_luu(p_ma, p_de, p_cac); end if;
    update public.luot_thi set tu_nop = coalesce(p_tu_nop, false),
      ra_soat = case when jsonb_typeof(p_cac->'raSoat') = 'number' then noi_bo.ld_so_khong_am(p_cac->'raSoat', 36000) else ra_soat end,
      con_lai = case when jsonb_typeof(p_cac->'conLai') = 'number' then noi_bo.ld_so_khong_am(p_cac->'conLai', 36000) else con_lai end
    where id = l.id;
    select * into l from public.luot_thi where id = l.id;
    perform public.ld_nop(p_ma, p_de, l.tra_loi, l.su_kien);
    select * into l from public.luot_thi where id = l.id;
    if l.lan = 1 and l.bai_lam_id is not null then
      update public.cau_tra_loi c set chac = x.chac, giay = x.giay
      from public.ld_cau_lam x where x.luot_thi_id = l.id and x.ma_cau = c.ma_cau and c.bai_lam_id = l.bai_lam_id;
      perform noi_bo.ld_xet_bac(l.bai_lam_id);
    end if;
  end if;
  return public.ld_t3_ket_qua(p_ma, p_de, l.lan);
end $$;

-- ===== 3. Mã điểm kiến thức của câu =====
-- Mảng mã từ một giá trị jsonb (mảng chuỗi, hoặc một chuỗi); không có thì null.
create or replace function noi_bo.ld_mang_kt(p jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select case jsonb_typeof(p)
    when 'array' then nullif((select array_agg(btrim(x) order by i) from jsonb_array_elements_text(p) with ordinality t(x, i) where btrim(x) <> ''), '{}')
    when 'string' then case when btrim(p #>> '{}') <> '' then array[btrim(p #>> '{}')] end end
$$;

create or replace function noi_bo.ld_ghi_diem_kt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ma_diem_kt is null then
    select noi_bo.ld_mang_kt(d.noi_dung->'cau'->new.ma_cau->'diemKT') into new.ma_diem_kt
    from public.bai_lam b join public.dap_an_de d on d.ma_de = b.ma_bai where b.id = new.bai_lam_id;
  end if;
  return new;
end $$;
drop trigger if exists ghi_diem_kt on public.cau_tra_loi;
create trigger ghi_diem_kt before insert on public.cau_tra_loi for each row execute function noi_bo.ld_ghi_diem_kt();

-- Bài đã nộp trước khi có cột: điền ngược từ đáp án (đáp án chưa có diemKT thì để trống; tuần 1 điền ở 20261221000002).
update public.cau_tra_loi c set ma_diem_kt = noi_bo.ld_mang_kt(d.noi_dung->'cau'->c.ma_cau->'diemKT')
from public.bai_lam b join public.dap_an_de d on d.ma_de = b.ma_bai
where b.id = c.bai_lam_id and c.ma_diem_kt is null and noi_bo.ld_mang_kt(d.noi_dung->'cau'->c.ma_cau->'diemKT') is not null;

-- ===== 4. Bốn kỹ năng phòng thi =====
-- Một lượt: {KN03: [đạt, quan sát], KN06: true|false|null, KN07: …, KN08: …, khongCan: true|false}. null = không tính.
create or replace function noi_bo.ld_kn_luot(p_luot uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (select * from public.luot_thi where id = p_luot),
  cau as (        -- câu theo thứ tự đề (bỏ đoạn đọc), định mức, thao tác, đã trả lời chưa, đúng chưa, phương án đúng (câu chọn)
    select row_number() over (order by p.i, m.j)::int tt,
           (p.ph->>'phut')::numeric * 60 / nullif(count(*) over (partition by p.i), 0) dm,
           coalesce(x.giay, 0) giay, coalesce(x.ghe, 0) ghe, coalesce(x.gach, '{}') gach, coalesce(x.dau, false) dau,
           coalesce(x.lan_dau_qua, false) qua, l.tra_loi ? (m.v->>'id') tra, (l.dung_sai->>(m.v->>'id'))::boolean dung,
           case when a.noi_dung->'cau'->(m.v->>'id')->>'loai' = 'chon' and (a.noi_dung->'cau'->(m.v->>'id')->>'dung') ~ '^[0-9]+$'
                then (a.noi_dung->'cau'->(m.v->>'id')->>'dung')::int end dap
    from l join public.de_thi d on d.ma = l.ma_de
    left join public.dap_an_de a on a.ma_de = l.ma_de
    cross join lateral jsonb_array_elements(d.noi_dung->'phan') with ordinality p(ph, i)
    cross join lateral jsonb_array_elements(p.ph->'muc') with ordinality m(v, j)
    left join public.ld_cau_lam x on x.luot_thi_id = l.id and x.ma_cau = m.v->>'id'
    where m.v->>'loai' <> 'doan'
  ),
  f as (select (select bool_or(ghe > 0) from cau) co_moi,
               (select bool_or(dm > 0 and giay > 2.5 * dm) from cau) qua_gio,
               (select bool_or(not tra) from cau) con_trong,
               exists (select 1 from cau o join cau b on b.tt > o.tt and not b.tra where o.dm > 0 and o.giay > 2.5 * o.dm) qua_gio_bo_trong,
               (select bool_or((dau or qua) and ghe >= 2 and tra) from cau) quay_lai,
               (select bool_or(dau or qua) from cau) co_danh,
               (select bool_and(dung is true) from cau) dung_het,
               (select bool_or(ghe >= 2) from cau) mo_lai)
  select jsonb_build_object(
    'KN03', (select jsonb_build_array(count(*) filter (where not (dap = any(gach))), count(*)) from cau where dap is not null and cardinality(gach) > 0),
    'KN06', case when f.co_moi then case when not coalesce(f.qua_gio, false) and not (l.tu_nop and coalesce(f.con_trong, false)) then true
                                         when f.qua_gio_bo_trong then false end end,
    'KN07', case when not l.tu_nop and l.ra_soat is not null then l.ra_soat >= 20 or (l.ra_soat > 0 and coalesce(f.mo_lai, false)) end,
    'KN08', case when f.co_moi then case when coalesce(f.quay_lai, false) then true
                                         when not coalesce(f.co_danh, false) and coalesce(f.dung_het, false) then null
                                         else false end end,
    'khongCan', coalesce(f.co_moi and not coalesce(f.quay_lai, false) and not coalesce(f.co_danh, false) and coalesce(f.dung_het, false), false))
  from l, f
$$;

-- Gộp theo em: mọi lượt lần 1 đã nộp của đề Tầng 3.
create or replace function noi_bo.ld_kn_phong_thi(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with x as (select noi_bo.ld_kn_luot(l.id) k from public.luot_thi l join public.de_thi d on d.ma = l.ma_de
             where l.hoc_sinh_id = p_hs and l.lan = 1 and l.nop is not null and l.bai_lam_id is not null and d.loai = 'tang3')
  select jsonb_build_object(
    'phongThi', (select jsonb_object_agg(kn, jsonb_build_array(dat, tong)) from (
        select 'KN03' kn, coalesce(sum((k->'KN03'->>0)::int), 0) dat, coalesce(sum((k->'KN03'->>1)::int), 0) tong from x
        union all select v, count(*) filter (where (k->>v)::boolean), count(*) filter (where k->>v is not null) from x, unnest(array['KN06','KN07','KN08']) v group by v
      ) t where tong > 0),
    'khongCan', (select count(*) from x where (k->>'khongCan')::boolean))
$$;

-- ===== 5. Trạng thái điểm kiến thức =====
create or replace function noi_bo.ld_diem_kt(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with bai as (     -- phiếu Tầng 3 đã nộp lần 1 (bai_lam lần đầu)
    select b.id, b.ma_bai, b.ten_bai, b.ngay, b.tao_luc, coalesce(d.noi_dung->'diemKT', '[]'::jsonb) dm,
           (select min(l.nop) from public.luot_thi l where l.bai_lam_id = b.id and l.lan = 1) nop1
    from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai
    where b.hoc_sinh_id = p_hs and b.loai = 'tang3'
  ), cau as (       -- mỗi câu lần 1, mỗi mã điểm của câu; câu chờ cô chấm chưa tính
    select bai.id bai, k.ma, q.dung, c.bloom, c.chac
    from bai join public.cau_tra_loi c on c.bai_lam_id = bai.id
    cross join lateral unnest(c.ma_diem_kt) k(ma)
    join noi_bo.ld_cau_sau_cham(bai.id) q on q.ma_cau = c.ma_cau
    where q.dung is not null
  ), diem as (
    select c.bai, c.ma, count(*) so, count(*) filter (where c.dung) dung,
           bool_or(c.dung and c.bloom in ('Vận dụng','Phân tích','Đánh giá','Sáng tạo') and c.chac = 'chac') vd_chac,
           coalesce((select (e->>'trongTam')::boolean from bai, jsonb_array_elements(bai.dm) e where bai.id = c.bai and e->>'ma' = c.ma limit 1), false) trong_tam,
           coalesce((select (e->>'nheTay')::boolean from bai, jsonb_array_elements(bai.dm) e where bai.id = c.bai and e->>'ma' = c.ma limit 1), false) nhe_tay
    from cau c group by c.bai, c.ma
  ), tt as (
    select d.*, case when d.dung = 0 and not d.nhe_tay then 'can'   -- điểm "đọc nhẹ tay" (nheTay): sai một lần chưa xếp Cần gỡ
                     when d.dung = d.so then 'nam'
                     when d.trong_tam and d.so >= 2 and d.vd_chac then 'nam'
                     else 'dang' end tt
    from diem d
  ), go as (        -- lần gỡ sớm nhất sau giờ nộp lần 1: một lần làm sau đúng MỌI câu mang mã ấy trong bài đó
    select distinct on (y.bai, y.ma) y.bai, y.ma, y.nop, y.ma_de, y.lan
    from (select t.bai, t.ma, l.id, l.nop, l.ma_de, l.lan
          from tt t join bai on bai.id = t.bai
          join public.luot_thi l on l.hoc_sinh_id = p_hs and l.nop > bai.nop1 and l.dung_sai is not null
          join public.de_thi dx on dx.ma = l.ma_de
          join public.dap_an_de ax on ax.ma_de = l.ma_de
          cross join lateral jsonb_each(ax.noi_dung->'cau') s(k, v)
          where t.tt <> 'nam'
            and ((dx.loai = 'tang3' and l.lan >= 2) or (dx.loai = 'tu_kiem' and dx.ma ~ '^cot-loi-tuan-[0-9]+-.') or dx.loai = 'moc')
            and t.ma = any(noi_bo.ld_mang_kt(s.v->'diemKT'))
          group by t.bai, t.ma, l.id, l.nop, l.ma_de, l.lan
          having bool_and(coalesce((l.dung_sai->>s.k)::boolean, false))) y
    order by y.bai, y.ma, y.nop
  )
  select coalesce(jsonb_agg(jsonb_build_object('ma', b.ma_bai, 'ten', noi_bo.ld_ten_gon(b.ten_bai), 'ngay', b.ngay, 'id', left(b.id::text, 8),
      'nam', (select count(*) from tt where tt.bai = b.id and tt.tt = 'nam'),
      'tong', (select count(*) from tt where tt.bai = b.id),
      'diem', (select jsonb_agg(jsonb_build_object('ma', t.ma,
                 'ten', coalesce((select e->>'ten' from jsonb_array_elements(b.dm) e where e->>'ma' = t.ma limit 1), t.ma),
                 'trongTam', t.trong_tam, 'nheTay', t.nhe_tay, 'tt', t.tt, 'dung', t.dung, 'so', t.so,
                 'go', (select jsonb_build_object('ngay', (g.nop at time zone 'Asia/Ho_Chi_Minh')::date, 'ma', g.ma_de, 'lan', g.lan)
                        from go g where g.bai = t.bai and g.ma = t.ma))
               order by (select i from jsonb_array_elements(b.dm) with ordinality e(x, i) where x->>'ma' = t.ma limit 1) nulls last, t.ma)
               from tt t where t.bai = b.id))
    order by b.ngay, b.tao_luc), '[]'::jsonb)
  from bai b where exists (select 1 from tt where tt.bai = b.id)
$$;

-- ===== 6. Hàm cho trang =====
create or replace function public.ld_ho_so_diem(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; kn jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  kn := noi_bo.ld_kn_phong_thi(hs.id);
  return jsonb_build_object('phongThi', coalesce(kn->'phongThi', '{}'::jsonb), 'khongCan', coalesce((kn->>'khongCan')::int, 0),
    'diemKT', noi_bo.ld_diem_kt(hs.id),
    'capNhat', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'));
end $$;

revoke execute on function noi_bo.ld_so_khong_am(jsonb, int), noi_bo.ld_mang_kt(jsonb), noi_bo.ld_ghi_diem_kt(),
  noi_bo.ld_kn_luot(uuid), noi_bo.ld_kn_phong_thi(uuid), noi_bo.ld_diem_kt(uuid) from public, anon, authenticated;
revoke execute on function public.ld_ho_so_diem(text) from public;
grant execute on function public.ld_ho_so_diem(text) to anon, authenticated;
