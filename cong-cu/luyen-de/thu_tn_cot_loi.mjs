// Thử ô theo dõi tuần chỉ hiện bài Cốt lõi của tuần hiện hành (migration 20261219210004) trên PGlite, không chạm kho thật.
//   node thu_tn_cot_loi.mjs            (từ cong-cu/luyen-de)
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const db = new PGlite({ extensions: { pgcrypto } });
let dat = 0, sai = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { sai++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 600)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(`drop function if exists public.ln_nop(text, text, jsonb, int)`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));
const MA = "thu0an0000000000000000000001";
await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-A', 'Bạn An', 'lop5')`);
const hs = (await q(`select id from public.hoc_sinh where ma_hs='THU-A'`))[0].id;
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [hs, MA]);
const anon = async (ham, ...args) => {
  await db.exec("set role anon");
  try { return { kq: (await q(`select public.${ham}(${args.map((_, i) => "$" + (i + 1)).join(",")}) r`, args))[0].r }; }
  catch (e) { return { loi: e.message }; } finally { await db.exec("reset role"); }
};
const de = { khongBamGio: true, xaoCau: true, phan: [{ ten: "Cốt lõi", phut: 300000, muc: [{ id: "c1", loai: "chon", cau: "Câu một?", luaChon: ["Một", "Hai"] }] }] };
const da = { cau: { c1: { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", diem: 1, loai: "chon", dung: 0, bloom: "Nhớ", giaiThich: "Vì một." } } };
// Giờ mở như dang_de.mjs: 08:00 thứ Sáu tuần n (tuần ≥ 8 lùi 14 ngày vì nghỉ Tết), đóng 31/07/2027.
const moTuan = (n) => new Date(Date.UTC(2026, 11, 18, 1) + ((n - 1) * 7 + (n >= 8 ? 14 : 0)) * 86400000).toISOString();
const dang = async (n, mon) => {
  const ma = `cot-loi-tuan-${n}-${mon}`;
  await q(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tu_kiem', 2, $3, $4, '2027-07-31 23:59+07', $5)`,
    [ma, `Cốt lõi tuần ${n} · ${mon}`, n, moTuan(n), { ...de, ma }]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [ma, { ...da, ma }]);
};
for (const mon of ["ls-dl", "toan", "tieng-anh"]) await dang(1, mon);
for (const mon of ["tieng-viet", "toan"]) await dang(2, mon);
await dang(7, "toan"); await dang(8, "toan");
// Bài cũ cot-loi-tuan-1 (đã đóng bởi 20261219210002) không được hiện.
await q(`insert into public.de_thi (ma, tieu_de, loai, tuan, mo, dong, noi_dung) values ('cot-loi-tuan-1', 'Cũ', 'tu_kiem', 1, '2026-12-01', '2026-12-13', $1)`, [de]);
const tt = async (luc) => (await q(`select noi_bo.tn_trang_thai($1, $2) r`, [hs, luc]))[0].r;
const mas = (r) => r.tuKiem.map((x) => x.ma);

console.log("1. Theo thời điểm");
let r = await tt("2026-12-18T07:59:00+07:00");
kiem(r.tuKiem.length === 0 && r.tuanCotLoi === null, "trước 08:00 thứ Sáu 18/12: chưa có bài", r);
r = await tt("2026-12-19T20:00:00+07:00");
kiem(JSON.stringify(mas(r)) === JSON.stringify(["cot-loi-tuan-1-toan", "cot-loi-tuan-1-tieng-anh", "cot-loi-tuan-1-ls-dl"]) && r.tuanCotLoi === 1,
  "thứ Bảy tuần 1: ba bài tuần 1, xếp Toán, Tiếng Anh, LS–ĐL; không có bài cũ đã đóng", r);
kiem(r.tuanNgay === "2026-12-20" && "daDienLuc" in r && r.moTu === "2026-12-19", "các khoá cũ giữ nguyên (tuanNgay, moTu, daDienLuc)", r);
r = await tt("2026-12-25T07:59:00+07:00");
kiem(mas(r).every((m) => /tuan-1-/.test(m)) && r.tuKiem.length === 3, "thứ Sáu 25/12 trước 08:00: vẫn bài tuần 1", r);
r = await tt("2026-12-25T08:00:00+07:00");
kiem(JSON.stringify(mas(r)) === JSON.stringify(["cot-loi-tuan-2-toan", "cot-loi-tuan-2-tieng-viet"]) && r.tuanCotLoi === 2,
  "08:00 thứ Sáu 25/12: chỉ bài tuần 2, bài tuần 1 chưa nộp không dồn lại", r);
r = await tt("2027-02-12T09:00:00+07:00");
kiem(JSON.stringify(mas(r)) === JSON.stringify(["cot-loi-tuan-7-toan"]), "nghỉ Tết (12/02/2027): vẫn bài tuần 7", r);
r = await tt(moTuan(8));
kiem(JSON.stringify(mas(r)) === JSON.stringify(["cot-loi-tuan-8-toan"]), "tuần 8 mở (sau Tết): chỉ bài tuần 8", r);
r = await tt("2027-08-01T09:00:00+07:00");
kiem(r.tuKiem.length === 0, "sau 31/07/2027: không còn bài", r);

console.log("2. Làm lại bài tuần cũ vẫn vào hồ sơ, không hiện ở ô tuần này");
await q(`update public.de_thi set mo = now() - interval '8 days' where ma like 'cot-loi-tuan-1-%'`);
await q(`update public.de_thi set mo = now() - interval '1 day' where ma like 'cot-loi-tuan-2-%'`);
await anon("ld_bat_dau", MA, "cot-loi-tuan-2-toan", null); await anon("ld_nop", MA, "cot-loi-tuan-2-toan", JSON.stringify({ c1: 0 }), "[]");
for (let i = 0; i < 2; i++) { await anon("ld_bat_dau", MA, "cot-loi-tuan-1-toan", null); await anon("ld_nop", MA, "cot-loi-tuan-1-toan", JSON.stringify({ c1: i }), "[]"); }
const b1 = await q(`select so_lan, cac_lan from public.bai_lam where hoc_sinh_id=$1 and ma_bai='cot-loi-tuan-1-toan'`, [hs]);
kiem(b1.length === 1 && b1[0].so_lan === 2 && b1[0].cac_lan.length === 2, "bài tuần 1 làm 2 lần: hồ sơ ghi so_lan 2, cac_lan 2", b1);
const v = await anon("tn_vao", MA);
kiem(v.kq && JSON.stringify(mas(v.kq)) === JSON.stringify(["cot-loi-tuan-2-toan", "cot-loi-tuan-2-tieng-viet"]) && v.kq.tuKiem[0].daNop === true && v.kq.tuKiem[1].daNop === false,
  "tn_vao (học sinh): chỉ bài tuần 2, ghi đúng bài đã nộp", v);
const quyen = (await q(`select has_function_privilege('anon', 'noi_bo.tn_trang_thai(uuid,timestamptz)', 'execute') a`))[0].a;
kiem(quyen === false, "anon không gọi thẳng được noi_bo.tn_trang_thai", quyen);

console.log(`\n${dat} đạt, ${sai} sai.`);
process.exit(sai ? 1 : 0);
