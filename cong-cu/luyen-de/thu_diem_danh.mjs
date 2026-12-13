// Thử G7 (điểm danh một chạm, migration 20261220100002) trên PGlite.
// Chạy: node thu_diem_danh.mjs <thư mục cong-tramtuduy>
// Kiểm: migration chạy được và chạy lại được (kể cả khi có sẵn dòng trùng); cô Ngọc, cô Trang ghi được bằng upsert như trang
// (bấm lần hai đổi dòng cũ, không thêm dòng); nguoi_ghi là vai, không phải email; cô Nguyên, ba mẹ, khách không ghi được;
// ba mẹ đọc được chuyên cần của con, không đọc được của bạn khác; Tầng 3 chờ cả lớp bỏ bạn vắng hôm ấy; lịch buổi đúng 110 ngày.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = path.resolve(process.argv[2] || ".");
const MOI = "20261220100002_diem_danh.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;
  grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort().filter((f) => f < MOI)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;
delete from public.nhan_su;
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true),('ngoc@thu','Cô Ngọc','giao_vu',false),('nguyen@thu','Cô Nguyên','cham_bai',false);`);
const A = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-A','Bạn A','A','lop5') returning id`))[0].id;
const B = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-B','Bạn B','B','lop5') returning id`))[0].id;
await q(`insert into public.gia_dinh (email, hoc_sinh_id, quan_he) values ('bame.a@thu', $1, 'Mẹ')`, [A]);
// Dòng trùng có sẵn trước migration (như dữ liệu cũ không có khoá): migration dừng, không tự xoá; cô xoá tay rồi chạy lại.
await q(`insert into public.chuyen_can (hoc_sinh_id, ngay, co_mat) values ($1,'2026-12-14',true),($1,'2026-12-14',false)`, [B]);

console.log("1. Migration");
let dung = null;
try { await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8")); } catch (e) { dung = e.message; }
kiem(/1 nhóm trùng/.test(dung || "") && (await q(`select count(*)::int n from public.chuyen_can where hoc_sinh_id = $1`, [B]))[0].n === 2,
  "có dòng trùng: migration dừng, báo số nhóm, không xoá dòng nào", dung);
await q(`delete from public.chuyen_can where hoc_sinh_id = $1 and co_mat = false`, [B]);
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
kiem((await q(`select count(*)::int n from public.chuyen_can where hoc_sinh_id = $1`, [B]))[0].n === 1, "xoá tay dòng thừa rồi chạy lại được, chạy lần nữa vẫn được", null);
const idx = (await q(`select indexdef from pg_indexes where tablename = 'chuyen_can'`)).map((r) => r.indexdef).join(" | ");
kiem(/UNIQUE INDEX chuyen_can_hs_ngay/.test(idx) && !/chuyen_can_hoc_sinh_id_ngay_idx/.test(idx), "khoá duy nhất (hoc_sinh_id, ngay), bỏ chỉ mục cũ", idx);
const la = async (email) => { await db.exec(`reset role; set request.jwt.claims = '${JSON.stringify(email ? { email } : {})}'; set role ${email ? "authenticated" : "anon"};`); };
const upsert = (hs, ngay, coMat, buoi = "Tiếng Anh") => q(`insert into public.chuyen_can (hoc_sinh_id, ngay, buoi, co_mat) values ($1,$2,$3,$4)
  on conflict (hoc_sinh_id, ngay) do update set co_mat = excluded.co_mat, buoi = excluded.buoi returning *`, [hs, ngay, buoi, coMat]);
const thu = async (f) => { try { await f(); return true; } catch { return false; } };

console.log("2. Ghi một chạm");
await la("ngoc@thu");
await upsert(A, "2026-12-15", true, "Tiếng Việt");
await upsert(A, "2026-12-15", false, "Tiếng Việt");
let r = await q(`select co_mat, nguoi_ghi, buoi from public.chuyen_can where hoc_sinh_id = $1 and ngay = '2026-12-15'`, [A]);
kiem(r.length === 1 && r[0].co_mat === false, "bấm lần hai: cùng một dòng đổi sang Vắng", r);
kiem(r[0]?.nguoi_ghi === "giao_vu", "nguoi_ghi là vai giao_vu, không phải email", r[0]);
await q(`delete from public.chuyen_can where hoc_sinh_id = $1 and ngay = '2026-12-15'`, [A]);
kiem((await q(`select count(*)::int n from public.chuyen_can where hoc_sinh_id = $1 and ngay = '2026-12-15'`, [A]))[0].n === 0, "bấm lần ba: bỏ ghi (xoá dòng)", null);
// Cả lớp có mặt: một lần upsert nhiều dòng
await q(`insert into public.chuyen_can (hoc_sinh_id, ngay, buoi, co_mat) values ($1,'2026-12-16','Tiếng Anh, Lịch sử',true),($2,'2026-12-16','Tiếng Anh, Lịch sử',true)
  on conflict (hoc_sinh_id, ngay) do update set co_mat = excluded.co_mat`, [A, B]);
kiem((await q(`select count(*)::int n from public.chuyen_can where ngay = '2026-12-16' and hoc_sinh_id in ($1,$2)`, [A, B]))[0].n === 2, "Cả lớp có mặt: ghi hai bạn một lần", null);
await la("trang@thu");
kiem(await thu(() => upsert(B, "2026-12-17", false, "Tiếng Việt")), "cô Trang (quản trị) ghi được", null);
kiem((await q(`select nguoi_ghi from public.chuyen_can where hoc_sinh_id = $1 and ngay = '2026-12-17'`, [B]))[0]?.nguoi_ghi === "giang_day", "nguoi_ghi của cô Trang là giang_day", null);

console.log("3. Người khác không ghi được");
await la("nguyen@thu");
kiem(!(await thu(() => upsert(A, "2026-12-19", true))), "cô Nguyên (chấm bài) không ghi được", null);
await la("bame.a@thu");
kiem(!(await thu(() => upsert(A, "2026-12-19", true))), "ba mẹ không ghi được", null);
const docA = await q(`select ngay from public.chuyen_can where hoc_sinh_id = $1`, [A]), docB = await q(`select ngay from public.chuyen_can where hoc_sinh_id = $1`, [B]);
kiem(docA.length === 1 && docB.length === 0, "ba mẹ đọc chuyên cần của con, không đọc của bạn khác", { docA, docB });
await la(null);
kiem(!(await thu(() => upsert(A, "2026-12-19", true))) && (await q(`select count(*)::int n from public.chuyen_can where hoc_sinh_id = $1`, [A]))[0].n === 0, "khách không ghi, không đọc được", null);
await db.exec("reset role");

console.log("4. Tầng 3 chờ cả lớp bỏ bạn vắng");
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,'mathudiemdanha0000000000001'),($2,'mathudiemdanhb0000000000001')`, [A, B]);
await q(`insert into public.de_thi (ma, tieu_de, loai, tuan, mo, dong, lop_mo, lop_dong, noi_dung) values ('tang3-thu-dd','Phiếu thử','tang3',1,'2026-12-17 18:00+07','2027-07-31 23:59+07','2026-12-17 18:00+07','2026-12-17 19:30+07','{"phan":[]}')`);
const lop = (await q(`select noi_bo.ld_t3_lop($1, 'tang3-thu-dd') x`, [A]))[0].x;
kiem(lop.tong === 1, "ngày 17/12 bạn B vắng: lớp chờ còn 1 bạn (A)", lop);

console.log("5. Lịch buổi");
const ts = fs.readFileSync(path.join(REPO, "web/src/lib/lichBuoi.ts"), "utf8");
const NH = JSON.parse(ts.slice(ts.indexOf("= [") + 2, ts.lastIndexOf("]") + 1).replace(/,\s*\]$/, "]"));
kiem(NH.length === 110 && NH[0].ngay === "2026-12-14" && NH.filter((n) => /^Mốc/.test(n.buoi)).length === 5 && !NH.some((n) => n.ngay === "2026-12-18"),
  "110 ngày học, bắt đầu 14/12, 5 ngày Mốc, thứ Sáu không có buổi trên lớp", { n: NH.length });

console.log(`\nKết quả: ${dat} đạt, ${loi} sai.`);
process.exit(loi ? 1 : 0);
