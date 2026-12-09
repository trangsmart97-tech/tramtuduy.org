-- Thư mời theo nhóm gia đình (cô Trang 09/12/2026, sau khi lối vào ba nhóm lên web).
-- Cô bấm một nút "Gửi thư cho N gia đình chưa nhận": máy chủ tự chọn lời thư theo nhóm của từng gia đình.
--   da_co_may   : ba mẹ đã có tài khoản và con đã có máy học  → thư "nâng cấp", ba mẹ không phải làm lại gì trên máy con.
--   chua_co_may : ba mẹ đã có tài khoản, con chưa có máy học   → thư "nâng cấp" + một việc: bấm nút trên máy con học.
--   moi         : ba mẹ chưa có tài khoản                       → thư mời vào phòng học như cũ.
-- Gia đình đã có máy học nhưng chưa nhận thư nào nay vẫn tính là "chưa gửi", để cũng nhận thư nâng cấp.

create or replace function noi_bo.tk_nhom(p_hoc_sinh uuid, p_email text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from auth.users u where lower(u.email) = lower(p_email)) then 'moi'
    when exists (select 1 from public.may_hoc m where m.hoc_sinh_id = p_hoc_sinh) then 'da_co_may'
    else 'chua_co_may' end
$$;
revoke all on function noi_bo.tk_nhom(uuid, text) from public, anon, authenticated;

create or replace function public.tk_co_tao_moi(p_hoc_sinh uuid, p_email text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); hs public.hoc_sinh; v_ma text; v_id uuid; v_het timestamptz;
begin
  if not noi_bo.co_vai('giao_vu') then raise exception 'Gửi thư mời dành cho cô Ngọc (giáo vụ) và cô Trang.'; end if;
  select h.* into hs from public.hoc_sinh h join public.gia_dinh g on g.hoc_sinh_id = h.id
    where h.id = p_hoc_sinh and g.email = v_email and h.dang_hoc and not h.la_mau;
  if not found then raise exception 'Email này chưa có trong lớp của bạn ấy. Cô bấm "Thêm vào lớp" trước.'; end if;
  if (select count(*) from public.thu_moi where hoc_sinh_id = hs.id and tao_luc > now() - interval '1 day') >= 20 then
    raise exception 'Hôm nay Trạm đã tạo nhiều link cho gia đình này. Cô thử lại ngày mai nhé.';
  end if;
  update public.thu_moi set huy_luc = now()
    where hoc_sinh_id = hs.id and email = v_email and huy_luc is null;
  v_ma := noi_bo.tk_ma_ngau_nhien();
  insert into public.thu_moi (hoc_sinh_id, email, ma_bam, tao_boi)
    values (hs.id, v_email, noi_bo.tk_bam(v_ma), noi_bo.toi_email()) returning id, het_han into v_id, v_het;
  return jsonb_build_object('id', v_id, 'moi', v_ma, 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs),
    'email', v_email, 'hetHan', v_het, 'nhom', noi_bo.tk_nhom(hs.id, v_email),
    'soMay', (select count(*) from public.may_hoc mh where mh.hoc_sinh_id = hs.id));
end $$;

create or replace function public.tk_co_gia_dinh() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'hocSinhId', h.id, 'maHs', h.ma_hs, 'hoTen', h.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(h), 'email', g.email,
      'guiLuc', m.gui_luc, 'moLuc', m.mo_luc, 'dungHoc', m.dung_hoc_luc, 'dungBaMe', m.dung_bame_luc, 'hetHan', m.het_han,
      'soMay', (select count(*) from public.may_hoc mh where mh.hoc_sinh_id = h.id),
      'nhom', noi_bo.tk_nhom(h.id, g.email),
      'trangThai', case
        when exists (select 1 from public.thu_moi x where x.hoc_sinh_id = h.id and x.email = g.email
                     and (x.dung_hoc_luc is not null or x.dung_bame_luc is not null)) then 'da_vao'
        when m.gui_luc is null then 'chua_gui'
        when m.het_han <= now() then 'het_han'
        when m.mo_luc is not null then 'da_mo'
        when m.gui_luc < now() - interval '2 days' then 'chua_mo'
        else 'da_gui' end
    ) order by h.ma_hs, g.email)
    from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
    left join lateral (select * from public.thu_moi t where t.hoc_sinh_id = h.id and t.email = g.email and t.gui_luc is not null
                       order by t.tao_luc desc limit 1) m on true
    where h.dang_hoc and not h.la_mau
  ), '[]'::jsonb);
end $$;
