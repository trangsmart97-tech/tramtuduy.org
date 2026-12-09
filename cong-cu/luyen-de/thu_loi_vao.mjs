// Thử lối vào ba nhóm (migration 20261214000001) trên Postgres cục bộ (PGlite). Đối số: thư mục cong-tramtuduy.
// Chạy: node cong-cu/luyen-de/thu_loi_vao.mjs "$PWD"
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const [, , REPO] = process.argv;
const BO_QUA = new Set(["20261205000003_trang_dich.sql"]);   // tệp dở của phiên khác
const db = new PGlite({ extensions: { pgcrypto } });
let soLoi = 0, soDat = 0;
const kiem = (dk, ten, chi) => { if (dk) soDat++; else { soLoi++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 300)); } };
const mot = async (sql, p) => (await db.query(sql, p)).rows;
const goc = async (sql, p) => { await db.exec("reset role"); return mot(sql, p); };
const goi = async (ham, ...args) => {
  const ph = args.map((_, i) => "$" + (i + 1)).join(",");
  try { return { kq: (await mot(`select public.${ham}(${ph}) as r`, args))[0].r }; } catch (e) { return { loi: e.message }; }
};
const khach = () => db.exec(`reset role; set role anon; select set_config('request.jwt.claims','{}',false);`);
const la = (email) => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false);`);
const may = () => db.exec(`reset role; select set_config('request.jwt.claims','{"role":"service_role"}',false);`);

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) if (!BO_QUA.has(f)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;
  revoke all on public.may_hoc, public.may_hoc_chan, public.thu_moi, public.ma_ghep, public.thu_dang_nhap from anon;
  revoke insert, update, delete on public.thu_moi from authenticated; revoke all on public.ma_ghep, public.thu_dang_nhap from authenticated;`);

const [hsMot, hsMau] = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, la_mau) values
  ('HS-07','Bạn Thử Một','Một','lop5',false), ('MAU-09','Bạn Mẫu','Mẫu','lop5',true) returning id`)).map(r => r.id);
await mot(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.giaovu@vi-du.test','Cô giáo vụ','giao_vu',false),
  ('co.day@vi-du.test','Cô dạy','giang_day',false)`);
await mot(`insert into public.gia_dinh (email, hoc_sinh_id) values ('me.mot@vi-du.test',$1), ('me.mau@vi-du.test',$2)`, [hsMot, hsMau]);

console.log("1. Bàn làm việc: chỉ giáo vụ thêm gia đình, tạo link mời");
await la("co.day@vi-du.test");
let r = await goi("tk_co_them_vao_lop", "Bạn Mới Hai", "ba.hai@vi-du.test"); kiem(/giáo vụ/.test(r.loi || ""), "cô dạy không thêm được", r);
await la("me.mot@vi-du.test");
r = await goi("tk_co_tao_moi", hsMot, "me.mot@vi-du.test"); kiem(/giáo vụ/.test(r.loi || ""), "ba mẹ không tạo link mời", r);
await la("co.giaovu@vi-du.test");
r = await goi("tk_co_them_vao_lop", "  bạn thử  một ", "Me.Mot@Vi-Du.Test"); kiem(r.kq?.hocSinhId === hsMot && r.kq.daCo === true && r.kq.hocSinhMoi === false, "trùng tên thì nhận bạn cũ, email đã có", r);
r = await goi("tk_co_them_vao_lop", "Nguyễn Văn Hai", "ba.hai@vi-du.test");
kiem(r.kq?.hocSinhMoi === true && r.kq.tenGoi === "Hai", "bạn mới: tạo học sinh, tên gọi là tên cuối", r);
const hsHai = r.kq?.hocSinhId;
kiem((await mot(`select ma_hs from public.hoc_sinh where id=$1`, [hsHai]))[0]?.ma_hs === "HS-08", "mã HS nối tiếp HS-07");
kiem((await mot(`select count(*)::int n from public.ma_thi where hoc_sinh_id=$1`, [hsHai]))[0].n === 1, "bạn mới có mã riêng");
r = await goi("tk_co_them_vao_lop", "Nguyễn Văn Hai", "sai-email"); kiem(/Email chưa đúng/.test(r.loi || ""), "email sai dạng bị chặn", r);
r = await goi("tk_co_tao_moi", hsMot, "la@vi-du.test"); kiem(/chưa có trong lớp/.test(r.loi || ""), "link mời chỉ cho email trong lớp", r);
r = await goi("tk_co_tao_moi", hsMau, "me.mau@vi-du.test"); kiem(/chưa có trong lớp/.test(r.loi || ""), "không mời học sinh mẫu", r);
r = await goi("tk_co_tao_moi", hsMot, "me.mot@vi-du.test"); const moi1 = r.kq?.moi;
kiem(/^[0-9a-f]{64}$/.test(moi1 || "") && r.kq.tenGoi === "Một", "link mời 64 ký tự", r);
kiem((await mot(`select count(*)::int n from public.thu_moi where ma_bam=$1`, [moi1]))[0].n === 0, "bảng không giữ link thật");
let ds = (await goi("tk_co_gia_dinh")).kq; kiem(ds?.find(x => x.hocSinhId === hsMot)?.trangThai === "chua_gui", "chưa gửi thư thì 'chua_gui'", ds);
kiem(!ds?.some(x => x.hocSinhId === hsMau), "danh sách không có học sinh mẫu", ds);
const idMoi1 = (await goc(`select id from public.thu_moi order by tao_luc desc limit 1`))[0].id;
await goi("tk_co_da_gui_moi", idMoi1);
ds = (await goi("tk_co_gia_dinh")).kq; kiem(ds.find(x => x.hocSinhId === hsMot)?.trangThai === "da_gui", "đã gửi", ds);
await goc(`update public.thu_moi set gui_luc = now() - interval '3 days' where id=$1`, [idMoi1]);
await la("co.giaovu@vi-du.test");
ds = (await goi("tk_co_gia_dinh")).kq; kiem(ds.find(x => x.hocSinhId === hsMot)?.trangThai === "chua_mo", "2 ngày chưa mở thì báo cô", ds);

console.log("2. Khách không đọc bảng, link mời một lần");
await khach();
for (const b of ["thu_moi", "ma_ghep", "thu_dang_nhap"]) {
  let n; try { n = (await mot(`select count(*)::int n from public.${b}`))[0].n; } catch (e) { n = "chặn"; }
  kiem(n === "chặn" || n === 0, "khách đọc " + b, n);
}
r = await goi("tk_xin_link", "me.mot@vi-du.test"); kiem(!!r.loi, "khách không gọi được tk_xin_link", r);
r = await goi("tk_moi_dung_bame", moi1); kiem(!!r.loi, "khách không tự lấy phiên ba mẹ", r);
r = await goi("tk_moi_xem", "x".repeat(64)); kiem(r.kq?.ok === false && r.kq.loi === "khong_co", "link bịa", r);
r = await goi("tk_moi_xem", moi1); kiem(r.kq?.ok === true && r.kq.tenGoi === "Một", "xem link: biết tên bạn", r);
await la("co.giaovu@vi-du.test");
ds = (await goi("tk_co_gia_dinh")).kq; kiem(ds.find(x => x.hocSinhId === hsMot)?.trangThai === "da_mo", "đã mở", ds);
await khach();
r = await goi("tk_moi_dung_hoc", moi1); const maMot = (await goc(`select ma from public.ma_thi where hoc_sinh_id=$1`, [hsMot]))[0]?.ma; await khach();
kiem(r.kq?.ok === true && r.kq.ma === maMot && !!maMot, "máy học nhận đúng mã của bạn", r);
r = await goi("tk_moi_dung_hoc", moi1); kiem(r.kq?.ok === false && r.kq.loi === "da_dung", "máy học thứ hai bằng cùng link bị từ chối", r);
r = await goi("tk_moi_xem", moi1); kiem(r.kq?.ok === true && r.kq.conHoc === false && r.kq.conBaMe === true, "link còn dùng được cho máy ba mẹ", r);
await may();
r = await goi("tk_moi_dung_bame", moi1); kiem(r.kq?.ok === true, "cùng link, máy ba mẹ: được", r);
await khach();
r = await goi("tk_moi_xem", moi1); kiem(r.kq?.loi === "da_dung", "dùng đủ hai loại máy thì link hết dùng", r);
await la("co.giaovu@vi-du.test");
ds = (await goi("tk_co_gia_dinh")).kq; kiem(ds.find(x => x.hocSinhId === hsMot)?.trangThai === "da_vao", "đã vào", ds);

console.log("3. Link mới thay link cũ, hết hạn 7 ngày, máy ba mẹ");
r = await goi("tk_co_tao_moi", hsHai, "ba.hai@vi-du.test"); const moiA = r.kq?.moi;
const hetHan = new Date(r.kq?.hetHan) - Date.now(); kiem(hetHan > 6.9 * 864e5 && hetHan <= 7 * 864e5, "hạn 7 ngày", r.kq?.hetHan);
r = await goi("tk_co_tao_moi", hsHai, "ba.hai@vi-du.test"); const moiB = r.kq?.moi;
await khach();
r = await goi("tk_moi_xem", moiA); kiem(r.kq?.loi === "da_thay", "link cũ thôi dùng khi có link mới", r);
await may();
r = await goi("tk_moi_dung_bame", moiB); kiem(r.kq?.ok === true && r.kq.email === "ba.hai@vi-du.test", "máy chủ đổi link lấy email ba mẹ", r);
r = await goi("tk_moi_dung_bame", moiB); kiem(r.kq?.loi === "da_dung", "lần hai bị từ chối", r);
await la("co.giaovu@vi-du.test");
r = await goi("tk_co_tao_moi", hsHai, "ba.hai@vi-du.test"); const moiC = r.kq?.moi;
await goc(`update public.thu_moi set het_han = now() - interval '1 minute' where ma_bam = encode(sha256(convert_to($1,'UTF8')),'hex')`, [moiC]);
await khach();
r = await goi("tk_moi_dung_hoc", moiC); kiem(r.kq?.loi === "het_han", "quá 7 ngày bị từ chối", r);

console.log("4. Mã ghép QR: 10 phút, một lần, chỉ con mình");
await khach();
r = await goi("tk_tao_ma_ghep", null); kiem(!!r.loi, "khách không tạo mã ghép", r);
await la("la@vi-du.test");
r = await goi("tk_tao_ma_ghep", null); kiem(/chưa có trong lớp/.test(r.loi || ""), "email lạ không tạo mã", r);
await la("me.mau@vi-du.test");
r = await goi("tk_tao_ma_ghep", null); kiem(/chưa có trong lớp/.test(r.loi || ""), "phụ huynh học sinh mẫu không tạo mã", r);
await la("me.mot@vi-du.test");
r = await goi("tk_tao_ma_ghep", hsHai); kiem(/chưa có trong lớp/.test(r.loi || ""), "không tạo mã cho con nhà khác", r);
r = await goi("tk_tao_ma_ghep", null); const g1 = r.kq?.ma;
const conLai = new Date(r.kq?.hetHan) - Date.now(); kiem(conLai > 9.5 * 60e3 && conLai <= 10 * 60e3, "mã hạn 10 phút", r);
r = await goi("tk_tao_ma_ghep", null); const g2 = r.kq?.ma;
await khach();
r = await goi("tk_ghep", g1); kiem(r.kq?.loi === "khong_co", "mã cũ mất khi tạo mã mới", r);
r = await goi("tk_ghep", g2); kiem(r.kq?.ok === true && r.kq.ma === maMot, "quét mã: nhận mã riêng của con", r);
r = await goi("tk_ghep", g2); kiem(r.kq?.loi === "da_dung", "quét lại (ảnh chụp mã) bị từ chối", r);
await la("me.mot@vi-du.test");
kiem((await goi("tk_ghep_da_dung", g2)).kq === true, "trang ba mẹ biết mã đã quét");
await la("ba.hai@vi-du.test");
kiem((await goi("tk_ghep_da_dung", g2)).kq === false, "người khác không dò được mã");
await la("me.mot@vi-du.test");
r = await goi("tk_tao_ma_ghep", null); const g3 = r.kq?.ma;
await goc(`update public.ma_ghep set het_han = now() - interval '1 second' where ma_bam = encode(sha256(convert_to($1,'UTF8')),'hex')`, [g3]);
await khach();
r = await goi("tk_ghep", g3); kiem(r.kq?.loi === "het_han", "quá 10 phút bị từ chối", r);

console.log("5. Máy học của con: ba mẹ xem và gỡ máy của chính con mình");
await goc(`insert into public.may_hoc (hoc_sinh_id, ma_may, mo_ta) values ($1, '${"a".repeat(20)}', 'iPad · Safari'), ($2, '${"b".repeat(20)}', 'Máy tính')`, [hsMot, hsHai]);
const [idMayMot, idMayHai] = (await mot(`select id from public.may_hoc order by mo_ta desc`)).map(x => x.id);
await la("me.mot@vi-du.test");
r = await goi("tk_may_con"); kiem(r.kq?.length === 1 && r.kq[0].may.length === 1 && r.kq[0].may[0].moTa === "iPad · Safari", "thấy đúng máy của con", r);
r = await goi("tk_go_may_con", idMayHai);
kiem((await goc(`select count(*)::int n from public.may_hoc where id=$1`, [idMayHai]))[0].n === 1, "không gỡ được máy nhà khác");
await la("me.mot@vi-du.test");
r = await goi("tk_go_may_con", idMayMot); kiem(r.kq?.[0]?.may?.length === 0, "gỡ máy của con", r);
await khach();
r = await goi("tk_may_con"); kiem(JSON.stringify(r.kq) === "[]" || !!r.loi, "khách không thấy máy nào", r);

console.log("6. Xin link đăng nhập (máy chủ): email lạ không gửi, gửi dồn bị chặn");
await may();
r = await goi("tk_xin_link", "la@vi-du.test"); kiem(r.kq?.gui === false, "email lạ: không gửi", r);
kiem((await mot(`select count(*)::int n from public.thu_dang_nhap`))[0].n === 0, "email lạ không bị ghi lại");
r = await goi("tk_xin_link", "me.mau@vi-du.test"); kiem(r.kq?.gui === false, "phụ huynh học sinh mẫu: không gửi", r);
r = await goi("tk_xin_link", " Me.Mot@vi-du.test "); kiem(r.kq?.gui === true, "phụ huynh trong lớp: gửi", r);
r = await goi("tk_xin_link", "me.mot@vi-du.test"); kiem(r.kq?.gui === false, "trong 60 giây: không gửi lần hai", r);
r = await goi("tk_xin_link", "co.day@vi-du.test"); kiem(r.kq?.gui === true, "cô trong đội ngũ: gửi", r);
r = await goi("tk_xin_link", "khong-dung-dang"); kiem(r.kq?.gui === false, "sai dạng: không gửi", r);

console.log("7. Thư mời theo nhóm: máy chủ tự chọn lời thư");
await goc(`insert into auth.users (email) values ('me.mot@vi-du.test')`);
await la("co.giaovu@vi-du.test");
ds = (await goi("tk_co_gia_dinh")).kq;
kiem(ds.find(x => x.hocSinhId === hsMot)?.nhom === "chua_co_may", "có tài khoản, chưa máy học: chua_co_may", ds);
kiem(ds.find(x => x.hocSinhId === hsHai)?.nhom === "moi", "chưa có tài khoản: moi", ds);
r = await goi("tk_co_them_vao_lop", "Trần Văn Ba", "me.ba@vi-du.test"); const hsBa = r.kq?.hocSinhId;
await goc(`insert into public.may_hoc (hoc_sinh_id, ma_may, mo_ta) values ($1, '${"c".repeat(20)}', 'iPad')`, [hsBa]);
await la("co.giaovu@vi-du.test");
ds = (await goi("tk_co_gia_dinh")).kq;
kiem(ds.find(x => x.hocSinhId === hsBa)?.trangThai === "chua_gui", "đã có máy học mà chưa nhận thư: vẫn chua_gui (nhận thư nâng cấp)", ds);
await goc(`insert into auth.users (email) values ('ba.hai@vi-du.test')`);
await la("co.giaovu@vi-du.test");
r = await goi("tk_co_tao_moi", hsHai, "ba.hai@vi-du.test");
kiem(r.kq?.nhom === "da_co_may" && r.kq.soMay === 1, "có tài khoản và máy học: da_co_may", r);
await la("me.mot@vi-du.test");
r = await goi("tk_co_gia_dinh"); kiem(!!r.loi, "ba mẹ không xem danh sách gia đình", r);

console.log(`\nKẾT QUẢ: ${soDat} đạt, ${soLoi} sai`);
process.exit(soLoi ? 1 : 0);
