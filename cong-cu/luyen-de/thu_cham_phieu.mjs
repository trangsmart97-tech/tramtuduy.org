// Thử migration 20261223000002 (chấm phiếu giấy) trên PGlite. Chạy: node cong-cu/luyen-de/thu_cham_phieu.mjs
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).filter((f) => f.endsWith(".sql")).sort()) {
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); } catch (e) { console.log("  SAI: migration", f, e.message); process.exit(1); } }
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
await db.exec(`delete from public.nhan_su;
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true),('ngoc@thu','Cô Ngọc','giao_vu',false),
 ('nguyen@thu','Cô Nguyên','cham_bai',false),('yori@thu','Cô Yori','coach',false);`);
const them = async (ma) => (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ($1,'Bạn thử','Thử','lop5') returning id`, [ma]))[0].id;
const HS = await them("THU-CP"), HS2 = await them("THU-CP2");
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1),('bame2@thu',$2)`, [HS, HS2]);
await db.exec("grant select, update on public.bai_lam to authenticated; grant select on public.cham_tay to authenticated;");
const la = (email) => db.exec(`reset role; set request.jwt.claims = '${JSON.stringify({ email })}'; set role authenticated;`);
const goi = async (sql, p) => { try { return { kq: Object.values((await q(sql, p))[0])[0] }; } catch (e) { return { loi: e.message }; } };
const D = { T1: 1, T2: 2.5, T3: 1.75, T4: 1, T5: 0.5 };
const ghi = (d = D, o = {}) => goi(`select public.cp_co_ghi($1,$2,'toan',1,$3,$4,$5,$6,$7)`, [o.hs ?? HS, o.tuan ?? 1, o.ngay ?? "2026-12-15", JSON.stringify(d), o.tot ?? "Con vẽ sơ đồ rõ.", "Con viết đơn vị ở đáp số.", o.gc ?? "nội bộ"]);
const thay = async (email) => { await la(email); return (await q(`select (select count(*)::int from public.bai_lam where loai='de_giay' and hoc_sinh_id=$1) b, (select count(*)::int from public.cham_tay t join public.bai_lam b on b.id=t.bai_lam_id where b.loai='de_giay' and b.hoc_sinh_id=$1) c`, [HS]))[0]; };

console.log("1. Ghi điểm");
await la("nguyen@thu");
const bang = await goi(`select public.cp_co_bang(1,'toan',1)`);
kiem(bang.kq?.khung.length === 5 && bang.kq.em.some((e) => e.id === HS && !e.phieu), "cô Nguyên thấy khung 5 mục và tên bạn", bang.loi);
const g = await ghi(); kiem(g.kq?.ok && !g.kq.duyet, "cô Nguyên ghi được, chưa duyệt", g);
const ID = g.kq?.id;
for (const [ten, d, o, mau] of [["thiếu mục", { ...D, T5: undefined }, {}, /Còn thiếu điểm/], ["quá tối đa", { ...D, T1: 1.25 }, {}, /cần từ 0 đến 1/], ["số âm", { ...D, T1: -1 }, {}, /cần từ 0/],
  ["lẻ 0,1", { ...D, T2: 2.1 }, {}, /bước 0,25/], ["ngày tương lai", D, { ngay: "2099-01-01" }, /Ngày làm bài/], ["tuần 27", D, { tuan: 27 }, /./]]) {
  const r = await ghi(d, o); kiem(r.loi && mau.test(r.loi), "chặn " + ten, r); }
for (const e of ["yori@thu", "bame@thu"]) { await la(e); const r = await ghi(); kiem(!!r.loi, "chặn ghi: " + e, r); }
await la("bame@thu");
for (const s of [`select public.cp_co_bang(1,'toan',1)`, `select public.cp_co_cho()`, `select count(*) from public.cham_phieu`, `select public.cp_co_duyet(array['${ID}']::uuid[], true)`]) {
  const r = await goi(s); kiem(!!r.loi, "ba mẹ không gọi được: " + s.slice(7, 40), r); }
await db.exec("reset role; set request.jwt.claims=''; set role anon;");
kiem(!!(await goi(`select public.cp_co_bang(1,'toan',1)`)).loi, "khách chưa đăng nhập bị chặn");

console.log("2. Duyệt");
kiem((await thay("bame@thu")).b === 0, "trước duyệt ba mẹ chưa thấy gì");
for (const e of ["ngoc@thu", "nguyen@thu", "yori@thu"]) { await la(e); kiem(!!(await goi(`select public.cp_co_duyet($1,true)`, [[ID]])).loi, "không duyệt được: " + e); }
await la("trang@thu");
const cho = await goi(`select public.cp_co_cho()`); kiem(cho.kq?.length === 1 && cho.kq[0].muc.length === 5, "cô Trang thấy một phiếu chờ", cho);
kiem((await goi(`select public.cp_co_duyet($1,true)`, [[ID]])).kq?.so === 1, "cô Trang duyệt được");
kiem((await goi(`select public.cp_co_duyet($1,true)`, [[ID]])).kq?.so === 0, "duyệt lần hai không làm gì thêm");
let t = await thay("bame@thu"); kiem(t.b === 1 && t.c === 5, "ba mẹ thấy một bài, năm tiêu chí", t);
const b = (await q(`select diem::float d, diem_toi_da::float m, ghi_chu g, tuan, do_tin_cay tc from public.bai_lam where loai='de_giay' and hoc_sinh_id=$1`, [HS]))[0];
kiem(b?.d === 6.75 && b.m === 8 && b.tuan === 1 && b.tc === 3, "tổng 6,75 trên 8", b);
kiem(b?.g === "Con làm tốt: Con vẽ sơ đồ rõ.\nCon làm tiếp: Con viết đơn vị ở đáp số.", "lời nhận xét đủ, không lộ ghi chú nội bộ", b?.g);
kiem((await thay("bame2@thu")).b === 0, "nhà khác không thấy");

console.log("2b. Hồ sơ mở bằng mã");
const MA1 = "maphieugiay0000000000000001", MA2 = "maphieugiay0000000000000002";
await db.exec("reset role"); await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2),($3,$4)`, [HS, MA1, HS2, MA2]);
const xem = async (ma) => { await db.exec("reset role; set request.jwt.claims=''; set role anon;"); return goi(`select public.ld_phieu_giay($1)`, [ma]); };
let x = await xem(MA1);
kiem(x.kq?.length === 1 && x.kq[0].diem === 6.75 && x.kq[0].toi === 8 && x.kq[0].muc.length === 5 && x.kq[0].muc[1][1] === 2.5 && /tuần 1, phiếu 1$/.test(x.kq[0].ten), "bạn thấy phiếu đã duyệt, đủ 5 mục", x);
kiem(!JSON.stringify(x.kq).includes("nội bộ") && x.kq[0].tot === "Con vẽ sơ đồ rõ.", "không lộ ghi chú nội bộ", x);
x = await xem(MA2); kiem(Array.isArray(x.kq) && x.kq.length === 0, "bạn khác: danh sách trống", x);
kiem(!!(await xem("ma-khong-co")).loi, "mã không có thì bị chặn");

console.log("3. Sửa sau duyệt và bỏ duyệt");
await la("ngoc@thu");
let r = await ghi(D, { gc: "đổi ghi chú nội bộ" }); kiem(r.kq?.duyet === true, "chỉ đổi ghi chú nội bộ thì vẫn duyệt", r);
r = await ghi({ ...D, T1: 0 }); kiem(r.kq?.duyet === false && r.kq.id === ID, "đổi điểm thì chờ duyệt lại", r);
t = await thay("bame@thu"); kiem(t.b === 0 && t.c === 0, "bài rời hồ sơ", t);
x = await xem(MA1); kiem(x.kq?.length === 0, "phiếu chờ duyệt lại không hiện ở hồ sơ mở bằng mã", x);
await la("trang@thu"); await goi(`select public.cp_co_duyet($1,true)`, [[ID]]);
kiem((await thay("bame@thu")).b === 1, "duyệt lại thì hiện một bài, không nhân đôi");
await la("trang@thu"); await goi(`select public.cp_co_duyet($1,false)`, [[ID]]);
kiem((await thay("bame@thu")).b === 0, "bỏ duyệt thì bài rời hồ sơ");
await la("ngoc@thu"); const s = await goi(`select public.cp_co_bang(1,'toan',1)`);
kiem(s.kq?.em.find((e) => e.id === HS)?.phieu?.diem.T1 === 0, "bản chấm vẫn giữ nguyên sau bỏ duyệt", s.loi);
console.log("4. Đủ bốn phần chấm");
for (const [l, t, ten] of [["toan", 8, "Toán tự luận"], ["doc_hieu", 8, "Đọc hiểu Tiếng Việt"], ["viet_van", 12, "Làm văn Tiếng Việt"], ["viet_anh", 10, "Viết Tiếng Anh"]]) {
  await la("nguyen@thu"); const bg = (await goi(`select public.cp_co_bang(2,$1,2)`, [l])).kq;
  kiem(bg?.khung.reduce((a, k) => a + k.toiDa, 0) === t, `${ten}: khung ${t} điểm`, bg?.khung);
  const gh = await goi(`select public.cp_co_ghi($1,2,$2,2,'2026-12-18',$3,'','','')`, [HS, l, JSON.stringify(Object.fromEntries(bg.khung.map((k) => [k.ma, k.toiDa])))]);
  await la("trang@thu"); const du = await goi(`select public.cp_co_duyet($1,true)`, [[gh.kq?.id]]);
  const o = (await xem(MA1)).kq?.find((v) => v.ten === `${ten} tuần 2, phiếu 2`);
  kiem(du.kq?.so === 1 && o?.diem === t && o.toi === t, `${ten}: chấm, duyệt, lên hồ sơ đúng tên`, [gh, du, o]);
}
console.log(`XONG: ${dat} đạt, ${loi} sai`); process.exit(loi ? 1 : 0);
