// Thử migration 20261220000001 (Cốt lõi lên hồ sơ, G2; một cách tính đề chặng 2, G6) trên PGlite.
// Chạy: node thu_ho_so_cot_loi.mjs <thư mục cong-tramtuduy>
// Một bạn có: Tầng 3 cũ (TO03, TO06 đã lên bậc), bài Cốt lõi Toán tuần 1 (TO01 3/3, TO02 1/3, câu ôn TO03 Vận dụng đúng, câu ôn TO04 sai,
// câu ôn TO06 Phân tích chắc đúng), làm lại lần 2 đúng hết TO02; bài Cốt lõi Tiếng Anh tuần 1 (TA01 2/3, chưa làm lại);
// bài tự kiểm cũ cot-loi-tuan-1 (TO05) không được tính; bài đề chặng 2 (thuc_chien). Một bạn khác chưa có bài Cốt lõi.
// Kiểm: khoá cũ không đổi cho bạn chưa có Cốt lõi; khối cotLoi đúng luật; xét bậc; cl_ho_so đúng quyền; công cụ đối chiếu khớp,
// bắt được chỗ lệch, và bản --ban-moi ra cùng số.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
process.env.DOI_CHIEU_CHI_NHAP = "1";   // chỉ nhập hàm của công cụ đối chiếu, không chạy đối chiếu trên kho thật
const { bieuThucBanMoi, SQL_GOC, doiChieu } = await import("../ho-so/doi-chieu.mjs");
const REPO = process.argv[2];
const MOI = "20261220000001_ho_so_cot_loi.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort().filter((f) => f < MOI)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
await db.exec(`delete from public.nhan_su; insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true);`);

const hs = async (ma_hs, ma) => { const id = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ($1,$2,'Thử','lop5') returning id`, [ma_hs, "Bạn " + ma_hs]))[0].id;
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [id, ma]); return id; };
const HS = await hs("THU-CL", "mathucotloi00000000000000001"), HS0 = await hs("THU-CL0", "mathucotloi00000000000000002");
const MA = "mathucotloi00000000000000001", MA0 = "mathucotloi00000000000000002";
// cau: [ma, chuDe, bloom, dung, loaiCau, chac]
const bai = async (hsId, loai, ma, ngay, tao, cau, them = {}) => {
  await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,$2,$3,'2026-12-01','2027-07-31','{"phan":[]}') on conflict do nothing`, [ma, "Bài " + ma, loai]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1,$2) on conflict do nothing`,
    [ma, { cau: Object.fromEntries(cau.map(([m, cd, bloom, , loaiCau]) => [m, { loai: "chon", dung: 0, diem: 1, nhom: "Toán", chuDe: cd, kyNang: "KN01", bloom, ...(loaiCau ? { loaiCau } : {}) }])) }]);
  const id = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, do_tin_cay, tao_luc, diem, diem_toi_da, so_lan, cac_lan)
    values ($1,$2,$3,$4,$5,2,$6,$7,$8,$9,$10) returning id`,
    [hsId, loai, ma, "Bài " + ma, ngay, tao, cau.filter((c) => c[3]).length, cau.length, them.soLan ?? null, them.cacLan ? JSON.stringify(them.cacLan) : null]))[0].id;
  for (const [m, cd, bloom, dung, , chac] of cau)
    await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da, chac) values ($1,$2,'Toán',$3,'KN01',$4,$5,$6,1,$7)`,
      [id, m, cd, bloom, dung, dung ? 1 : 0, chac ?? null]);
  return id;
};
const bac = async (id) => Object.fromEntries((await q(`select ma_chu_de, bac from public.ld_bac_chu_de where hoc_sinh_id=$1`, [id])).map((r) => [r.ma_chu_de, r.bac]));
const hoSo = async (ma) => { await db.exec("reset role; set role anon;"); const r = (await q(`select public.ld_ho_so($1) x`, [ma]))[0].x; await db.exec("reset role"); return r; };

// Bạn chưa có Cốt lõi: một bài Tầng 3. Bạn chính: Tầng 3 cũ để TO03 ở bậc Hiểu, TO06 ở bậc Vận dụng (ngày Nhớ 20/11).
const t0 = await bai(HS0, "tang3", "tang3-thu-0", "2026-12-14", "2026-12-14T03:00:00Z", [["c1", "TO01", "Hiểu", true], ["c2", "TO01", "Hiểu", false]]);
await q(`select noi_bo.ld_xet_bac($1)`, [t0]);
await bai(HS, "tang3", "tang3-thu-1", "2026-11-20", "2026-11-20T03:00:00Z", [["c1", "TO03", "Hiểu", true], ["c2", "TO03", "Hiểu", true], ["c3", "TO06", "Hiểu", true]]);
await q(`insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac, nho_luc, hieu_luc, van_dung_luc) values
  ($1,'TO03',2,'2026-11-20T03:00:00Z','2026-11-20T03:00:00Z',null), ($1,'TO06',3,'2026-11-20T03:00:00Z','2026-11-20T03:00:00Z','2026-11-27T03:00:00Z')
  on conflict (hoc_sinh_id, ma_chu_de) do update set bac = excluded.bac, nho_luc = excluded.nho_luc, hieu_luc = excluded.hieu_luc, van_dung_luc = excluded.van_dung_luc`, [HS]);
// Đề chặng 2 (G6): loại thuc_chien, đã có trước migration; giữ nguyên trong hồ sơ.
await bai(HS, "thuc_chien", "chang-2-de-thu", "2026-12-12", "2026-12-12T03:00:00Z", [["c1", "TO04", "Hiểu", true], ["c2", "TO04", "Hiểu", true], ["c3", "TO04", "Hiểu", true]]);
const cuHS0 = await hoSo(MA0), cuHS = await hoSo(MA);

console.log("1. Trước migration");
kiem(!("cotLoi" in cuHS), "bản cũ chưa có cotLoi", Object.keys(cuHS));
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));   // chạy lại vẫn an toàn

console.log("2. Bạn chưa có Cốt lõi: mọi khoá cũ y như bản 20261219000002");
const boGio = (o) => { const { capNhat, cotLoi, ...x } = o; return x; };
const h0 = await hoSo(MA0);
kiem(JSON.stringify(boGio(h0)) === JSON.stringify(boGio(cuHS0)), "khoá cũ cùng giá trị", null);
kiem(JSON.stringify(h0.cotLoi) === '{"go":0,"bai":[],"gan":0,"daGo":0,"vung":0}', "khối cotLoi rỗng", h0.cotLoi);
kiem(JSON.stringify(boGio(await hoSo(MA))) === JSON.stringify(boGio(cuHS)), "bạn chính trước khi làm Cốt lõi: khoá cũ không đổi (gồm đề chặng 2)", null);

console.log("3. Nộp bài Cốt lõi (lần đầu) và xét bậc");
const T1 = "2026-12-18";
const clToan = await bai(HS, "tu_kiem", "cot-loi-tuan-1-toan", T1, "2026-12-18T02:00:00Z", [
  ["c1", "TO01", "Nhớ", true], ["c2", "TO01", "Vận dụng", true], ["c3", "TO01", "Hiểu", true],
  ["c4", "TO02", "Nhớ", true], ["c5", "TO02", "Vận dụng", false], ["c6", "TO02", "Hiểu", false],
  ["c7", "TO03", "Vận dụng", true, "on"], ["c8", "TO04", "Hiểu", false, "on"], ["c9", "TO06", "Phân tích", true, "on", "chac"]]);
const clAnh = await bai(HS, "tu_kiem", "cot-loi-tuan-1-tieng-anh", T1, "2026-12-18T03:00:00Z", [
  ["a1", "TA01", "Nhớ", true], ["a2", "TA01", "Hiểu", true], ["a3", "TA01", "Vận dụng", false]]);
const clCu = await bai(HS, "tu_kiem", "cot-loi-tuan-1", T1, "2026-12-18T04:00:00Z", [["x1", "TO05", "Vận dụng", true]]);
for (const id of [clToan, clAnh, clCu]) await q(`select noi_bo.ld_xet_bac($1)`, [id]);
const b = await bac(HS);
kiem(b.TO01 === 1 && b.TO02 === 1 && b.TA01 === 1, "mã mới của tuần vào bậc Nhớ (quá nửa lên Hiểu chỉ cho Tầng 3)", b);
kiem(b.TO03 === 3, "câu ôn TO03 bloom Vận dụng đúng lần đầu, đang Hiểu, cách ngày Nhớ ≥ 7 ngày → Vận dụng", b);
kiem(b.TO06 === 3, "Cốt lõi không nâng Vận dụng cao (TO06 giữ bậc 3)", b);
kiem(!("TO05" in b), "bài tự kiểm cũ (mã không có môn) không xét bậc", b);

console.log("4. Làm lại lần 2 bài Toán (đúng hết TO02), khối cotLoi");
const lan = (n, luc, dungSai) => ({ lan: n, luc, diem: Object.values(dungSai).filter(Boolean).length, toiDa: 9, dungSai });
const L1 = { c1: true, c2: true, c3: true, c4: true, c5: false, c6: false, c7: true, c8: false, c9: true };
const L2 = { c1: true, c2: false, c3: true, c4: true, c5: true, c6: true, c7: true, c8: true, c9: true };
await q(`update public.bai_lam set so_lan = 2, diem_tot_nhat = 8, cac_lan = $2 where id = $1`, [clToan, JSON.stringify([lan(1, 1, L1), lan(2, 2, L2)])]);
await q(`update public.bai_lam set so_lan = 1, cac_lan = $2 where id = $1`, [clAnh, JSON.stringify([lan(1, 1, { a1: true, a2: true, a3: false })])]);
const h = await hoSo(MA), cl = h.cotLoi;
kiem(cl.bai.map((x) => x.ma).join() === "cot-loi-tuan-1-toan,cot-loi-tuan-1-tieng-anh", "hai bài Cốt lõi, Toán trước Tiếng Anh; bài cũ không tính", cl.bai.map((x) => x.ma));
const [bt, ba] = cl.bai;
kiem(bt.tuan === 1 && bt.mon === "toan" && bt.soLan === 2 && bt.dung === 6 && bt.tong === 9, "Toán: lần đầu 6 trên 9, 2 lần", bt);
kiem(JSON.stringify(bt.on) === "[2,3]", "Toán: câu ôn lần đầu 2 trên 3", bt.on);
kiem(bt.moi && bt.moi.dung === 8 && bt.moi.tong === 9, "Toán: lần mới nhất 8 trên 9", bt.moi);
kiem(bt.cacLan.map((l) => `${l.lan}:${l.dung}/${l.tong}`).join(" ") === "1:6/9 2:8/9", "Toán: dòng các lần làm: lần 1 6 trên 9, lần 2 8 trên 9", bt.cacLan);
kiem(bt.the.map((t) => `${t.cd} ${t.dung}/${t.tong} ${t.muc} ${t.daGo}`).join("; ") === "TO01 3/3 vung false; TO02 1/3 go true",
  "Toán: TO01 Vững (3/3); TO02 Chỗ cần gỡ (1/3) và Đã gỡ (lần 2 đúng hết); câu ôn không thành thẻ", bt.the);
kiem(ba.moi === null && ba.the.length === 1 && ba.the[0].muc === "gan" && !ba.the[0].daGo && JSON.stringify(ba.on) === "[0,0]", "Tiếng Anh: TA01 Gần vững (2/3), chưa làm lại", ba);
kiem(cl.vung === 1 && cl.gan === 1 && cl.go === 1 && cl.daGo === 1, "đếm thẻ: 1 Vững, 1 Gần vững, 1 Chỗ cần gỡ, 1 Đã gỡ", cl);
kiem(!/%|diem_tot_nhat|diemTotNhat/.test(JSON.stringify(cl)), "không %, không điểm cao nhất", null);

console.log("5. Bài Cốt lõi (lần đầu) vào kỹ năng, chủ đề, chỗ cần gỡ, bài gốc");
kiem(h.cdBai.TO02?.some((x) => x[2] === 1 && x[3] === 3), "từng chủ đề TO02: có lần Cốt lõi 1 trên 3", h.cdBai.TO02);
kiem(h.nghen.TO02?.loai === "kt" && h.nghen.TO02.dung === 1 && h.nghen.TO02.tong === 3, "chỗ cần gỡ TO02 theo lần đầu", h.nghen.TO02);
kiem(h.kyNang.KN01[1] === cuHS.kyNang.KN01[1] + 12, "kỹ năng KN01 thêm 12 câu Cốt lõi (lần đầu), không thêm bài cũ", [cuHS.kyNang.KN01, h.kyNang.KN01]);
kiem(h.baiGoc.some((x) => x.ma === "cot-loi-tuan-1-toan") && !h.baiGoc.some((x) => x.ma === "cot-loi-tuan-1"), "bài gốc có bài Cốt lõi mới, không có bài cũ", h.baiGoc.map((x) => x.ma));
kiem("TO02" in h.bac && h.bac.TO02 === 1, "bậc TO02 hiện trên hồ sơ", h.bac);
kiem(h.cdBai.TO04?.some((x) => x[2] === 3 && x[3] === 3), "G6: đề chặng 2 (thuc_chien) vẫn tính vào từng chủ đề", h.cdBai.TO04);

console.log("6. cl_ho_so cho trang cô và ba mẹ");
const la = async (email) => { await db.exec(`reset role; set request.jwt.claims = '${JSON.stringify({ email })}'; set role authenticated;`); };
const clHs = async (id) => { try { return { kq: (await q(`select public.cl_ho_so($1) x`, [id]))[0].x }; } catch (e) { return { loi: e.message }; } };
await la("trang@thu"); const co = await clHs(HS);
kiem(JSON.stringify(co.kq) === JSON.stringify(cl), "cô Trang: cùng khối với ld_ho_so.cotLoi", co);
await db.exec("reset role"); await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1), ('bame0@thu',$2)`, [HS, HS0]);
await la("bame@thu"); kiem(JSON.stringify((await clHs(HS)).kq) === JSON.stringify(cl), "ba mẹ của bạn: xem được", null);
await la("bame0@thu"); const khac = await clHs(HS); kiem(khac.kq === null, "ba mẹ nhà khác: không xem được (null)", khac);
await db.exec("reset role; set role anon;"); const an = await clHs(HS); kiem(!!an.loi, "khách (anon) không gọi được cl_ho_so", an);
await db.exec("reset role");
const lc = await (async () => { try { await db.exec("set role anon"); return (await q(`select noi_bo.cl_khoi($1) x`, [HS]))[0].x; } catch (e) { return "lỗi"; } finally { await db.exec("reset role"); } })();
kiem(lc === "lỗi", "khách không gọi thẳng noi_bo.cl_khoi", lc);

console.log("7. Công cụ đối chiếu");
const dong = async (id, ma) => {
  const r = (await q(`select hs.ma_hs, hs.ho_ten, ${SQL_GOC("hs.id")} as goc,
      (select coalesce(jsonb_object_agg(x.ma_chu_de, x.bac), '{}') from public.ld_bac_chu_de x where x.hoc_sinh_id = hs.id) as bac_goc
    from public.hoc_sinh hs where hs.id = $1`, [id]))[0];
  r.hoso = await hoSo(ma); await db.exec("set role anon"); r.dv = (await q(`select public.ld_dau_vao($1) x`, [ma]))[0].x; await db.exec("reset role");
  return r;
};
const r = await dong(HS, MA), dc = doiChieu(r);
kiem(dc.coCl && dc.lech.length === 0, "tính lại khớp hồ sơ: 0 chỗ lệch (cả khối Cốt lõi)", dc.lech);
const sai = JSON.parse(JSON.stringify(r)); sai.hoso.cotLoi.vung = 2; sai.hoso.cotLoi.bai[0].the[1].daGo = false; sai.hoso.cotLoi.bai[1].dung = 3; sai.hoso.cotLoi.bai[0].cacLan[1].dung = 9;
const lechSai = doiChieu(sai).lech;
kiem(lechSai.length === 3, "sửa giả 4 số Cốt lõi (2 cùng bài Toán): công cụ bắt đủ 3 chỗ lệch", lechSai.map((l) => l.cho));
const r0 = await dong(HS0, MA0); kiem(doiChieu(r0).lech.length === 0, "bạn chưa có Cốt lõi: khớp", doiChieu(r0).lech);
const cuR = { ...r, hoso: cuHS }; const dcCu = doiChieu({ ...cuR, goc: (await dong(HS, MA)).goc });
kiem(!dcCu.coCl && !dcCu.lech.some((l) => /Cốt lõi/.test(l.cho)), "hàm cũ (chưa có cotLoi): công cụ bỏ qua khối Cốt lõi, không báo lệch giả", dcCu.lech.filter((l) => /Cốt lõi/.test(l.cho)));
const bm = (await q(`select ${bieuThucBanMoi()} as hoso from (select * from public.hoc_sinh where id = $1) hs`, [HS]))[0].hoso;
const boSo = (o) => { const { capNhat, soLoi, ...x } = o; return x; };
kiem(JSON.stringify(boSo(bm)) === JSON.stringify(boSo(h)), "bản --ban-moi (không gọi hàm noi_bo) ra cùng hồ sơ", null);

console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
