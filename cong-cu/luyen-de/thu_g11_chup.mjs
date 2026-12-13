// Thử G11 chạy trên máy chủ (migration 20261221000005 + lõi supabase/functions/_shared/ho-so/chup-loi.mjs) trên PGlite.
// Chạy: node thu_g11_chup.mjs <thư mục cong-tramtuduy>
// Kiểm:
//  1. Mọi migration tới 20261221000005 chạy được, chạy lại được (nơi không có pg_cron thì bỏ qua hẹn giờ).
//  2. Lịch có 2 lần (23/12 THU-CO, 30/12 cả lớp); chup_can đúng giờ: trước 12:00 chưa, 12:00–hết ngày+2 có, sau đó thôi;
//     đã có bản chụp thì thôi; bản hỏng thì gọi lại; vừa gọi trong 45 phút thì chờ.
//  3. chup_goi: chưa có bí mật thì không gọi; có thì gọi đúng địa chỉ, kèm bí mật, thân {lich}.
//  4. Lõi chụp chạy bằng docSql/goiRpc như Edge Function: đủ khối mỗi em, không có mã riêng của em trong kết quả;
//     bản thử chỉ một em; cả lớp không gồm học sinh mẫu và THU-….
//  5. anon, authenticated không đọc được lich_chup, anh_tien_trinh; không gọi được hàm noi_bo mới.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = path.resolve(process.argv[2] || ".");
const LOI = await import(path.join(REPO, "supabase/functions/_shared/ho-so/chup-loi.mjs"));
const MOI = "20261221000005_g11_chup_may_chu.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const anon = async (s, p = []) => { await db.exec("set role anon"); try { return (await db.query(s, p)).rows; } finally { await db.exec("reset role"); } };
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");

console.log("1. Migration");
let hong = null;
for (const f of fs.readdirSync(mig).sort().filter((f) => f <= MOI)) {
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); } catch (e) { hong = f + ": " + e.message; break; }
}
kiem(!hong, "mọi migration tới " + MOI + " chạy được", hong);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
kiem(true, "chạy lại migration vẫn được", null);

console.log("2. Lịch và giờ chụp");
const lich = await q(`select id, ngay::text ngay, tu_gio::text tu_gio, chi from noi_bo.lich_chup order by ngay`);
kiem(lich.length === 2 && lich[0].ngay === "2026-12-23" && lich[0].chi === "THU-CO" && lich[1].ngay === "2026-12-30" && lich[1].chi === null && lich[0].tu_gio === "12:00:00",
  "lịch: 23/12 12:00 THU-CO, 30/12 12:00 cả lớp (chạy lại migration không nhân đôi)", lich);
const can = async (luc) => (await q(`select id from noi_bo.chup_can($1::timestamptz)`, [luc])).map((r) => Number(r.id));
const [L1, L2] = lich.map((r) => Number(r.id));
kiem((await can("2026-12-23 11:59+07")).length === 0, "23/12 11:59: chưa tới giờ", null);
kiem(JSON.stringify(await can("2026-12-23 12:10+07")) === JSON.stringify([L1]), "23/12 12:10: chụp bản thử", null);
kiem(JSON.stringify(await can("2026-12-25 23:10+07")) === JSON.stringify([L1]), "25/12 (máy chủ lỡ hai ngày): vẫn chụp bù", null);
kiem((await can("2026-12-26 00:10+07")).length === 0, "26/12: quá 2 ngày, thôi", null);
kiem(JSON.stringify(await can("2026-12-30 12:10+07")) === JSON.stringify([L2]), "30/12 12:10: chụp cả lớp", null);
await q(`insert into noi_bo.anh_tien_trinh (lich_id, chi, loi) values ($1, 'THU-CO', 'hỏng thử')`, [L1]);
kiem(JSON.stringify(await can("2026-12-23 13:10+07")) === JSON.stringify([L1]), "bản chụp hỏng: giờ sau gọi lại", null);
await q(`insert into noi_bo.anh_tien_trinh (lich_id, ngay, chi, so_em, noi_dung, bao_cao) values ($1, '2026-12-23', 'THU-CO', 1, '{}', '# x')`, [L1]);
kiem((await can("2026-12-23 14:10+07")).length === 0, "đã có bản chụp: thôi", null);

console.log("3. Gọi Edge Function");
await db.exec(`create schema if not exists vault; create table if not exists vault.decrypted_secrets (name text, decrypted_secret text);
  create schema if not exists net; create table if not exists net.goi_thu (url text, body jsonb, headers jsonb, han int);
  create or replace function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as
  $$ insert into net.goi_thu values (url, body, headers, timeout_milliseconds); select 7::bigint $$;`);
kiem((await q(`select noi_bo.chup_goi($1) x`, [L2]))[0].x === null && (await q(`select count(*)::int n from net.goi_thu`))[0].n === 0, "chưa có bí mật: không gọi", null);
await q(`insert into vault.decrypted_secrets values ('doi_chieu_khoa', $1)`, ["k".repeat(40)]);
await q(`update noi_bo.lich_chup set goi_luc = null`);
const nGoi = (await q(`select noi_bo.chup_theo_lich() n`))[0].n;   // giờ thật (13/12): chưa tới lịch nào
kiem(nGoi === 0, "chup_theo_lich hôm nay (chưa tới lịch): không gọi", nGoi);
kiem(Number((await q(`select noi_bo.chup_goi($1) x`, [L2]))[0].x) === 7, "có bí mật: gọi", null);
const g = (await q(`select * from net.goi_thu`))[0];
kiem(g && g.url.endsWith("/functions/v1/chup-tien-trinh") && g.headers["x-doi-chieu-khoa"] === "k".repeat(40) && g.body.lich === L2, "gọi đúng địa chỉ, kèm bí mật, thân {lich}", g && { url: g.url, body: g.body });
await q(`update noi_bo.lich_chup set goi_luc = '2026-12-30 12:10+07' where id = $1`, [L2]);
kiem((await can("2026-12-30 12:40+07")).length === 0 && JSON.stringify(await can("2026-12-30 13:10+07")) === JSON.stringify([L2]), "vừa gọi trong 45 phút: chờ; giờ sau gọi lại nếu chưa có bản", null);

console.log("4. Lõi chụp (như Edge Function)");
const ids = {};
for (const [ma, ten] of [["THU-CO", "Cô thử"], ["HS-T1", "Bạn Một"], ["HS-T2", "Bạn Hai"]]) {
  const id = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ($1,$2,$2,'lop5') returning id`, [ma, ten]))[0].id;
  const m = ("chupthu" + ma.toLowerCase().replace("-", "") + "0".repeat(40)).slice(0, 28);
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)`, [id, m]);
  ids[ma] = m;
}
const docSql = async (s) => (await db.query(s)).rows;
const goiRpc = async (ham, ma) => { const r = await anon(`select public.${ham}($1) r`, [ma]); return r[0].r; };
const thu = await LOI.chup({ docSql, goiRpc, chi: "THU-CO" });
kiem(thu.em.length === 1 && thu.em[0].maHs === "THU-CO" && thu.chi === "THU-CO", "bản thử: chỉ THU-CO", thu.em.map((x) => x.maHs));
const x = thu.em[0];
kiem(["hoSo", "diem", "moc", "nghe", "tuVung", "cotLoi"].every((k) => x[k] && x[k].luc), "đủ sáu khối, mỗi khối có giờ đọc", Object.keys(x));
kiem(x.hoSo.du && x.diem.du && Array.isArray(x.moc.du) && Array.isArray(x.cotLoi.du), "ld_ho_so, ld_ho_so_diem, ld_moc, Cốt lõi đọc được", { hoSo: x.hoSo.loi, diem: x.diem.loi, moc: x.moc.loi });
const chuoi = JSON.stringify(thu) + LOI.viet(thu);
kiem(!Object.values(ids).some((m) => chuoi.includes(m)), "không có mã riêng của em trong số liệu lẫn bản đọc", null);
const ca = await LOI.chup({ docSql, goiRpc });
kiem(ca.em.map((e) => e.maHs).join() === "HS-T1,HS-T2", "cả lớp: không gồm học sinh mẫu và THU-…", ca.em.map((e) => e.maHs));
const md = LOI.viet(ca);
kiem(/# Ảnh chụp tiến trình · /.test(md) && /Số em: 2/.test(md) && !/%/.test(md), "bản đọc: tiêu đề, số em, không phần trăm", md.slice(0, 200));
const xau = await LOI.chup({ docSql, goiRpc: async () => { throw new Error("hàm chưa áp"); }, chi: "THU-CO" });
kiem(xau.em[0].diem.loi === "hàm chưa áp" && /chưa có \(hàm chưa áp\)/.test(LOI.viet(xau)), "hàm chưa áp: khối ấy ghi chưa có, không hỏng cả bản", xau.em[0].diem);
kiem(LOI.sqlDanhSach("THU-CO'; drop table x; --").includes("'THU-COdroptablex--'"), "mã em lạ bị lọc ký tự trước khi vào câu SQL", null);

console.log("5. Quyền");
for (const s of [`select count(*) from noi_bo.lich_chup`, `select count(*) from noi_bo.anh_tien_trinh`, `select noi_bo.chup_theo_lich()`, `select * from noi_bo.chup_can()`]) {
  let e = null; try { await anon(s); } catch (x) { e = x.message; }
  kiem(!!e, "anon bị chặn: " + s, e);
}

console.log(`\nKết quả: ${dat} đạt, ${loi} sai.`);
process.exit(loi ? 1 : 0);
