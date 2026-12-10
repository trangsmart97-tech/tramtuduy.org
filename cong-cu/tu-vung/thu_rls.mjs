// Thử phân quyền các bảng tv_ (Luyện từ vựng) trên PGlite, giống quyền mặc định của Supabase:
// khách (anon) và tài khoản không phải nhân sự không đọc, không ghi thẳng được bảng nào; câu tự viết chỉ các cô đọc;
// học sinh chỉ thấy thư của chính mình. Chạy: node cong-cu/tu-vung/thu_rls.mjs  (in "ĐẠT" hoặc danh sách chỗ hỏng)
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const { PGlite } = await import(path.join(REPO, "cong-cu/luyen-de/node_modules/@electric-sql/pglite/dist/index.js"));
const { pgcrypto } = await import(path.join(REPO, "cong-cu/luyen-de/node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js"));
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
create function auth.uid() returns uuid language sql stable as 'select nullif(auth.jwt()->>''sub'', '''')::uuid';
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb,
  raw_app_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt(), auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- như Supabase: bảng và hàm mới trong public mặc định cấp cho anon, authenticated
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) {
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); }
  catch (e) { if (f.includes("tu_vung")) { console.log("migration tu_vung lỗi: " + e.message); process.exit(1); } try { await db.exec("rollback"); } catch {} }
}
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));
await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-01', 'Nguyễn Thử Một', 'An', 'lop5'), ('THU-02', 'Trần Thử Hai', 'Bình', 'lop5');
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh000000000000000' || right(ma_hs, 1) from public.hoc_sinh where ma_hs in ('THU-01', 'THU-02');
  insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô Nguyên (thử)', 'cham_bai', false);`);

const hong = [], dat = [];
const vai = async (r, email) => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claims', $1, false), set_config('request.headers', '{}', false)`, [email ? JSON.stringify({ email, role: r }) : "{}"]);
  await db.exec(`set role ${r}`);
};
async function phai(ten, sql, ts, kiem) {
  let kq, loi = null;
  try { kq = (await db.query(sql, ts || [])).rows; } catch (e) { loi = e.message; }
  const ok = kiem(kq, loi);
  (ok ? dat : hong).push(ten + (ok ? "" : ` → ${loi || JSON.stringify(kq).slice(0, 160)}`));
}
const bi = (kq, loi) => !!loi;                                     // phải bị chặn
const rong = (kq, loi) => !!loi || (kq && kq.every(r => Object.values(r).every(v => v === 0 || v === "0" || v === null)));  // chặn hoặc không thấy gì
const M1 = "thu0hocsinh0000000000000001", M2 = "thu0hocsinh0000000000000002";

// Học sinh 1 gửi một câu, ghi một lượt
await vai("anon");
await phai("học sinh gửi câu qua tv_gui_cau", `select public.tv_gui_cau($1, $2::jsonb) r`, [M1, JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", tu: "borrow", tuan: 1, loai: "tu-dung", de: "đề", cau: "Can I borrow your pen?", hoi: "", tuKiem: [] })], (kq, l) => !l);
await phai("học sinh ghi lượt qua tv_ghi", `select public.tv_ghi($1, $2::jsonb, $3::jsonb, null, null) r`, [M1,
  JSON.stringify([{ id: "22222222-2222-4222-8222-222222222222", tu: "borrow", baiTap: "gap", dang: "gap", buoc: "moi", dung: true, chac: "chac", traLoi: "A" }]),
  JSON.stringify([{ id: "borrow", bac: 1, hen: "2026-12-15", kc: 1, ct: {} }])], (kq, l) => !l);
await phai("mã sai bị từ chối", `select public.tv_vao($1, null) r`, ["khongphaimadunghaimuoibonchu"], bi);

// Khách (anon) không đọc, không ghi thẳng bảng
for (const b of ["tv_luot", "tv_hs_tu", "tv_buoi", "tv_cau"]) {
  await phai(`khách không đọc ${b}`, `select count(*)::int n from public.${b}`, [], rong);
  await phai(`khách không xoá ${b}`, `delete from public.${b} returning 1`, [], (kq, l) => !!l || kq.length === 0);
}
await phai("khách không chèn thẳng tv_cau", `insert into public.tv_cau (hoc_sinh_id, tu_id, loai, cau) select id, 'borrow', 'tu-dung', 'x' from public.hoc_sinh limit 1`, [], bi);
await phai("khách không sửa tv_hs_tu", `update public.tv_hs_tu set bac = 4 returning 1`, [], (kq, l) => !!l || kq.length === 0);
await phai("khách không mở khay cô", `select public.tv_co_khay() r`, [], bi);
await phai("khách không chấm câu", `select public.tv_co_cham('[]'::jsonb) r`, [], bi);

// Tài khoản đăng nhập nhưng không phải nhân sự
await vai("authenticated", "ba.me@vi-du.test");
await phai("phụ huynh không đọc tv_cau", `select count(*)::int n from public.tv_cau`, [], rong);
await phai("phụ huynh không mở khay", `select public.tv_co_khay() r`, [], bi);
await phai("phụ huynh không chấm", `select public.tv_co_cham($1::jsonb) r`, [JSON.stringify([{ id: "11111111-1111-4111-8111-111111111111", danhGia: "dung" }])], bi);

// Cô (nhân sự) đọc và chấm được
await vai("authenticated", "co.thu@vi-du.test");
await phai("cô đọc được tv_cau", `select count(*)::int n from public.tv_cau`, [], (kq, l) => !l && kq[0].n === 1);
await phai("cô mở khay thấy câu", `select jsonb_array_length(public.tv_co_khay()->'cho') n`, [], (kq, l) => !l && kq[0].n === 1);
await phai("cô chấm được", `select public.tv_co_cham($1::jsonb) r`, [JSON.stringify([{ id: "11111111-1111-4111-8111-111111111111", danhGia: "gan", maLoi: "borrow-lend", loiNhan: "Bạn xem lại nhé.", viDu: null, cauHay: false }])], (kq, l) => !l);
await phai("cô không ghi thẳng tv_luot", `insert into public.tv_luot (id, hoc_sinh_id, tu_id, dang, buoc) select gen_random_uuid(), id, 'borrow', 'gap', 'moi' from public.hoc_sinh limit 1`, [], bi);

// Học sinh chỉ thấy thư của mình
await vai("anon");
await phai("học sinh 1 thấy thư của cô", `select jsonb_array_length(public.tv_vao($1, null)->'thu') n`, [M1], (kq, l) => !l && kq[0].n === 1);
await phai("học sinh 2 không thấy thư của bạn 1", `select jsonb_array_length(public.tv_vao($1, null)->'thu') n, jsonb_array_length(public.tv_vao($1, null)->'tu') t`, [M2], (kq, l) => !l && kq[0].n === 0 && kq[0].t === 0);
await phai("học sinh 2 không đánh dấu đọc thư của bạn 1", `select public.tv_doc_thu($1, $2::jsonb) r`, [M2, JSON.stringify(["11111111-1111-4111-8111-111111111111"])], (kq, l) => true);
await db.exec("reset role");
await phai("thư của bạn 1 vẫn chưa đọc", `select (doc_luc is null) c from public.tv_cau`, [], (kq) => kq[0].c === true);
// Giới hạn 20 câu một ngày
await vai("anon");
let lan = 0, chan = false;
for (let i = 0; i < 21; i++) {
  try { await db.query(`select public.tv_gui_cau($1, $2::jsonb)`, [M2, JSON.stringify({ id: `33333333-3333-4333-8333-${String(i).padStart(12, "0")}`, tu: "borrow", loai: "tu-dung", cau: "I borrow a book " + i + ".", tuKiem: [] })]); lan++; }
  catch (e) { chan = true; }
}
(lan === 20 && chan ? dat : hong).push(`gửi tối đa 20 câu mỗi 24 giờ (gửi được ${lan})`);

console.log(hong.length ? "CHƯA ĐẠT:\n  " + hong.join("\n  ") : "ĐẠT");
console.log(`(${dat.length} điều đạt)`);
process.exit(hong.length ? 1 : 0);
