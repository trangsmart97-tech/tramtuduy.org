// Thử bài Cốt lõi trên web (QĐ-094, QĐ-103) trên Postgres cục bộ (PGlite), không chạm kho thật.
//   node thu_cot_loi.mjs            (từ cong-cu/luyen-de)
// Kiểm: dang_de.mjs đăng mã cot-loi-tuan-n-<môn> (giờ mở 08:00 thứ Sáu, đóng 31/07/2027, xaoCau); làm lại nhiều lần với tu_kiem
// (lần đầu là số đo, mọi lần đều ghi); đề thường vẫn chỉ làm một lần; Tầng 3 không đổi; đóng ba bài Cốt lõi cũ (migration 20261219210002).
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import os from "os"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const db = new PGlite({ extensions: { pgcrypto } });
let dat = 0, sai = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { sai++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 500)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(`drop function if exists public.ln_nop(text, text, jsonb, int)`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));
const MA_A = "thu0an0000000000000000000001", MA_B = "thu0binh00000000000000000002";
await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-A', 'Bạn An', 'lop5'), ('THU-B', 'Bạn Bình', 'lop5')`);
await q(`insert into public.ma_thi (hoc_sinh_id, ma) select id, $1 from public.hoc_sinh where ma_hs='THU-A'`, [MA_A]);
await q(`insert into public.ma_thi (hoc_sinh_id, ma) select id, $1 from public.hoc_sinh where ma_hs='THU-B'`, [MA_B]);
const hsA = (await q(`select id from public.hoc_sinh where ma_hs='THU-A'`))[0].id;
const anon = async (ham, ...args) => {
  await db.exec("set role anon");
  try { return { kq: (await q(`select public.${ham}(${args.map((_, i) => "$" + (i + 1)).join(",")}) r`, args))[0].r }; }
  catch (e) { return { loi: e.message }; } finally { await db.exec("reset role"); }
};

// ---------- 1. Đăng bằng dang_de.mjs ----------
console.log("1. dang_de.mjs đăng bài Cốt lõi");
const MA = "cot-loi-tuan-1-toan";
const goc = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", diem: 1 };
const de = { ma: MA, tieuDe: "Cốt lõi tuần 1 · Toán", khongBamGio: true, xaoPhuongAn: true, phan: [{ ten: "Cốt lõi Toán", muc: [
  { id: "c1", loai: "chon", cau: "Câu một?", luaChon: ["Một", "Hai", "Ba"] },
  { id: "c2", loai: "chon", cau: "Câu hai?", luaChon: ["Bốn", "Năm", "Sáu"] },
  { id: "c3", loai: "dien", cau: "Câu ba: 2 + 2 = ___" },
  { id: "c4", loai: "chon", cau: "Câu bốn?", luaChon: ["Bảy", "Tám"] }] }] };
const da = { ma: MA, cau: {
  c1: { ...goc, loai: "chon", dung: 0, bloom: "Nhớ", giaiThich: "Vì một.", loaiCau: "moi", phieuGoc: "TOÁN TUẦN 1 PHIẾU 1", tuanGoc: 1, diemKT: ["TO04.1"] },
  c2: { ...goc, loai: "chon", dung: 2, bloom: "Vận dụng", giaiThich: "Vì sáu.", loaiCau: "moi", phieuGoc: "TOÁN TUẦN 1 PHIẾU 1", tuanGoc: 1, diemKT: ["TO04.1"] },
  c3: { ...goc, loai: "dien", dapAn: ["4"], bloom: "Hiểu", giaiThich: "Hai cộng hai.", loaiCau: "moi", phieuGoc: "TOÁN TUẦN 1 PHIẾU 2", tuanGoc: 1, diemKT: ["TO04.2"] },
  c4: { ...goc, loai: "chon", dung: 1, bloom: "Hiểu", giaiThich: "Vì tám.", loaiCau: "moi", phieuGoc: "TOÁN TUẦN 1 PHIẾU 2", tuanGoc: 1, diemKT: ["TO04.2"] } } };
const tam = fs.mkdtempSync(path.join(os.tmpdir(), "thu-cot-loi-"));
fs.writeFileSync(path.join(tam, MA + ".json"), JSON.stringify(de)); fs.writeFileSync(path.join(tam, MA + ".dapan.json"), JSON.stringify(da));
let ra = "";
try { ra = execFileSync(process.execPath, [path.join(KHO, "cong-cu/luyen-de/dang_de.mjs"), "--de", path.join(tam, MA + ".json"), "--thu"], { encoding: "utf8", stdio: "pipe" }); }
catch (e) { ra = "LỖI " + (e.stderr || e.message); }
fs.rmSync(tam, { recursive: true, force: true });
kiem(/loại tu_kiem, độ tin cậy 2, tuần 1\b/.test(ra) && !/10 câu/.test(ra), "đăng thành tu_kiem, độ tin cậy 2, tuần 1, không còn lời nhắc 10 câu", ra);
const tepSql = path.join(KHO, `supabase/.temp/dang-de-${MA}.sql`);
await db.exec(fs.readFileSync(tepSql, "utf8")); fs.rmSync(tepSql, { force: true });
const dong = (await q(`select loai, tuan, mo, dong, noi_dung->'xaoCau' xc, noi_dung->'xaoPhuongAn' xp from public.de_thi where ma=$1`, [MA]))[0];
kiem(dong.mo.toISOString() === "2026-12-18T01:00:00.000Z" && dong.dong.toISOString() === "2027-07-31T16:59:00.000Z", "mở 08:00 thứ Sáu 18/12/2026, đóng 23:59 31/07/2027", [dong.mo, dong.dong]);
kiem(dong.xc === true && dong.xp === true, "đề ghi xaoCau: true; xaoPhuongAn giữ theo tệp", dong);
kiem((await q(`select noi_dung->'cau'->'c1'->'diemKT' d from public.dap_an_de where ma_de=$1`, [MA]))[0].d?.[0] === "TO04.1", "đáp án giữ trường diemKT, phieuGoc, loaiCau", null);

// ---------- 2. Trước giờ mở ----------
console.log("2. Trước 08:00 thứ Sáu");
await q(`update public.de_thi set mo = now() + interval '1 hour' where ma=$1`, [MA]);   // không phụ thuộc ngày chạy bài thử
const r0 = await anon("ld_bat_dau", MA_A, MA, null);
kiem(/Chưa đến giờ/.test(r0.loi || ""), "chưa tới giờ mở thì chưa vào được", r0);
await q(`update public.de_thi set mo = now() - interval '1 hour' where ma=$1`, [MA]);

// ---------- 3. Làm lại nhiều lần ----------
console.log("3. Làm lại nhiều lần");
let v = await anon("ld_vao", MA_A, MA);
kiem(v.kq?.lamLai === true && v.kq?.khongBamGio === true && v.kq?.soLanDaNop === 0, "ld_vao: lamLai, không bấm giờ, chưa nộp lần nào", v);
let b = await anon("ld_bat_dau", MA_A, MA, null);
kiem(b.kq?.lan === 1 && b.kq?.de?.xaoCau === true && !/Vì một|"dung"|dapAn/.test(JSON.stringify(b.kq)), "lần 1 bắt đầu, đề không lộ đáp án", b);
// Lần 1 (số đo): c1 đúng, c2 sai, c3 đúng, c4 sai → 2/4. Phương án lưu theo số gốc (j trong tệp đề), dù trang đã đảo.
let n1 = await anon("ld_nop", MA_A, MA, JSON.stringify({ c1: 0, c2: 0, c3: "4", c4: 0 }), "[]");
kiem(n1.kq?.lan === 1 && n1.kq?.diemMay === 2 && n1.kq?.lamLai === true && n1.kq?.cacLan?.length === 1 && n1.kq?.xaoCau === true, "lần 1: 2/4, lamLai, cacLan 1 lần, xaoCau", n1);
kiem(n1.kq?.chiTiet?.c2?.dung === false && n1.kq?.chiTiet?.c2?.giaiThich === "Vì sáu." && n1.kq?.de, "nộp xong thấy đúng sai và lời giải ngay", n1.kq?.chiTiet);
const bai = async () => (await q(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hsA, MA]));
let bl = await bai();
kiem(bl.length === 1 && bl[0].loai === "tu_kiem" && +bl[0].diem === 2 && bl[0].so_lan === 1 && +bl[0].diem_tot_nhat === 2 && bl[0].cac_lan.length === 1, "bai_lam lần 1: diem 2 (số đo), so_lan 1, cac_lan 1", bl[0]);
const soCau = async () => (await q(`select count(*)::int n from public.cau_tra_loi where bai_lam_id=$1`, [bl[0].id]))[0].n;
kiem((await soCau()) === 4, "cau_tra_loi: 4 câu, đủ nhãn, chỉ lần đầu", null);
v = await anon("ld_vao", MA_A, MA);
kiem(v.kq?.soLanDaNop === 1 && v.kq?.daNop === true, "ld_vao sau lần 1: đã nộp 1 lần", v);
b = await anon("ld_bat_dau", MA_A, MA, null);
kiem(b.kq?.lan === 2 && !b.kq?.traLoi?.c1 && b.kq?.traLoi !== undefined, "bắt đầu lần 2: lượt mới, bài trắng", b.kq && { lan: b.kq.lan, traLoi: b.kq.traLoi });
const n2 = await anon("ld_nop", MA_A, MA, JSON.stringify({ c1: 0, c2: 2, c3: "4", c4: 1 }), "[]");
kiem(n2.kq?.lan === 2 && n2.kq?.diemMay === 4 && n2.kq?.cacLan?.length === 2 && n2.kq.cacLan[0].diem === 2 && n2.kq.cacLan[1].diem === 4, "lần 2: 4/4, bảng các lần đủ 2 lần", n2.kq?.cacLan);
await anon("ld_bat_dau", MA_A, MA, null);
const n3 = await anon("ld_nop", MA_A, MA, JSON.stringify({ c1: 1 }), "[]");
kiem(n3.kq?.lan === 3 && n3.kq?.diemMay === 0 && n3.kq?.cacLan?.length === 3, "lần 3: 0/4, bảng các lần đủ 3 lần", n3.kq?.cacLan);
bl = await bai();
kiem(bl.length === 1 && +bl[0].diem === 2 && bl[0].so_lan === 3 && +bl[0].diem_tot_nhat === 4, "bai_lam: diem giữ lần đầu (2), so_lan 3, diem_tot_nhat 4", bl[0] && { diem: bl[0].diem, so: bl[0].so_lan, tot: bl[0].diem_tot_nhat });
kiem(bl[0].cac_lan.length === 3 && bl[0].cac_lan.map((x) => x.diem).join() === "2,4,0" && bl[0].cac_lan[1].dungSai.c2 === true && bl[0].cac_lan[0].dungSai.c2 === false && bl[0].cac_lan.every((x) => x.luc > 0),
  "cac_lan ghi mọi lần: điểm, giờ nộp, đúng/sai từng câu", bl[0].cac_lan);
kiem((await soCau()) === 4, "cau_tra_loi không nhân lên khi làm lại", null);
const lt = await q(`select lan, diem::float d, dung_sai from public.luot_thi where ma_de=$1 and hoc_sinh_id=$2 order by lan`, [MA, hsA]);
kiem(lt.length === 3 && lt.map((x) => x.d).join() === "2,4,0", "luot_thi: ba dòng, mỗi lần một dòng", lt);
const kq = await anon("ld_ket_qua", MA_A, MA);
kiem(kq.kq?.lan === 3 && kq.kq?.cacLan?.length === 3 && kq.kq?.moLoiGiai == null, "ld_ket_qua: lần mới nhất, đủ các lần, không có cờ lời giải riêng Tầng 3", kq.kq && { lan: kq.kq.lan, moLoiGiai: kq.kq.moLoiGiai });
const nopLai = await anon("ld_nop", MA_A, MA, JSON.stringify({ c1: 0 }), "[]");
kiem(nopLai.kq?.lan === 3 && (await bai())[0].so_lan === 3, "bấm nộp lại khi chưa bắt đầu lần mới: không ghi thêm lần", nopLai.kq?.lan);
const ds = await anon("ld_danh_sach", MA_B);
kiem((ds.kq?.deThi || []).some((x) => x.ma === MA && x.loai === "tu_kiem"), "Bài của bạn liệt kê bài Cốt lõi đang mở", ds.kq?.deThi);
await db.exec("set role anon");
let khoa = null; try { await q(`select * from public.dap_an_de where ma_de=$1`, [MA]); } catch (e) { khoa = e.message; } finally { await db.exec("reset role"); }
kiem(!!khoa, "khách không đọc được bảng đáp án", khoa);

// ---------- 4. Đề khác không đổi ----------
console.log("4. Đề thường vẫn làm một lần; Tầng 3 vẫn làm lại như cũ");
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('de-thu-mot-lan', 'Đề thử', 'de', now() - interval '1 hour', now() + interval '1 day', $1)`,
  [{ phan: [{ ten: "P", phut: 30, muc: [{ id: "c1", loai: "chon", cau: "?", luaChon: ["A", "B"] }] }] }]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ('de-thu-mot-lan', $1)`, [{ cau: { c1: { ...goc, loai: "chon", dung: 0 } } }]);
await anon("ld_bat_dau", MA_A, "de-thu-mot-lan", null);
const d1 = await anon("ld_nop", MA_A, "de-thu-mot-lan", JSON.stringify({ c1: 0 }), "[]");
kiem(d1.kq?.lamLai === false && d1.kq?.cacLan === null && d1.kq?.xaoCau === false, "đề thường: lamLai false, không có bảng các lần", d1.kq && { lamLai: d1.kq.lamLai, cacLan: d1.kq.cacLan });
const d2 = await anon("ld_bat_dau", MA_A, "de-thu-mot-lan", null);
kiem(/đã nộp bài/.test(d2.loi || ""), "đề thường: không làm lại được", d2);
const blD = (await q(`select so_lan, cac_lan from public.bai_lam where ma_bai='de-thu-mot-lan'`))[0];
kiem(blD.so_lan === null && blD.cac_lan === null, "đề thường: bai_lam không ghi so_lan, cac_lan (như cũ)", blD);
await q(`insert into public.de_thi (ma, tieu_de, loai, tuan, mo, dong, noi_dung) values ('tang3-tuan-1-toan-9', 'Tầng 3 thử', 'tang3', 1, now() - interval '1 hour', now() + interval '200 days', $1)`,
  [{ phan: [{ ten: "P", phut: 30, muc: [{ id: "c1", loai: "chon", cau: "?", luaChon: ["A", "B"] }] }] }]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ('tang3-tuan-1-toan-9', $1)`, [{ cau: { c1: { ...goc, loai: "chon", dung: 0 } } }]);
await db.exec(`create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1 $$; update public.de_thi set tuan = tuan where loai = 'tang3';`);
let t3 = await anon("ld_bat_dau", MA_A, "tang3-tuan-1-toan-9", null);
let t3n = await anon("ld_nop", MA_A, "tang3-tuan-1-toan-9", JSON.stringify({ c1: 1 }), "[]");
await anon("ld_bat_dau", MA_A, "tang3-tuan-1-toan-9", null);
t3n = await anon("ld_nop", MA_A, "tang3-tuan-1-toan-9", JSON.stringify({ c1: 0 }), "[]");
kiem(!t3.loi && t3n.kq?.lan === 2 && t3n.kq?.lamLai === true && t3n.kq?.cacLan?.length === 2 && typeof t3n.kq?.moLoiGiai === "boolean", "Tầng 3: làm lại được, có bảng các lần và cờ lời giải như cũ", t3.loi || t3n);
const blT = (await q(`select so_lan, diem::float d, diem_tot_nhat::float t from public.bai_lam where ma_bai='tang3-tuan-1-toan-9'`))[0];
kiem(blT.so_lan === 2 && blT.d === 0 && blT.t === 1, "Tầng 3: bai_lam lần đầu 0, tốt nhất 1, so_lan 2 (như cũ)", blT);

// ---------- 5. Đóng ba bài Cốt lõi cũ ----------
console.log("5. Đóng ba bài cũ cot-loi-tuan-1..3 (migration 20261219210002)");
const dongCu = fs.readFileSync(path.join(mig, "20261219210002_dong_cot_loi_cu.sql"), "utf8");
const deCu = { khongBamGio: true, phan: [{ ten: "Phần B", phut: 100, muc: [{ id: "b1", loai: "chon", cau: "?", luaChon: ["A", "B"] }] }] };
for (const [n, ngay] of [[1, "2026-12-18"], [2, "2026-12-25"], [3, "2027-01-01"]]) {
  await q(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tu_kiem', 2, $3, $4::date + time '06:00' - interval '7 hours', $4::date + interval '3 days', $5)`,
    [`cot-loi-tuan-${n}`, `Tự kiểm CỐT LÕI tuần ${n}`, n, ngay, deCu]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [`cot-loi-tuan-${n}`, { cau: { b1: { ...goc, loai: "chon", dung: 0 } } }]);
}
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, lan, bat_dau) values ($1, 'cot-loi-tuan-2', 1, now())`, [hsA]);
let loiDong = null; try { await db.exec(dongCu); } catch (e) { loiDong = e.message; }
kiem(/1 lượt làm. Dừng/.test(loiDong || "") && (await q(`select count(*)::int n from public.de_thi where ma like 'cot-loi-tuan-_' and dong > now()`))[0].n === 3,
  "tuần 2 có lượt làm thì dừng, không đóng bài nào", loiDong);
await q(`delete from public.luot_thi where ma_de = 'cot-loi-tuan-2'`);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, lan, bat_dau) values ($1, 'cot-loi-tuan-1', 1, now())`, [hsA]);
await db.exec(dongCu);
kiem((await q(`select count(*)::int n from public.luot_thi where ma_de = 'cot-loi-tuan-1'`))[0].n === 1, "tuần 1 có lượt làm: vẫn đóng, lượt còn nguyên", null);
const cu = await q(`select ma, mo, dong, dong <= now() da_dong, mo < dong hop_le from public.de_thi where ma like 'cot-loi-tuan-_' order by ma`);
kiem(cu.length === 3 && cu.every((x) => x.da_dong && x.hop_le), "tuần 2, 3 chưa có lượt: ba bài đã đóng, giờ mở trước giờ đóng", cu);
kiem((await q(`select count(*)::int n from public.dap_an_de where ma_de like 'cot-loi-tuan-_'`))[0].n === 3, "không xoá: đề và đáp án còn đủ", null);
const ds2 = await anon("ld_danh_sach", MA_B);
kiem(!(ds2.kq?.deThi || []).some((x) => /^cot-loi-tuan-\d$/.test(x.ma)) && (ds2.kq?.deThi || []).some((x) => x.ma === MA), "Bài của bạn: không còn ba bài cũ, vẫn có bài mới", (ds2.kq?.deThi || []).map((x) => x.ma));
const cuVao = await anon("ld_bat_dau", MA_B, "cot-loi-tuan-1", null);
kiem(!!cuVao.loi, "bài cũ không vào làm được nữa", cuVao);
const truoc = cu.map((x) => x.dong.getTime()).join();
await db.exec(dongCu);
kiem((await q(`select ma, dong from public.de_thi where ma like 'cot-loi-tuan-_' order by ma`)).map((x) => x.dong.getTime()).join() === truoc, "chạy lại lệnh đóng: không đổi gì thêm", null);

console.log(`\nKết quả: ${dat} đạt, ${sai} sai`);
process.exit(sai ? 1 : 0);
