// Thử migration 20261219000002 (hồ sơ đọc Sổ kỹ năng viết, G9) trên PGlite, nối tiếp thu_ky_nang_viet.mjs.
// Chạy: node thu_ho_so_ky_nang_viet.mjs <thư mục cong-tramtuduy>
// Năm bài viết của một bạn: bài 1 có lần chấm và lần đọc lại, bài 2 nộp muộn và cô tự gõ nhận xét, bài 3 chấm thường,
// bài 4 đã chấm chưa duyệt, bài 5 nộp chưa chấm. Kiểm: khoá cũ không đổi, hai khối mới đúng luật, công cụ đối chiếu
// tính lại khớp và bắt được chỗ lệch, bản --ban-moi của công cụ chạy được trên migration mới; hàm kv_kip_gio đúng quyền.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
import { SQL_VIET, tinhViet, soViet } from "../ho-so/tinh-viet.mjs";
process.env.DOI_CHIEU_CHI_NHAP = "1";   // chỉ nhập hàm của công cụ đối chiếu, không chạy đối chiếu trên kho thật
const { bieuThucBanMoi } = await import("../ho-so/doi-chieu.mjs");
const REPO = process.argv[2];
const NEN = "20261219000001_ky_nang_viet.sql", MOI = "20261219000002_ho_so_ky_nang_viet.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort().filter((f) => f <= NEN)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));

await db.exec(`delete from public.nhan_su;
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true),('ngoc@thu','Cô Ngọc','giao_vu',false),
 ('nguyen@thu','Cô Nguyên','cham_bai',false);`);
const HS = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-HV','Bạn thử hồ sơ viết','Thử','lop5') returning id`))[0].id;
const MA = "mathuhosoviet000000000000001";   // mã giả của bạn thử, chỉ có trên PGlite
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [HS, MA]);

// Năm đề bài viết (đề 1 thang 4 như đề tuần 3 đang có trên kho; các đề sau thang 12), mỗi đề một bài nộp
const BAI = [];
for (let i = 1; i <= 5; i++) {
  const de = `bai-viet-thu-${i}`, diem = i === 1 ? 4 : 12, ngay = `2027-01-0${i}`;
  await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,$2,'bai_viet','2026-12-31','2027-07-31','{"phan":[]}')`, [de, `Bài viết thử ${i}`]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [de, { cau: { v1: { loai: "tuluan", diem, chuDe: "TV23" } } }]);
  const id = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, do_tin_cay, diem, diem_toi_da) values ($1,'bai_viet',$2,$3,$4,1,0,$5) returning id`, [HS, de, `Bài viết thử ${i}`, ngay, diem]))[0].id;
  await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, diem_toi_da) values ($1,'v1','Tiếng Việt','TV23',$2)`, [id, diem]);
  await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bai_lam_id, tra_loi, nop, nop_muon) values ($1,$2,$3,'{"v1":"Đoạn văn thử."}', $4, $5)`, [HS, de, id, `${ngay}T12:00:00Z`, i === 2]);
  BAI.push(id);
}
const la = async (email) => { await db.exec(`reset role; set request.jwt.claims = '${JSON.stringify({ email })}'; set role authenticated;`); };
const ghi = async (bai, lan, muc, nx = {}) => { const r = await q(`select public.kv_co_ghi($1,$2,'v1','y_kien',$3,false,$4,$5,$6,$7,null,$8,$9) x`,
  [bai, lan, muc, nx.danY ?? true, nx.tuSoat ?? false, nx.tot ?? null, nx.tiep ?? null, nx.totMa ?? null, nx.tiepMa ?? null]); return r[0].x; };
const M = (o) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["V" + (i + 1), o["V" + (i + 1)] ?? 1]));
// Bài 1: cô Ngọc chấm V1..V12; cô Nguyên đọc lại khác ở V1, V2, V12 → chốt theo đọc lại
await la("ngoc@thu");
await ghi(BAI[0], "cham", M({ V1: 1, V2: 1, V3: 2, V6: 2, V10: 0, V12: 1 }), { tot: "bạn nêu ý kiến rõ ngay câu đầu.", totMa: "V3", tiep: "bạn soát chính tả một lượt trước khi nộp.", tiepMa: "V10" });
await la("nguyen@thu");
await ghi(BAI[0], "doc_lai", M({ V1: 2, V2: 2, V3: 2, V6: 2, V10: 0, V12: 2 }), { tot: "bạn nêu ý kiến rõ ngay câu đầu.", totMa: "V3", tiep: "bạn soát chính tả một lượt trước khi nộp.", tiepMa: "V10" });
// Bài 2: nộp muộn, cô tự gõ nhận xét có chữ "bạn" (không lấy từ kho)
await la("ngoc@thu");
await ghi(BAI[1], "cham", M({ V1: 2, V2: 2, V3: 1, V6: 2, V10: 1, V12: 2 }), { tot: "Bạn kể chuyện bạn Lan rất cảm động, bạn và bạn bè đều thích.", tiep: "lần sau bạn thêm một câu kết.", danY: false, tuSoat: true });
// Bài 3, bài 4: chấm thường
await ghi(BAI[2], "cham", M({ V1: 2, V2: 1, V3: 2, V6: 2, V10: 2, V12: 0 }), { tot: "bạn có hai lý do khác nhau.", totMa: "V4" });
await ghi(BAI[3], "cham", M({ V1: 0, V2: 0, V3: 0, V6: 0, V10: 0, V12: 0 }));
await la("trang@thu");
await q(`select public.kv_co_duyet($1)`, [[BAI[0], BAI[1], BAI[2]]]);

const hoSo = async () => { await db.exec("reset role; set role anon;"); const r = (await q(`select public.ld_ho_so($1) x`, [MA]))[0].x; await db.exec("reset role"); return r; };
const goc = async () => (await q(`select ${SQL_VIET(`'${HS}'::uuid`)} g`))[0].g;

console.log("1. Bản cũ của ld_ho_so (trước migration mới)");
const cu = await hoSo();
kiem(!("baiViet" in cu) && Array.isArray(cu.baiGoc), "bản cũ chưa có baiViet", Object.keys(cu));
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
const h = await hoSo();
console.log("2. Khoá cũ giữ nguyên");
const boGio = (o) => { const { capNhat, baiViet, kyNangViet, ...x } = o; return x; };
kiem(Object.keys(cu).every((k) => k in h), "không mất khoá nào", Object.keys(cu).filter((k) => !(k in h)));
kiem(JSON.stringify(boGio(cu)) === JSON.stringify(boGio(h)), "mọi khoá cũ cùng giá trị như bản 20261218120001", null);

console.log("3. baiViet");
const bv = h.baiViet;
kiem(bv.nop === 5 && bv.cham === 3, "5 bài đã nộp, 3 bài đã chấm và đã duyệt (bài 4 chưa duyệt, bài 5 chưa chấm)", { nop: bv.nop, cham: bv.cham });
kiem(bv.bai.map((b) => b.id).join() === [BAI[2], BAI[1], BAI[0]].map((x) => x.slice(0, 8)).join(), "bài mới trước: 3, 2, 1", bv.bai.map((b) => b.ten));
const b1 = bv.bai[2], b2 = bv.bai[1], b3 = bv.bai[0];
// Bài 1 chốt theo đọc lại: A (V1 2, V2 2) = 1,5; B (V3 2, V4 1, V5 1) = 4×4/6 = 2,67 → 2,5; C (V6 2, V7 1) = 1,5×3/4 = 1,125 → 1;
// D (V8 1, V9 1, V10 0) = 2,5×2/6 = 0,83 → 1; E (V11 1, V12 2) = 2,5×3/4 = 1,875 → 2. Tổng 8 trên 12 (thang 4 ghi 2,67).
kiem(b1.diem === 8 && b1.toi === 12, "bài 1 (đề thang 4) đổi về 8 trên 12, theo lần đọc lại", b1);
kiem(JSON.stringify(b1.phan) === JSON.stringify([["Đúng đề", 1.5, 1.5], ["Nội dung", 2.5, 4], ["Tổ chức đoạn", 1, 1.5], ["Diễn đạt", 1, 2.5], ["Sáng tạo", 2, 2.5]]), "bài 1: năm phần đúng thứ tự, thang 12", b1.phan);
kiem(b1.totCon === "con nêu ý kiến rõ ngay câu đầu." && b1.tiepCon === "con soát chính tả một lượt trước khi nộp." && b1.tot === "bạn nêu ý kiến rõ ngay câu đầu.", "bài 1: câu từ kho, bản bạn và bản con", { tot: b1.tot, totCon: b1.totCon });
kiem(b2.kipGio === false && b1.kipGio === true && b2.danY === false && b2.tuSoat === true, "bài 2: nộp muộn, không dàn ý, có tự soát", b2);
kiem(b2.totCon === "Con kể chuyện bạn Lan rất cảm động, con và bạn bè đều thích." && b2.tiepCon === "lần sau con thêm một câu kết.", "bài 2: câu cô tự gõ đổi bạn → con, giữ bạn Lan, bạn bè", { totCon: b2.totCon, tiepCon: b2.tiepCon });
kiem(b3.tiep === null && b3.tiepCon === null, "bài 3: không có câu việc tiếp thì để trống", b3);
kiem(!JSON.stringify(bv).includes(BAI[3].slice(0, 8)), "bài 4 chưa duyệt không hiện", null);

console.log("4. kyNangViet");
const kv = h.kyNangViet, kn = Object.fromEntries(kv.kn.map((k) => [k.ma, k]));
kiem(kv.tong === 12 && kv.kn.length === 12 && kv.kn.map((k) => k.ma).join() === Array.from({ length: 12 }, (_, i) => "V" + (i + 1)).join(), "đủ 12 kỹ năng theo thứ tự", kv.kn.map((k) => k.ma));
kiem(JSON.stringify(kn.V1.muc) === "[2,2,2]" && kn.V1.tt === "vung", "V1: 2,2,2 → Đã vững", kn.V1);
kiem(JSON.stringify(kn.V2.muc) === "[2,2,1]" && kn.V2.tt === "tap", "V2: bài mới nhất 1 → Đang tập", kn.V2);
kiem(JSON.stringify(kn.V3.muc) === "[2,1,2]" && kn.V3.tt === "tap", "V3: hai bài gần nhất 1 rồi 2 → Đang tập", kn.V3);
kiem(JSON.stringify(kn.V12.muc) === "[2,2,0]" && kn.V12.tt === "chua", "V12: bài mới nhất 0 → Chưa thấy", kn.V12);
kiem(JSON.stringify(kn.V10.muc) === "[0,1,2]" && kn.V10.tt === "tap", "V10: chỉ bài mới nhất 2 → Đang tập (cần hai bài)", kn.V10);
kiem(kn.V6.tt === "vung" && kv.vung === 2, "Đã vững 2 trên 12 (V1, V6)", { vung: kv.vung });
kiem(kn.V1.muc[0] === 2, "V1 bài 1 lấy mức đọc lại (2), không lấy mức chấm (1)", kn.V1);
kiem(kn.V3.ten === "Ý kiến rõ ngay câu mở" && kn.V1.nhom === "Đúng đề", "tên kỹ năng theo kiểu đề của bài mới nhất", kn.V3);
const chu = JSON.stringify(h.baiViet) + JSON.stringify(h.kyNangViet);
kiem(!/%/.test(chu), "không có dấu %", null);

console.log("5. Công cụ đối chiếu tính lại từ bảng gốc");
const g = await goc();
const tl = tinhViet(g);
let lech = soViet(h, tl);
kiem(lech.length === 0, "tính lại khớp hồ sơ: 0 chỗ lệch", lech);
const sai = JSON.parse(JSON.stringify(h)); sai.baiViet.bai[0].diem = 9; sai.kyNangViet.kn[1].tt = "vung"; sai.baiViet.cham = 4;
lech = soViet(sai, tl);
kiem(lech.length === 3, "sửa giả 3 số trên hồ sơ: công cụ bắt đủ 3 chỗ lệch", lech.map((l) => l.cho));

console.log("6. Duyệt thêm bài 4; chấm lại bài 3 đổi mức thì bài 3 rời hồ sơ tới khi duyệt lại");
await la("trang@thu"); await q(`select public.kv_co_duyet($1)`, [[BAI[3]]]);
let h2 = await hoSo();
const kn2 = Object.fromEntries(h2.kyNangViet.kn.map((k) => [k.ma, k]));
kiem(h2.baiViet.cham === 4 && JSON.stringify(kn2.V1.muc) === "[2,2,0]" && kn2.V1.tt === "chua" && h2.kyNangViet.vung === 0, "bài 4 vào: ba bài gần nhất là 2, 3, 4; V1 2,2,0", kn2.V1);
await la("ngoc@thu"); await ghi(BAI[2], "cham", M({ V1: 1 }));
h2 = await hoSo();
kiem(h2.baiViet.cham === 3 && !h2.baiViet.bai.some((b) => b.id === BAI[2].slice(0, 8)), "bài 3 đổi mức → bỏ duyệt → rời hồ sơ", h2.baiViet.bai.map((b) => b.id));
kiem(soViet(h2, tinhViet(await goc())).length === 0, "đối chiếu vẫn khớp sau khi đổi", null);
await db.exec("reset role");
const ct3 = await q(`select tieu_chi, diem from public.cham_tay where bai_lam_id=$1`, [BAI[2]]);
kiem(ct3.length === 1 && ct3[0].diem === null, "bài 3 bỏ duyệt: cham_tay về một dòng chưa chấm, không lộ điểm (45d3499)", ct3);
const bl3 = (await q(`select diem from public.bai_lam where id=$1`, [BAI[2]]))[0];
kiem(!Number(bl3.diem), "bài 3 bỏ duyệt: bai_lam.diem không còn điểm viết", bl3);

console.log("7. Bạn chưa có bài viết nào, và bản --ban-moi của công cụ");
const HS0 = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-HV0','Bạn chưa viết','Chưa','lop5') returning id`))[0].id;
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'mathuhosoviet000000000000002')`, [HS0]);
await db.exec("reset role; set role anon;");
const h0 = (await q(`select public.ld_ho_so('mathuhosoviet000000000000002') x`))[0].x; await db.exec("reset role");
kiem(JSON.stringify(h0.baiViet) === '{"bai":[],"nop":0,"cham":0}' && JSON.stringify(h0.kyNangViet) === '{"kn":[],"tong":12,"vung":0}', "bạn chưa có bài: khối rỗng, không lỗi", { bv: h0.baiViet, kv: h0.kyNangViet });
const bm = (await q(`select ${bieuThucBanMoi()} as hoso from (select * from public.hoc_sinh where id = $1) hs`, [HS]))[0].hoso;
kiem(JSON.stringify(bm.baiViet) === JSON.stringify(h2.baiViet) && JSON.stringify(bm.kyNangViet) === JSON.stringify(h2.kyNangViet), "bản --ban-moi (không gọi hàm noi_bo) ra cùng hai khối", null);


console.log("8. Kịp giờ cho trang cô, ba mẹ: hàm kv_kip_gio (luot_thi vẫn đóng)");
await db.exec("reset role");
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1)`, [HS]);
const HS9 = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-HV9','Bạn nhà khác','Khác','lop5') returning id`))[0].id;
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame9@thu',$1)`, [HS9]);
const kgLay = async () => { try { return { kq: await q(`select bai_lam_id::text b, kip_gio k from public.kv_kip_gio($1) order by 1`, [HS]) }; } catch (e) { return { loi: e.message }; } };
await la("bame@thu");
const kg = await kgLay(), hk = await hoSo();
const mong = hk.baiViet.bai.map((b) => [b.id, b.kipGio]).sort();
kiem(JSON.stringify(kg.kq?.map((x) => [x.b.slice(0, 8), x.k]).sort()) === JSON.stringify(mong), "ba mẹ của bạn: đúng bài đã duyệt, cùng cờ kịp giờ với ld_ho_so", { kg, mong });
kiem(kg.kq?.some((x) => x.k === false), "có bài nộp muộn (kịp giờ = false)", kg);
await la("bame@thu");
const lt = await (async () => { try { return (await q(`select count(*)::int n from public.luot_thi`))[0].n; } catch (e) { return "lỗi"; } })();
kiem(lt === 0 || lt === "lỗi", "ba mẹ vẫn không đọc thẳng được luot_thi", lt);
await la("bame9@thu");
kiem((await kgLay()).kq?.length === 0, "ba mẹ nhà khác: không thấy gì", null);
await la("trang@thu");
kiem((await kgLay()).kq?.length === mong.length, "cô Trang thấy", null);
await db.exec("reset role; set role anon;");
kiem(!!(await kgLay()).loi, "khách (chưa đăng nhập) không gọi được", null);
await db.exec("reset role");
console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
