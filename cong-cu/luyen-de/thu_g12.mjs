// Thử migration G12 (20261221000001, 000002 tuần 1, 000004 tuần 2) và G10 (20261221000003) trên PGlite: trang Tầng 3 cũ và mới, bốn kỹ năng phòng thi, điểm kiến thức.
// Chạy: node cong-cu/luyen-de/thu_g12.mjs   (từ gốc kho cong-tramtuduy)
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
import { SQL_PHONG_THI, soPhongThi } from "../ho-so/tinh-phong-thi.mjs";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOI = ["20261221000001_g12_phong_thi_diem_kt.sql", "20261221000002_diem_kt_tuan_1.sql", "20261221000003_g10_lam_lai_ho_so.sql", "20261221000004_diem_kt_tuan_2.sql", "20261221000006_diem_kt_tuan_3.sql"];
const db = new PGlite({ extensions: { pgcrypto } });
let hong = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { hong++; console.log("  HỎNG:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const anon = async (s, p = []) => { await db.exec("set role anon"); try { return (await db.query(s, p)).rows; } finally { await db.exec("reset role"); } };
const r1 = async (s, p) => (await anon(s, p))[0].r;

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort().filter((f) => f < MOI[0])) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));

// Học sinh thử cùng lớp (THU-…): Soi lại mở khi cả lớp nộp, hoặc ngay khi cả lớp đã nộp.
const HS = {};
for (const [ma, ten] of [["THU-A", "An"], ["THU-B", "Bình"], ["THU-C", "Chi"], ["THU-D", "Dũng"], ["THU-E", "Em"]]) {
  const id = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ($1,$2,'lop5') returning id`, [ma, ten]))[0].id;
  const m = ("g12" + ma.toLowerCase().replace("-", "") + "0".repeat(40)).slice(0, 28);
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)`, [id, m]);
  HS[ma] = { id, m };
}
// Đề Tầng 3 thử: một phần 2 phút, 3 câu (định mức 40 giây/câu), một đoạn đọc (không tính câu).
const DE = "tang3-thu-g12";
const deND = { phan: [{ phut: 2, muc: [{ id: "doc", loai: "doan" }, { id: "c1", loai: "chon", luaChon: ["a", "b", "c", "d"] },
  { id: "c2", loai: "chon", luaChon: ["a", "b", "c", "d"] }, { id: "c3", loai: "dien" }] }],
  diemKT: [{ ma: "TO01.1", ten: "Số hạng thứ n", trongTam: true, muc: "đủ" }, { ma: "TO01.2", ten: "Dãy giảm", trongTam: false, muc: "đủ" },
    { ma: "TO01.3", ten: "Đếm khoảng", trongTam: false, muc: "mỏng" }, { ma: "TO01.4", ten: "Chưa có câu", trongTam: true, muc: "hở" }] };
const daND = { cau: {
  c1: { loai: "chon", dung: 1, diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán", diemKT: ["TO01.1"] },
  c2: { loai: "chon", dung: 2, diem: 1, chuDe: "TO01", kyNang: "KN03", bloom: "Vận dụng", nhom: "Toán", diemKT: ["TO01.1", "TO01.2"] },
  c3: { loai: "dien", dapAn: ["12"], diem: 1, chuDe: "TO01", kyNang: "KN04", bloom: "Nhớ", nhom: "Toán", diemKT: ["TO01.3"] } } };
const taoDe = async (ma, loai, nd, da) => {
  await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,$1,$2, now() - interval '1 hour', now() + interval '30 days', $3)`, [ma, loai, nd]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1,$2)`, [ma, da]);
};
await taoDe(DE, "tang3", deND, daND);
// Đề tuần 1 giả (đúng mã và mã câu thật) để thử tệp 20261221000002; đáp án chưa có diemKT, như trên kho thật.
const T1 = "tang3-tuan-1-toan-1";
const t1Ids = ["t3c1", "t3c2", "t3c3", "t3c4", "t3c5", "t3c6", "t3c7"];
await taoDe(T1, "tang3", { phan: [{ phut: 12, muc: t1Ids.map((id) => ({ id, loai: "chon" })) }] },
  { cau: Object.fromEntries(t1Ids.map((id) => [id, { loai: "chon", dung: 0, diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán" }])) });

const t3 = {
  vao: (hs, de = DE) => r1(`select public.ld_t3_bat_dau($1,$2) r`, [HS[hs].m, de]),
  luu: (hs, cac, de = DE) => r1(`select public.ld_t3_luu($1,$2,$3::jsonb) r`, [HS[hs].m, de, JSON.stringify(cac)]),
  nop: (hs, cac, tuNop = false, de = DE) => r1(`select public.ld_t3_nop($1,$2,$3::jsonb,$4) r`, [HS[hs].m, de, JSON.stringify(cac), tuNop]),
};

console.log("1. Kho CHƯA áp G12, trang MỚI gửi khoá mới (trang lên trước migration): lưu, nộp bình thường");
await t3.vao("THU-E", T1);
await t3.luu("THU-E", { t3c1: { chon: 0, gach: [2], ghe: 1, doi: 0, quaDau: false, giay: 10 }, raSoat: 3 }, T1);
const kqE = await t3.nop("THU-E", { t3c2: { chon: 1, ghe: 2, doi: 1, quaDau: true }, raSoat: 5, conLai: 600 }, false, T1);
kiem(kqE.daNop === true, "kho cũ nhận khoá mới không lỗi, nộp được", kqE);
kiem((await q(`select count(*)::int n from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.ma_bai=$1`, [T1]))[0].n === 7, "bài tuần 1 nộp trước G12: đủ 7 câu", null);

console.log("2. Áp G12 + diemKT tuần 1");
for (const f of MOI) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of MOI) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));   // chạy lại lần hai không lỗi, không nhân đôi
const dmT1 = (await q(`select noi_dung->'diemKT' d from public.de_thi where ma=$1`, [T1]))[0].d;
kiem(Array.isArray(dmT1) && dmT1.length === 11 && dmT1[0].ma === "TO01.1", "de_thi tuần 1 có danh mục 11 điểm", dmT1 && dmT1.length);
const daT1 = (await q(`select noi_dung d from public.dap_an_de where ma_de=$1`, [T1]))[0].d;
kiem(Object.values(daT1.cau).every((c) => Array.isArray(c.diemKT) && c.diemKT.length && c.dung === 0 && c.loai === "chon"), "đáp án tuần 1: mọi câu có diemKT, đáp án giữ nguyên", daT1.cau.t3c1);
const ktE = await q(`select c.ma_cau, c.ma_diem_kt from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.ma_bai=$1 order by 1`, [T1]);
kiem(ktE.every((x) => x.ma_diem_kt && x.ma_diem_kt.length) && JSON.stringify(ktE.find((x) => x.ma_cau === "t3c1").ma_diem_kt) === JSON.stringify(["TO01.1", "TO01.3"]),
  "bài đã nộp trước: ma_diem_kt điền ngược đủ 7 câu (t3c1 = TO01.1, TO01.3)", ktE);
const thuNhan = await q(`select count(*)::int n from public.de_thi where noi_dung ? 'diemKT'`);
kiem(thuNhan[0].n === 2, "chỉ hai đề có danh mục (đề thử + tuần 1 giả); đề khác không đụng", thuNhan);

console.log("3. Trang CŨ trên kho mới (không gửi ghe, doi, quaDau, raSoat): lưu, nộp như cũ");
await t3.vao("THU-D");
await t3.luu("THU-D", { c1: { chon: 0, gach: [3], giay: 20 } });
const kqD = await t3.nop("THU-D", { c2: { chon: 2, chac: "chac", giay: 30 }, c3: { dien: "12", giay: 10 } });
kiem(kqD.daNop === true, "trang cũ nộp được", kqD);
const lD = (await q(`select ra_soat, con_lai from public.luot_thi l where l.hoc_sinh_id=$1`, [HS["THU-D"].id]))[0];
kiem(lD.ra_soat === null && lD.con_lai === null, "trang cũ: ra_soat, con_lai để trống", lD);
const cD = await q(`select ma_cau, ghe, doi, lan_dau_qua from public.ld_cau_lam x join public.luot_thi l on l.id=x.luot_thi_id where l.hoc_sinh_id=$1`, [HS["THU-D"].id]);
kiem(cD.every((x) => x.ghe === 0 && x.doi === 0 && x.lan_dau_qua === false), "trang cũ: ghe 0, doi 0, lan_dau_qua false", cD);

console.log("4. Trang MỚI, kịch bản An: bỏ qua câu 1 rồi quay lại, đổi đáp án câu 2, gạch đúng phương án sai, rà soát 25 giây");
await t3.vao("THU-A");
await t3.luu("THU-A", { c1: { chon: null, ghe: 1, doi: 0, quaDau: true, giay: 5 } });
await t3.luu("THU-A", { c2: { chon: 0, gach: [3], ghe: 1, doi: 0, quaDau: false, giay: 20 } });
await t3.luu("THU-A", { c2: { chon: 2, gach: [3], ghe: 1, doi: 1, quaDau: false, giay: 30 } });
// gói cũ đến trễ: ghe, doi nhỏ hơn, quaDau false → không kéo lùi
await t3.luu("THU-A", { c1: { chon: null, ghe: 0, doi: 0, quaDau: false, giay: 3 } });
const giua = await t3.vao("THU-A");
kiem(giua.cau.c1.ghe === 1 && giua.cau.c1.quaDau === true && giua.cau.c2.doi === 1 && giua.cau.c2.ghe === 1,
  "ld_t3_bat_dau giữa lượt trả lại ghe, doi, quaDau; gói đến trễ không kéo lùi", giua.cau);
const kqA = await t3.nop("THU-A", { c1: { chon: 1, chac: "chac", ghe: 2, doi: 0, quaDau: true, giay: 30 }, c3: { dien: "12", ghe: 1, giay: 20 }, raSoat: 25, conLai: 30 });
kiem(kqA.daNop === true, "nộp được", null);
const lA = (await q(`select ra_soat, con_lai, jsonb_typeof(su_kien) sk from public.luot_thi where hoc_sinh_id=$1`, [HS["THU-A"].id]))[0];
kiem(lA.ra_soat === 25 && lA.con_lai === 30 && lA.sk === "array", "ra_soat 25, con_lai 30; su_kien vẫn là mảng (trang cô không hỏng)", lA);
const ktA = await q(`select ma_cau, ma_diem_kt from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.hoc_sinh_id=$1 order by 1`, [HS["THU-A"].id]);
kiem(JSON.stringify(ktA.map((x) => x.ma_diem_kt)) === JSON.stringify([["TO01.1"], ["TO01.1", "TO01.2"], ["TO01.3"]]), "cau_tra_loi.ma_diem_kt đủ mã từng câu", ktA);

console.log("5. Kịch bản Bình: gạch nhầm đáp án đúng, câu 1 quá giờ, câu 3 bỏ trống, hết giờ tự nộp");
await t3.vao("THU-B");
await t3.luu("THU-B", { c1: { chon: 0, gach: [1, 3], ghe: 1, doi: 0, quaDau: false, giay: 150 } });
await t3.nop("THU-B", { c2: { chon: 2, chac: "hoi", ghe: 1, giay: 30 }, conLai: 0 }, true);

console.log("6. Kịch bản Chi: làm thẳng một mạch, đúng hết, không đánh dấu; Dũng làm lại (trang cũ, đã nộp ở bước 3)");
await t3.vao("THU-C");
await t3.nop("THU-C", { c1: { chon: 1, ghe: 1, giay: 20 }, c2: { chon: 2, ghe: 1, giay: 20 }, c3: { dien: "12", ghe: 1, giay: 20 }, raSoat: 10, conLai: 50 });

const knLuot = async (hs) => (await q(`select noi_bo.ld_kn_luot(l.id) k from public.luot_thi l where l.hoc_sinh_id=$1 and l.ma_de=$2 and l.lan=1`, [HS[hs].id, DE]))[0].k;
const kA = await knLuot("THU-A"), kB = await knLuot("THU-B"), kC = await knLuot("THU-C"), kD = await knLuot("THU-D");
kiem(kA.KN06 === true && kA.KN07 === true && kA.KN08 === true && JSON.stringify(kA.KN03) === "[1,1]", "An: KN06, KN07, KN08 đạt; KN03 1 trên 1", kA);
kiem(kB.KN06 === false && kB.KN07 === null && kB.KN08 === false && JSON.stringify(kB.KN03) === "[0,1]", "Bình: KN06 chưa đạt, KN07 không tính (tự nộp), KN08 chưa đạt, KN03 0 trên 1", kB);
kiem(kC.KN06 === true && kC.KN07 === false && kC.KN08 === null && kC.khongCan === true && JSON.stringify(kC.KN03) === "[0,0]", "Chi: KN08 'không cần', KN07 chưa đạt (rà 10 giây)", kC);
kiem(kD.KN06 === null && kD.KN07 === null && kD.KN08 === null && JSON.stringify(kD.KN03) === "[1,1]", "Dũng (trang cũ): chỉ KN03 tính (gạch phương án sai)", kD);

console.log("7. Hồ sơ theo điểm kiến thức (lần 1)");
const hsd = async (hs) => r1(`select public.ld_ho_so_diem($1) r`, [HS[hs].m]);
const diem = (h, ma = DE) => Object.fromEntries(h.diemKT.find((x) => x.ma === ma).diem.map((d) => [d.ma, d]));
let hB = await hsd("THU-B"), dB = diem(hB);
kiem(dB["TO01.1"].tt === "dang" && dB["TO01.2"].tt === "nam" && dB["TO01.3"].tt === "can" && !dB["TO01.4"], "Bình: TO01.1 Đang nắm, TO01.2 Đã nắm, TO01.3 Cần gỡ, TO01.4 (hở) không hiện", dB);
const bB = hB.diemKT.find((x) => x.ma === DE);
kiem(bB.nam === 1 && bB.tong === 3, "Bình: 1 trên 3 điểm Đã nắm", bB);
kiem(JSON.stringify(hB.phongThi) === JSON.stringify({ KN03: [0, 1], KN06: [0, 1], KN08: [0, 1] }), "Bình: khối phongThi đúng", hB.phongThi);
const dDg = diem(await hsd("THU-D"));
kiem(dDg["TO01.1"].tt === "nam", "Dũng: TO01.1 trọng tâm 2 câu, sai câu 1 nhưng đúng câu Vận dụng chọn Chắc → Đã nắm", dDg["TO01.1"]);
const dA = diem(await hsd("THU-A"));
kiem(Object.values(dA).every((d) => d.tt === "nam" && d.go === null), "An: đúng hết, mọi điểm Đã nắm", dA);

console.log("8. Điểm đã gỡ: Bình làm lại Tầng 3 (lần 2) đúng câu 3; Cốt lõi đúng câu TO01.1");
await q(`update public.de_thi set lop_dong = now() - interval '1 minute' where ma=$1`, [DE]);   // hết giờ lớp: Soi lại mở
await t3.vao("THU-B");
await t3.nop("THU-B", { c1: { chon: 0, ghe: 1 }, c2: { chon: 2, ghe: 1 }, c3: { dien: "12", ghe: 1 }, raSoat: 30, conLai: 10 });
dB = diem(await hsd("THU-B"));
kiem(dB["TO01.3"].tt === "can" && dB["TO01.3"].go && dB["TO01.3"].go.lan === 2 && dB["TO01.3"].go.ma === DE, "TO01.3 vẫn Cần gỡ ở số đo lần 1, có dấu Đã gỡ (lần 2)", dB["TO01.3"]);
kiem(dB["TO01.1"].go === null, "TO01.1: lần 2 vẫn sai câu 1, chỉ đúng lại câu 2 (đã đúng từ lần 1) → chưa gỡ", dB["TO01.1"]);
const CL = "cot-loi-tuan-1-toan";
await taoDe(CL, "tu_kiem", { phan: [{ phut: 30, muc: [{ id: "k1", loai: "chon" }, { id: "k2", loai: "chon" }] }] },
  { cau: { k1: { loai: "chon", dung: 0, diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán", diemKT: ["TO01.1"] },
           k2: { loai: "chon", dung: 0, diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán", diemKT: ["TO01.9"] } } });
await anon(`select public.ld_bat_dau($1,$2,null)`, [HS["THU-B"].m, CL]);
await anon(`select public.ld_nop($1,$2,$3::jsonb)`, [HS["THU-B"].m, CL, JSON.stringify({ k1: "0", k2: "1" })]);
dB = diem(await hsd("THU-B"));
kiem(dB["TO01.1"].go && dB["TO01.1"].go.ma === CL && dB["TO01.1"].tt === "dang", "TO01.1 Đã gỡ qua Cốt lõi; trạng thái lần 1 giữ Đang nắm", dB["TO01.1"]);
const ktCL = await q(`select ma_cau, ma_diem_kt from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.ma_bai=$1 order by 1`, [CL]);
kiem(JSON.stringify(ktCL.map((x) => x.ma_diem_kt)) === JSON.stringify([["TO01.1"], ["TO01.9"]]), "Cốt lõi (tu_kiem): ma_diem_kt cũng ghi qua trigger", ktCL);
const tu = (await q(`select noi_dung->'cau'->'c1'->'dung' d from public.dap_an_de where ma_de=$1`, [DE]))[0].d;
kiem(tu === 1, "đáp án đề không bị đổi", tu);

console.log("9. Tuần 1: bài Em (nộp trước G12) có trạng thái điểm theo danh mục tuần 1");
const hE = await hsd("THU-E"), bE = hE.diemKT.find((x) => x.ma === T1);
kiem(bE && bE.tong > 0 && bE.diem.every((d) => d.ten && d.ten !== d.ma), "THU-E: điểm tuần 1 có tên từ danh mục", bE && bE.diem.slice(0, 2));
kiem(JSON.stringify(hE.phongThi) === JSON.stringify({ KN03: [1, 1] }), "THU-E (nộp lúc kho chưa có cột): chỉ KN03 (gạch phương án sai)", hE.phongThi);

console.log("10. Quyền: anon gọi được ld_ho_so_diem, không gọi được hàm noi_bo mới; mã sai bị chặn");
let e = null; try { await anon(`select noi_bo.ld_diem_kt($1)`, [HS["THU-A"].id]); } catch (x) { e = x.message; }
kiem(!!e, "anon không gọi được noi_bo.ld_diem_kt", e);
e = null; try { await anon(`select public.ld_ho_so_diem('sai-ma-0000000000000000000000')`); } catch (x) { e = x.message; }
kiem(!!e, "mã sai bị chặn", e);

console.log("12. G10: Tầng 3 làm lại, Mốc trong giờ thi và luyện thêm");
const cB = (await hsd("THU-B")).cacLan[DE];
kiem(cB && cB.soDo.lan === 1 && cB.soDo.dung === 1 && cB.soDo.tong === 3 && cB.ganNhat.lan === 2 && cB.ganNhat.dung === 2 && cB.luyenThem === 1,
  "Bình Tầng 3: lần đầu 1 trên 3 (số đo), lần 2: 2 trên 3 (luyện thêm)", cB);
kiem(!(await hsd("THU-A")).cacLan[DE], "An chưa làm lại: không có dòng các lần", null);
const MOC = "moc-1";
await taoDe(MOC, "moc", { phan: [{ phut: 90, muc: [{ id: "m1", loai: "chon" }, { id: "m2", loai: "dien" }, { id: "m3", loai: "viet" }] }] },
  { cau: { m1: { loai: "chon", dung: 0, diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán" },
           m2: { loai: "dien", dapAn: ["5"], diem: 1, chuDe: "TO01", kyNang: "KN01", bloom: "Hiểu", nhom: "Toán" },
           m3: { loai: "viet", chapNhan: ["Câu mẫu."], diem: 1, chuDe: "TO01", kyNang: "KN05", bloom: "Hiểu", nhom: "Tiếng Việt" } } });
await anon(`select public.ld_bat_dau($1,$2,null)`, [HS["THU-A"].m, MOC]);
await anon(`select public.ld_nop($1,$2,$3::jsonb)`, [HS["THU-A"].m, MOC, JSON.stringify({ m1: "1", m2: "5", m3: "Bài viết của An." })]);
kiem((await r1(`select public.ld_moc($1) r`, [HS["THU-A"].m])).length === 0, "Mốc chưa hết giờ thi: chưa hiện", null);
// S3 mở làm lại: giờ thi thật giữ ở lop_mo, lop_dong; dong dời tới 31/07/2027 (giả lập: giờ thi vừa hết).
await q(`update public.de_thi set lop_mo = mo, lop_dong = now(), dong = '2027-07-31 23:59:00+07' where ma=$1`, [MOC]);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, lan, bat_dau) values ($1,$2,2,now())`, [HS["THU-A"].id, MOC]);
await anon(`select public.ld_nop($1,$2,$3::jsonb)`, [HS["THU-A"].m, MOC, JSON.stringify({ m1: "0", m2: "5", m3: "" })]);
await anon(`select public.ld_bat_dau($1,$2,null)`, [HS["THU-C"].m, MOC]);
await anon(`select public.ld_nop($1,$2,$3::jsonb)`, [HS["THU-C"].m, MOC, JSON.stringify({ m1: "0", m2: "4" })]);
const mA = (await r1(`select public.ld_moc($1) r`, [HS["THU-A"].m]))[0];
kiem(mA && mA.chinhThuc === true && mA.luyenThem.length === 1 && mA.luyenThem[0].lan === 2
  && JSON.stringify(mA.luyenThem[0].mon) === JSON.stringify([{ mon: "Toán", dung: 2, tong: 2 }]),
  "An Mốc: hiện sau giờ thi dù đề mở tới 31/07/2027; lần thi chính thức; luyện thêm lần 2: Toán 2 trên 2 (câu máy chấm)", mA);
const mToan = mA && mA.mon.find((x) => x.mon === "Toán");
kiem(mToan && mToan.dung === 1 && mToan.tong === 2, "An Mốc: số đo cũ giữ nguyên (lần 1, Toán 1 trên 2)", mA && mA.mon);
const cu = (await q(`select public.ld_moc($1) r`, [HS["THU-A"].m]))[0].r[0];
kiem(cu && "phanViet" in cu && "choCham" in cu, "ld_moc giữ đủ khoá của bản 20261216000001 (choCham, mon, phanViet)", cu && Object.keys(cu));
const caA = (await hsd("THU-A")).cacLan[MOC];
kiem(caA && caA.soDo.lan === 1 && caA.soDo.dung === 1 && caA.soDo.tong === 2 && caA.ganNhat.lan === 2 && caA.ganNhat.dung === 2, "An cacLan Mốc: lần đầu 1 trên 2, lần 2: 2 trên 2", caA);
const mC = (await r1(`select public.ld_moc($1) r`, [HS["THU-C"].m]))[0];
const caC = (await hsd("THU-C")).cacLan[MOC];
// Trước S3 957742a: lượt sau giờ là lan 1 (có bai_lam, thẻ Mốc ghi chinhThuc false). Từ 957742a: bắt đầu từ lan 2, không tạo
// bai_lam, nên ld_moc không có thẻ; hồ sơ (cacLan) vẫn ghi: không có số đo, lần ấy là luyện thêm.
kiem((!mC || mC.chinhThuc === false) && caC && caC.soDo === null && caC.luyenThem === 1 && [1, 2].includes(caC.ganNhat.lan),
  "Chi làm Mốc sau giờ thi: không có số đo chính thức, lần ấy ghi luyện thêm", { mC, caC });

console.log("13. Tuần 2: đề đăng SAU migration, kèm diemKT trong tệp đề; chạy lại 000004 đặt dấu nhẹ tay DL02.1");
{
  // Tệp đề thật tuần 2: biến môi trường THU_DE_TUAN_2 (thư mục chứa tang3-tuan-2-dia-ly-1.json), không có thì tìm trong thư mục dự án
  // phía trên kho mã (cong-tramtuduy hoặc cong-tramtuduy-nhanh/<nhánh>); không thấy thì bỏ qua mục này và báo.
  const GOC = [process.env.THU_DE_TUAN_2, ...["..", "../..", "../../.."].map((x) => path.join(KHO, x, "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN DE HOC SINH/do-phu-tang3/soan-lai/tuan-2"))]
    .find((x) => x && fs.existsSync(path.join(x, "tang3-tuan-2-dia-ly-1.json")));
  if (!GOC) console.log("  BỎ QUA mục 13: không thấy tệp đề tuần 2 (đặt THU_DE_TUAN_2=<thư mục soan-lai/tuan-2>).");
  else {
  const T2 = "tang3-tuan-2-dia-ly-1";
  const nd = JSON.parse(fs.readFileSync(path.join(GOC, T2 + ".json"), "utf8")), da = JSON.parse(fs.readFileSync(path.join(GOC, T2 + ".dapan.json"), "utf8"));
  delete nd.ma; delete nd.tieuDe; delete nd.dongDe; delete da.ma;
  // Kho còn bản đề cũ (trên kho thật 14/12: khác bản soạn lại ở hầu hết các câu): 000004 không gắn gì.
  const cu2 = JSON.parse(JSON.stringify(da.cau)); for (const c of Object.values(cu2)) { delete c.diemKT; if ("dung" in c) c.dung = 9; }
  await taoDe(T2, "tang3", { phan: [] }, { cau: cu2 });
  await db.exec(fs.readFileSync(path.join(mig, "20261221000004_diem_kt_tuan_2.sql"), "utf8"));
  const cu2Sau = (await q(`select d.noi_dung ? 'diemKT' co, (select count(*)::int from jsonb_each(a.noi_dung->'cau') t where t.value ? 'diemKT') n
    from public.de_thi d join public.dap_an_de a on a.ma_de = d.ma where d.ma = $1`, [T2]))[0];
  kiem(!cu2Sau.co && cu2Sau.n === 0, "kho còn đề tuần 2 cũ: 000004 không gắn điểm nào, không đặt nheTay", cu2Sau);
  // Đăng bản mới (giả lập tệp chưa mang diemKT ở đáp án, chưa có nheTay ở đề).
  const daKhong = JSON.parse(JSON.stringify(da)); for (const c of Object.values(daKhong.cau)) delete c.diemKT;
  await q(`update public.de_thi set noi_dung = $2 where ma = $1`, [T2, nd]);
  await q(`update public.dap_an_de set noi_dung = $2 where ma_de = $1`, [T2, daKhong]);
  kiem(nd.diemKT.filter((x) => x.nheTay).map((x) => x.ma).join() === "DL02.1", "tệp đề tuần 2 (nguồn) đã mang dấu nhẹ tay DL02.1", nd.diemKT);
  // Giả lập đề đăng từ tệp cũ chưa có dấu (dang_de ghi đè): migration 000004 phải đặt lại.
  for (const x of nd.diemKT) delete x.nheTay;
  await taoDe("tang3-tuan-2-toan-1", "tang3", { phan: [] }, { cau: {} });   // đề rỗng: không được biến noi_dung thành NULL
  await db.exec(fs.readFileSync(path.join(mig, "20261221000004_diem_kt_tuan_2.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(mig, "20261221000004_diem_kt_tuan_2.sql"), "utf8"));
  const rong = (await q(`select a.noi_dung da, d.noi_dung nd from public.dap_an_de a join public.de_thi d on d.ma = a.ma_de where a.ma_de = 'tang3-tuan-2-toan-1'`))[0];
  kiem(rong.da && JSON.stringify(rong.da.cau) === "{}" && rong.nd && Array.isArray(rong.nd.phan), "đề rỗng: đáp án, đề không thành NULL", rong);
  const dm2 = (await q(`select noi_dung->'diemKT' d from public.de_thi where ma=$1`, [T2]))[0].d;
  kiem(dm2.length === 6 && dm2.filter((x) => x.nheTay).map((x) => x.ma).join() === "DL02.1", "000004 chạy hai lần: danh mục giữ 6 điểm, chỉ DL02.1 có nheTay", dm2);
  const da2 = (await q(`select noi_dung d from public.dap_an_de where ma_de = $1`, [T2]))[0].d;
  kiem(Object.entries(da.cau).every(([k, c]) => JSON.stringify(da2.cau[k].diemKT) === JSON.stringify(c.diemKT)), "sau khi đăng bản mới: mã điểm từng câu đúng như tệp soạn lại", null);
  await t3.vao("THU-D", T2);
  await t3.nop("THU-D", { t1: { chon: 1 }, t2: { dien: "280" }, t3: { chon: 0 }, t4: { chon: 0 }, t5: { chon: 1 }, t6: { chon: 0 }, t7: { chon: 0 }, t8: { chon: 1 } }, false, T2);
  const b2 = (await hsd("THU-D")).diemKT.find((x) => x.ma === T2);
  const tt = b2 && Object.fromEntries(b2.diem.map((d) => [d.ma, d.tt]));
  kiem(tt && tt["DL02.1"] === "dang" && b2.diem.find((d) => d.ma === "DL02.1").nheTay === true && tt["DL02.2"] === "can" && tt["DL01.3"] === "dang",
    "Dũng sai cả t5, t6: DL02.1 (nhẹ tay) là Đang nắm, không vào Cần gỡ; DL02.2 sai hết vẫn Cần gỡ", tt);
  }
}

console.log("14. Tuần 3 (đề soạn lại giữ mã, đổi câu): 000006 chạy trước lần đăng bản mới thì không gắn; sau khi đăng thì gắn");
{
  const G3 = [process.env.THU_DE_TUAN_3, ...["..", "../..", "../../.."].map((x) => path.join(KHO, x, "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN DE HOC SINH/do-phu-tang3/soan-lai/tuan-3"))]
    .find((x) => x && fs.existsSync(path.join(x, "tang3-tuan-3-toan-2.dapan.json")));
  if (!G3) console.log("  BỎ QUA mục 14: không thấy tệp đề tuần 3 (đặt THU_DE_TUAN_3=<thư mục soan-lai/tuan-3>).");
  else {
    const T3 = "tang3-tuan-3-toan-2", M6 = fs.readFileSync(path.join(mig, "20261221000006_diem_kt_tuan_3.sql"), "utf8");
    const moi = JSON.parse(fs.readFileSync(path.join(G3, T3 + ".dapan.json"), "utf8")), moiDe = JSON.parse(fs.readFileSync(path.join(G3, T3 + ".json"), "utf8"));
    // Bản cũ trên kho: thêm câu t3c10, đáp án câu đầu khác.
    const cu = JSON.parse(JSON.stringify(moi.cau)); for (const c of Object.values(cu)) delete c.diemKT;
    cu.t3c10 = { loai: "chon", dung: 0, diem: 1 }; const k0 = Object.keys(moi.cau)[0]; cu[k0] = { ...cu[k0], dung: 99, dapAn: ["sai"] };
    await taoDe(T3, "tang3", { phan: [] }, { cau: cu });
    await db.exec(M6);
    const sau1 = (await q(`select d.noi_dung ? 'diemKT' co, (select count(*)::int from jsonb_each(a.noi_dung->'cau') t where t.value ? 'diemKT') n
      from public.de_thi d join public.dap_an_de a on a.ma_de = d.ma where d.ma = $1`, [T3]))[0];
    kiem(!sau1.co && sau1.n === 0, "trước lần đăng bản mới (đề cũ 10 câu): không gắn điểm nào", sau1);
    // Đăng bản mới từ tệp chưa mang diemKT (giả lập), rồi chạy lại 000006.
    const moiKhong = JSON.parse(JSON.stringify(moi.cau)); for (const c of Object.values(moiKhong)) delete c.diemKT;
    const deKhong = { ...moiDe }; delete deKhong.diemKT; delete deKhong.ma; delete deKhong.tieuDe; delete deKhong.dongDe;
    await q(`update public.de_thi set noi_dung = $2 where ma = $1`, [T3, deKhong]);
    await q(`update public.dap_an_de set noi_dung = $2 where ma_de = $1`, [T3, { cau: moiKhong }]);
    await db.exec(M6); await db.exec(M6);
    const sau2 = (await q(`select jsonb_array_length(d.noi_dung->'diemKT') dm, (select count(*)::int from jsonb_each(a.noi_dung->'cau') t where t.value ? 'diemKT') n,
      (select count(*)::int from jsonb_each(a.noi_dung->'cau')) tong from public.de_thi d join public.dap_an_de a on a.ma_de = d.ma where d.ma = $1`, [T3]))[0];
    kiem(sau2.dm === moiDe.diemKT.length && sau2.n === sau2.tong && sau2.tong === 9, "sau khi đăng bản mới (9 câu): gắn đủ danh mục và mọi câu", sau2);
    const daMoi = (await q(`select noi_dung d from public.dap_an_de where ma_de = $1`, [T3]))[0].d;
    kiem(Object.entries(moi.cau).every(([k, c]) => JSON.stringify(daMoi.cau[k].diemKT) === JSON.stringify(c.diemKT) && daMoi.cau[k].dung === c.dung),
      "mã điểm từng câu đúng như tệp soạn lại; đáp án giữ nguyên", null);
  }
}

console.log("11. Công cụ đối chiếu (tinh-phong-thi.mjs) tính lại từ bảng gốc: khớp hàm; cố tình làm lệch thì bắt được");
for (const ma of Object.keys(HS)) {
  const goc = (await q(`select ${SQL_PHONG_THI("$1::uuid")} g`, [HS[ma].id]))[0].g;
  const web = await hsd(ma);
  const lech = soPhongThi(web, goc);
  kiem(lech.length === 0, `${ma}: đối chiếu khớp (${Object.keys(web.phongThi).length} kỹ năng, ${web.diemKT.length} phiếu)`, lech);
}
{
  const goc = (await q(`select ${SQL_PHONG_THI("$1::uuid")} g`, [HS["THU-B"].id]))[0].g;
  const web = JSON.parse(JSON.stringify(await hsd("THU-B")));
  web.phongThi.KN06 = [1, 1]; web.diemKT[0].diem[0].tt = "nam"; web.diemKT[0].diem[2].go = null; web.cacLan[DE].ganNhat.dung = 3;
  const lech = soPhongThi(web, goc);
  kiem(lech.length === 3 && /KN06/.test(lech[0].cho) && /TO01/.test(lech[1].web) && /Các lần làm/.test(lech[2].cho), "bắt được 3 chỗ cố tình làm lệch (KN06; trạng thái và dấu gỡ; lần gần nhất)", lech);
}

console.log(`\n${hong ? "CÓ " + hong + " CHỖ HỎNG" : "ĐẠT HẾT"}: ${dat} đạt, ${hong} hỏng`);
process.exitCode = hong ? 1 : 0;
