-- Giới hạn máy học (cô Trang chốt 08/12/2026): mỗi bạn học trên tối đa 2 MÁY HỌC (iPad, máy tính).
-- Máy XEM của ba mẹ (đăng nhập tramtuduy.org xem hồ sơ, điện thoại) không tính: các trang ấy không gửi dấu máy.
-- Cách nhận máy: trang học sinh (luyende, luyennghe) tự sinh mã máy, nhớ ở cookie chung *.tramtuduy.org và localStorage,
-- kèm "dấu máy" (băm loại máy, màn hình, múi giờ) để cùng một iPad mở hai trang con vẫn tính là một máy.
-- Trang gọi ld_may_vao trước mọi việc, rồi gửi tiêu đề x-may-hoc ("<mã máy>~<dấu>") ở mọi lời gọi.
-- Máy thứ 3 bị chặn: trang hiện màn chờ, ghi vào may_hoc_chan, thư báo ba cô (edge function thu-bao-may-hoc).
-- Cô Ngọc (giáo vụ) hoặc quản trị gỡ máy cũ ở Bàn làm việc → Luyện đề → Máy học.
-- Chặn ở máy chủ: noi_bo.ld_hoc_sinh (mọi hàm học sinh đi qua) từ chối máy chưa nhận khi có tiêu đề x-may-hoc.
-- Không có tiêu đề (trang cũ, trang xem của ba mẹ, Bàn làm việc) thì giữ như trước.
-- Học sinh mẫu và mã thử của cô (THU-*) không bị đếm.

create table if not exists public.may_hoc (
  id uuid primary key default gen_random_uuid(),
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  ma_may text not null check (ma_may ~ '^[A-Za-z0-9]{16,64}$'),
  dau text check (dau ~ '^[a-f0-9]{8,64}$'),
  ma_khac text[] not null default '{}',          -- mã máy khác của cùng máy (cookie bị xoá, trang con khác), nhận qua dấu
  mo_ta text not null default 'Máy chưa rõ tên',
  tao_luc timestamptz not null default now(),
  lan_cuoi timestamptz not null default now(),
  unique (hoc_sinh_id, ma_may)
);
create index if not exists may_hoc_hs on public.may_hoc (hoc_sinh_id);

create table if not exists public.may_hoc_chan (
  id uuid primary key default gen_random_uuid(),
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  ma_may text not null,
  dau text,
  mo_ta text not null default 'Máy chưa rõ tên',
  tao_luc timestamptz not null default now(),
  lan_cuoi timestamptz not null default now(),
  so_lan int not null default 1,
  thu_bao_luc timestamptz,                      -- lúc thư báo đã gửi (mỗi máy bị chặn một thư)
  unique (hoc_sinh_id, ma_may)
);

alter table public.may_hoc enable row level security;
alter table public.may_hoc_chan enable row level security;
drop policy if exists xem_may_hoc on public.may_hoc;
create policy xem_may_hoc on public.may_hoc for select using (noi_bo.la_nhan_su());
drop policy if exists go_may_hoc on public.may_hoc;
create policy go_may_hoc on public.may_hoc for delete using (noi_bo.co_vai('giao_vu'));
drop policy if exists xem_may_hoc_chan on public.may_hoc_chan;
create policy xem_may_hoc_chan on public.may_hoc_chan for select using (noi_bo.la_nhan_su());
revoke all on public.may_hoc, public.may_hoc_chan from anon;

-- Bạn nào không bị đếm máy
create or replace function noi_bo.ld_mien_may(hs public.hoc_sinh) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(hs.la_mau, false) or coalesce(hs.ma_hs, '') like 'THU-%'
$$;

-- Đọc tiêu đề x-may-hoc của lời gọi hiện tại: trả (mã máy, dấu) hoặc null
create or replace function noi_bo.ld_the_may() returns text[]
language plpgsql stable set search_path = '' as $$
declare v text;
begin
  begin
    v := nullif(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-may-hoc', '');
  exception when others then v := null;
  end;
  if v is null then return null; end if;
  return array[split_part(v, '~', 1), nullif(split_part(v, '~', 2), '')];
end $$;

-- Mọi hàm học sinh đi qua đây: giữ y như cũ, thêm kiểm máy khi trang gửi tiêu đề x-may-hoc.
create or replace function noi_bo.ld_hoc_sinh(p_ma text) returns public.hoc_sinh
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; the text[];
begin
  select h.* into hs from public.ma_thi m join public.hoc_sinh h on h.id = m.hoc_sinh_id
  where m.ma = p_ma and h.dang_hoc;
  if not found then
    raise exception 'Đường dẫn chưa đúng. Bạn xin cô đường dẫn riêng của bạn nhé.';
  end if;
  the := noi_bo.ld_the_may();
  if the is not null and not noi_bo.ld_mien_may(hs) and not exists (
      select 1 from public.may_hoc mh where mh.hoc_sinh_id = hs.id
        and (mh.ma_may = the[1] or the[1] = any(mh.ma_khac) or (the[2] is not null and mh.dau = the[2]))) then
    raise exception 'Mỗi bạn học trên tối đa 2 máy. Ba mẹ nhắn cô Ngọc để gỡ máy cũ nhé.';
  end if;
  return hs;
end $$;

-- Danh sách máy (cho màn chờ và Bàn làm việc)
create or replace function noi_bo.ld_ds_may(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'moTa', mo_ta, 'taoLuc', tao_luc, 'lanCuoi', lan_cuoi) order by lan_cuoi desc), '[]'::jsonb)
  from public.may_hoc where hoc_sinh_id = p_hs
$$;

-- Trang học sinh gọi đầu tiên. Máy đã có: cập nhật lần cuối. Dưới 2 máy: ghi. Đủ 2: từ chối nhẹ nhàng + thư báo.
create or replace function public.ld_may_vao(p_ma text, p_may text, p_dau text default null, p_mo_ta text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; v_id uuid; v_so int; v_dau text; v_mo_ta text;
begin
  select h.* into hs from public.ma_thi m join public.hoc_sinh h on h.id = m.hoc_sinh_id
  where m.ma = p_ma and h.dang_hoc;
  if not found then
    raise exception 'Đường dẫn chưa đúng. Bạn xin cô đường dẫn riêng của bạn nhé.';
  end if;
  if p_may is null or p_may !~ '^[A-Za-z0-9]{16,64}$' then
    raise exception 'Máy này chưa nhận được mã máy. Bạn tải lại trang nhé.';
  end if;
  if noi_bo.ld_mien_may(hs) then return jsonb_build_object('ok', true, 'mien', true); end if;
  v_dau := case when p_dau ~ '^[a-f0-9]{8,64}$' then p_dau end;
  v_mo_ta := left(coalesce(nullif(btrim(p_mo_ta), ''), 'Máy chưa rõ tên'), 60);

  perform pg_advisory_xact_lock(hashtext('may_hoc:' || hs.id::text));   -- hai trang mở cùng lúc không lọt máy thứ 3
  select id into v_id from public.may_hoc
  where hoc_sinh_id = hs.id and (ma_may = p_may or p_may = any(ma_khac) or (v_dau is not null and dau = v_dau))
  order by (ma_may = p_may or p_may = any(ma_khac)) desc, lan_cuoi desc limit 1;
  if found then
    -- mã máy mới nhưng trùng dấu (cùng máy, cookie bị xoá) thì nhớ thêm mã ấy vào dòng cũ (giữ 8 mã gần nhất)
    update public.may_hoc set lan_cuoi = now(), mo_ta = v_mo_ta, dau = coalesce(v_dau, dau),
      ma_khac = case when ma_may = p_may or p_may = any(ma_khac) then ma_khac else (array[p_may] || ma_khac)[1:8] end
    where id = v_id;
    delete from public.may_hoc_chan where hoc_sinh_id = hs.id and ma_may = p_may;
    return jsonb_build_object('ok', true);
  end if;

  select count(*) into v_so from public.may_hoc where hoc_sinh_id = hs.id;
  if v_so < 2 then
    insert into public.may_hoc (hoc_sinh_id, ma_may, dau, mo_ta) values (hs.id, p_may, v_dau, v_mo_ta);
    delete from public.may_hoc_chan where hoc_sinh_id = hs.id and ma_may = p_may;
    return jsonb_build_object('ok', true, 'moi', true);
  end if;

  insert into public.may_hoc_chan (hoc_sinh_id, ma_may, dau, mo_ta) values (hs.id, p_may, v_dau, v_mo_ta)
  on conflict (hoc_sinh_id, ma_may) do update set lan_cuoi = now(), so_lan = public.may_hoc_chan.so_lan + 1, mo_ta = excluded.mo_ta;
  return jsonb_build_object('ok', false, 'loi', 'qua_hai_may',
    'thongBao', 'Mỗi bạn học trên tối đa 2 máy. Ba mẹ nhắn cô Ngọc để gỡ máy cũ nhé.',
    'cacMay', noi_bo.ld_ds_may(hs.id));
end $$;

-- Bàn làm việc: máy của từng bạn đang học
create or replace function public.ld_co_may_hoc() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', h.id, 'maHs', h.ma_hs, 'hoTen', h.ho_ten,
      'may', noi_bo.ld_ds_may(h.id),
      'choMo', coalesce((select jsonb_agg(jsonb_build_object('moTa', c.mo_ta, 'lanCuoi', c.lan_cuoi, 'soLan', c.so_lan) order by c.lan_cuoi desc)
                         from public.may_hoc_chan c where c.hoc_sinh_id = h.id), '[]'::jsonb)
    ) order by h.ma_hs)
    from public.hoc_sinh h
    where h.dang_hoc and not noi_bo.ld_mien_may(h) and exists (select 1 from public.ma_thi m where m.hoc_sinh_id = h.id)
  ), '[]'::jsonb);
end $$;

-- Gỡ một máy (cô Ngọc giáo vụ hoặc quản trị)
create or replace function public.ld_co_go_may(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  if not noi_bo.co_vai('giao_vu') then
    raise exception 'Gỡ máy dành cho cô Ngọc (giáo vụ). Cô nhắn cô Ngọc giúp nhé.';
  end if;
  delete from public.may_hoc where id = p_id;
  return public.ld_co_may_hoc();
end $$;

-- Thư báo máy bị chặn: mỗi máy bị chặn một thư, chạy nền qua pg_net
do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net chưa có (máy thử): bỏ qua thư báo';
end $$;

create or replace function noi_bo.ld_bao_may_chan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/thu-bao-may-hoc',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 20000);
  return null;
exception when others then
  raise warning 'thu_bao_may_hoc: %', sqlerrm;   -- thư hỏng không làm hỏng việc chặn
  return null;
end $$;

drop trigger if exists bao_may_hoc_chan on public.may_hoc_chan;
create trigger bao_may_hoc_chan after insert on public.may_hoc_chan
  for each row execute function noi_bo.ld_bao_may_chan();

-- Quyền gọi hàm
revoke execute on function noi_bo.ld_mien_may(public.hoc_sinh), noi_bo.ld_the_may(), noi_bo.ld_ds_may(uuid),
  noi_bo.ld_bao_may_chan(), noi_bo.ld_hoc_sinh(text) from public, anon, authenticated;
revoke execute on function public.ld_may_vao(text, text, text, text), public.ld_co_may_hoc(), public.ld_co_go_may(uuid) from public;
grant execute on function public.ld_may_vao(text, text, text, text) to anon, authenticated;
revoke execute on function public.ld_co_may_hoc(), public.ld_co_go_may(uuid) from anon;
grant execute on function public.ld_co_may_hoc(), public.ld_co_go_may(uuid) to authenticated;
