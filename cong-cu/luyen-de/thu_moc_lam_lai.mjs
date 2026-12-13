// Thử Mốc làm lại tới 31/07/2027 (QĐ-102 G10) trên Postgres cục bộ (PGlite), không chạm kho thật.
//   node thu_moc_lam_lai.mjs            (từ cong-cu/luyen-de)
// Kiểm: dang_de.mjs ghi giờ buổi thi vào lop_mo, lop_dong, đề mở tới 31/07/2027; trong giờ chính thức thi một lần như cũ
// (mã phòng, lần 1); sau giờ chính thức làm lại được (lần 2 trở đi, mỗi lần một dòng luot_thi có nop, dung_sai), không đụng
// bai_lam, cau_tra_loi của lần 1; lượt chính thức bỏ dở thì tự nộp theo giờ chính thức; Mốc đăng kiểu cũ vẫn thi một lần.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import os from "os"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";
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
const MA = { A: "thu0an0000000000000000000001", B: "thu0binh00000000000000000002", C: "thu0chi000000000000000000003", D: "thu0dung00000000000000000004" };
const hs = {};
for (const k of ["A", "B", "C", "D"]) {
  await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ($1, $2, 'lop5')`, ["THU-" + k, "Bạn thử " + k]);
  hs[k] = (await q(`select id from public.hoc_sinh where ma_hs=$1`, ["THU-" + k]))[0].id;
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [hs[k], MA[k]]);
}
await q(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô thử', 'cham_bai', false)`);
const co = async (ham, ...args) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"co.thu@vi-du.test"}',false);`);
  try { return { kq: (await q(`select public.${ham}(${args.map((_, i) => "$" + (i + 1)).join(",")}) r`, args))[0].r }; }
  catch (e) { return { loi: e.message }; } finally { await db.exec("reset role; select set_config('request.jwt.claims','{}',false);"); }
};
const anon = async (ham, ...args) => {
  await db.exec("set role anon");
  try { return { kq: (await q(`select public.${ham}(${args.map((_, i) => "$" + (i + 1)).join(",")}) r`, args))[0].r }; }
  catch (e) { return { loi: e.message }; } finally { await db.exec("reset role"); }
};
const ms = (t) => new Date(t).getTime();
const DONG_CUOI = ms("2027-07-31T16:59:00Z");

// ---------- 1. Đăng bằng dang_de.mjs ----------
console.log("1. dang_de.mjs đăng Mốc");
const M = "moc-1-thu";
const goc = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", diem: 1 };
const de = { ma: M, tieuDe: "Mốc 1 (thử)", moDe: "2027-01-10T08:00:00+07:00", dongDe: "2027-01-10T10:00:00+07:00",
  batDauMuonNhat: "2027-01-10T08:15:00+07:00", phan: [
    { ten: "Phần 1", phut: 30, muc: [
      { id: "c1", loai: "chon", cau: "Câu một?", luaChon: ["Một", "Hai", "Ba"] },
      { id: "c2", loai: "dien", cau: "Câu hai: 2 + 2 = ___" }] },
    { ten: "Phần 2", phut: 30, moLuc: "2027-01-10T08:50:00+07:00", muc: [
      { id: "c3", loai: "chon", cau: "Câu ba?", luaChon: ["Bốn", "Năm"] },
      { id: "c4", loai: "chon", cau: "Câu bốn?", luaChon: ["Sáu", "Bảy"] }] }] };
const da = { ma: M, cau: {
  c1: { ...goc, loai: "chon", dung: 0, bloom: "Nhớ", giaiThich: "Vì một." },
  c2: { ...goc, loai: "dien", dapAn: ["4"], bloom: "Hiểu", giaiThich: "Hai cộng hai." },
  c3: { ...goc, loai: "chon", dung: 1, bloom: "Vận dụng", giaiThich: "Vì năm." },
  c4: { ...goc, loai: "chon", dung: 0, bloom: "Hiểu", giaiThich: "Vì sáu." } } };
const tam = fs.mkdtempSync(path.join(os.tmpdir(), "thu-moc-"));
const dang = (d, them = []) => {
  fs.writeFileSync(path.join(tam, M + ".json"), JSON.stringify(d)); fs.writeFileSync(path.join(tam, M + ".dapan.json"), JSON.stringify(da));
  try { return execFileSync(process.execPath, [path.join(KHO, "cong-cu/luyen-de/dang_de.mjs"), "--de", path.join(tam, M + ".json"), "--thu", ...them], { encoding: "utf8", stdio: "pipe" }); }
  catch (e) { return "LỖI " + (e.stderr || e.message); }
};
const tepSql = path.join(KHO, `supabase/.temp/dang-de-${M}.sql`);
let ra = dang({ ...de, dongDe: "2027-07-31T23:59:00+07:00" });
kiem(/^LỖI/.test(ra) && /giờ kết thúc buổi thi chính thức/.test(ra), "Mốc ghi dongDe 31/07/2027 thì dừng, nhắc ghi giờ kết thúc buổi thi", ra);
ra = dang(de, ["--ma-phong", "4321"]);
kiem(/loại moc/.test(ra) && /hết giờ thi chính thức 2027-01-10T03:00:00.000Z, sau đó mở để làm lại tới 2027-07-31T16:59:00.000Z/.test(ra), "đăng loại moc; in giờ thi chính thức và giờ làm lại", ra);
await db.exec(fs.readFileSync(tepSql, "utf8"));
let d = (await q(`select loai, mo, dong, lop_mo, lop_dong, ma_phong from public.de_thi where ma=$1`, [M]))[0];
kiem(d.loai === "moc" && d.mo.toISOString() === "2027-01-10T01:00:00.000Z" && d.lop_mo.toISOString() === "2027-01-10T01:00:00.000Z"
  && d.lop_dong.toISOString() === "2027-01-10T03:00:00.000Z" && +d.dong === DONG_CUOI && d.ma_phong === "4321",
  "de_thi: lop_mo, lop_dong = buổi thi; dong = 31/07/2027; có mã phòng", d);
// Đăng lại (chưa có lượt) không kèm --doi-gio: giữ giờ đang có.
await q(`update public.de_thi set lop_dong = lop_dong + interval '5 minutes' where ma=$1`, [M]);
ra = dang({ ...de, dongDe: "2027-01-10T11:00:00+07:00" }, ["--ma-phong", "4321"]);
await db.exec(fs.readFileSync(tepSql, "utf8"));
d = (await q(`select lop_dong from public.de_thi where ma=$1`, [M]))[0];
kiem(d.lop_dong.toISOString() === "2027-01-10T03:05:00.000Z", "đăng lại không --doi-gio: giữ giờ thi chính thức đang có", d);
fs.rmSync(tepSql, { force: true }); fs.rmSync(tam, { recursive: true, force: true });

// ---------- 2. Trong giờ thi chính thức ----------
console.log("2. Trong giờ thi chính thức");
const isoZ = (t) => new Date(t).toISOString().slice(0, 19) + "Z";
const datGio = async (lopDongPhut) => q(`update public.de_thi set mo = now() - interval '20 minutes', lop_mo = now() - interval '20 minutes',
  lop_dong = now() + make_interval(mins => $2), noi_dung = jsonb_set(jsonb_set(noi_dung, '{batDauMuonNhat}', to_jsonb($3::text)),
  '{phan,1,moLuc}', to_jsonb($4::text)) where ma=$1`, [M, lopDongPhut, isoZ(Date.now() + 30 * 60000), isoZ(Date.now() + 10 * 60000)]);
await datGio(60);
let v = await anon("ld_vao", MA.A, M);
const lopDong = ms((await q(`select lop_dong from public.de_thi where ma=$1`, [M]))[0].lop_dong);
kiem(v.kq?.lamLai === false && v.kq?.luyenThem === false && v.kq?.coMaPhong === true && v.kq?.dong === lopDong && v.kq?.batDauMuonNhat,
  "ld_vao: chưa làm lại, có mã phòng, đóng lúc hết giờ chính thức, có giờ vào muộn nhất", v);
let b = await anon("ld_bat_dau", MA.A, M, "0000");
kiem(/Mã phòng thi chưa đúng/.test(b.loi || ""), "sai mã phòng thì chưa vào được", b);
b = await anon("ld_bat_dau", MA.A, M, "4321");
kiem(b.kq?.lan === 1 && b.kq?.dong === lopDong && b.kq?.de?.phan?.[1]?.moLuc && b.kq?.de?.batDauMuonNhat && !/Vì một|dapAn/.test(JSON.stringify(b.kq)),
  "lần 1 (chính thức): đóng lúc hết giờ chính thức, giữ giờ chung của phòng, không lộ đáp án", b);
let n = await anon("ld_nop", MA.A, M, JSON.stringify({ c1: 0, c2: "4", c3: 0, c4: 0 }), "[]");
kiem(n.kq?.lan === 1 && n.kq?.diemMay === 3 && n.kq?.lamLai === false && n.kq?.chiTiet == null && n.kq?.moChiTiet === lopDong,
  "nộp lần 1: 3/4; chưa làm lại; lời giải chờ hết giờ chính thức", n);
b = await anon("ld_bat_dau", MA.A, M, "4321");
kiem(/đã nộp bài/.test(b.loi || ""), "trong giờ chính thức: nộp rồi thì không làm lại", b);
const baiA = (await q(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.A, M]));
kiem(baiA.length === 1 && +baiA[0].diem === 3 && baiA[0].so_lan === null && !/Nộp sau/.test(baiA[0].ghi_chu || ""), "bai_lam lần 1: điểm 3, không ghi nộp muộn", baiA[0]);
const soCauA = async () => (await q(`select count(*)::int n from public.cau_tra_loi where bai_lam_id=$1`, [baiA[0].id]))[0].n;
kiem((await soCauA()) === 4, "cau_tra_loi: 4 câu của lần 1", null);
// Bạn B vào thi chính thức nhưng bỏ dở (không nộp).
b = await anon("ld_bat_dau", MA.B, M, "4321");
await anon("ld_luu", MA.B, M, JSON.stringify({ c1: 0 }), "[]", null);
kiem(b.kq?.lan === 1, "bạn B bắt đầu lần 1, chưa nộp", b);
// Bạn D vào thi chính thức, rồi tắt máy (không nộp): để cô nộp giúp sau giờ.
b = await anon("ld_bat_dau", MA.D, M, "4321");
await anon("ld_luu", MA.D, M, JSON.stringify({ c1: 0, c2: "4" }), "[]", null);
let c = await co("ld_co_nop_ho", M);
kiem(/Đề chưa đóng/.test(c.loi || ""), "cô nộp giúp: trong giờ thi chính thức thì chưa được", c);
let ds = await anon("ld_danh_sach", MA.A);
let x = (ds.kq?.deThi || []).find((e) => e.ma === M);
kiem(x && x.dong === lopDong && x.lamLaiDen === DONG_CUOI && x.daNop === true, "danh sách: dong = hết giờ chính thức, lamLaiDen = 31/07/2027", x);

// ---------- 3. Sau giờ thi chính thức: luyện thêm ----------
console.log("3. Sau giờ thi chính thức");
// Giả lập 15 phút trôi qua: các lượt chính thức lùi về trước, giờ thi chính thức đã hết 5 phút.
await q(`update public.luot_thi set bat_dau = bat_dau - interval '15 minutes', bat_dau_phan = bat_dau_phan - interval '15 minutes', nop = nop - interval '15 minutes' where ma_de=$1`, [M]);
await q(`update public.de_thi set lop_dong = now() - interval '5 minutes' where ma=$1`, [M]);
let k = await anon("ld_ket_qua", MA.A, M);
kiem(k.kq?.chiTiet?.c3?.dung === false && k.kq?.chiTiet?.c3?.giaiThich === "Vì năm." && k.kq?.lamLai === true && k.kq?.luyenThem === true && k.kq?.cacLan?.length === 1,
  "hết giờ chính thức: lời giải mở, lamLai, luyenThem, cacLan 1 lần", k);
v = await anon("ld_vao", MA.A, M);
kiem(v.kq?.lamLai === true && v.kq?.luyenThem === true && v.kq?.coMaPhong === false && v.kq?.dong === DONG_CUOI && v.kq?.batDauMuonNhat == null
  && v.kq?.ketThucChinhThuc === ms((await q(`select lop_dong from public.de_thi where ma=$1`, [M]))[0].lop_dong),
  "ld_vao: luyện thêm, không mã phòng, mở tới 31/07/2027, không giờ vào muộn nhất", v);
b = await anon("ld_bat_dau", MA.A, M, null);
kiem(b.kq?.lan === 2 && b.kq?.dong === DONG_CUOI && b.kq?.de?.phan?.[1]?.moLuc === undefined && b.kq?.de?.batDauMuonNhat === undefined
  && b.kq?.de?.phan?.[1]?.phut === 30 && !/Vì một|dapAn/.test(JSON.stringify(b.kq)),
  "lần 2 (luyện thêm): không mã phòng, bỏ giờ chung, mỗi phần vẫn bấm giờ, không lộ đáp án", b);
n = await anon("ld_nop", MA.A, M, JSON.stringify({ c1: 0, c2: "4", c3: 1, c4: 0 }), "[]");
kiem(n.kq?.lan === 2 && n.kq?.diemMay === 4 && n.kq?.cacLan?.length === 2 && n.kq?.chiTiet?.c3?.dung === true, "nộp lần 2: 4/4, cacLan 2 lần", n);
const l2 = (await q(`select * from public.luot_thi where hoc_sinh_id=$1 and ma_de=$2 order by lan`, [hs.A, M]));
kiem(l2.length === 2 && l2[1].lan === 2 && l2[1].nop && l2[1].dung_sai?.c3 === true && l2[1].nop_muon === false && l2[1].bai_lam_id === null
  && l2[0].bai_lam_id === baiA[0].id, "luot_thi lần 2: một dòng riêng, có nop, dung_sai; bai_lam_id trống (chỉ lần 1 trỏ về bài)", l2);
const baiA2 = (await q(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.A, M]));
kiem(baiA2.length === 1 && +baiA2[0].diem === 3 && baiA2[0].so_lan === null && baiA2[0].cac_lan === null && (await soCauA()) === 4,
  "bai_lam, cau_tra_loi vẫn là số đo lần 1 (điểm 3), không đổi", baiA2[0]);
b = await anon("ld_bat_dau", MA.A, M, null);
n = await anon("ld_nop", MA.A, M, JSON.stringify({}), "[]");
kiem(n.kq?.lan === 3 && n.kq?.cacLan?.length === 3, "lần 3 cũng được, mỗi lần một dòng", n);
// Bạn B: lượt chính thức bỏ dở → vào lại sau giờ chính thức thì máy nộp lượt ấy (nộp muộn), rồi bạn làm lại được.
b = await anon("ld_bat_dau", MA.B, M, null);
kiem(b.kq?.hetGio === true && b.kq?.lan === 1 && b.kq?.diemMay === 1, "bạn B: lượt chính thức bỏ dở được tự nộp với phần đã lưu", b);
const baiB = (await q(`select ghi_chu from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.B, M]));
kiem(baiB.length === 1 && /Nộp sau giờ quy định/.test(baiB[0].ghi_chu || ""), "bạn B: bai_lam lần 1 ghi nộp sau giờ quy định", baiB);
b = await anon("ld_bat_dau", MA.B, M, null);
kiem(b.kq?.lan === 2, "bạn B rồi làm lại lần 2", b);
// Bạn C: không dự thi chính thức. Làm sau giờ thì là luyện thêm, bắt đầu từ lần 2; không có bai_lam.
b = await anon("ld_bat_dau", MA.C, M, null);
n = await anon("ld_nop", MA.C, M, JSON.stringify({ c1: 0 }), "[]");
const lc = await q(`select lan, nop is not null nop, bai_lam_id from public.luot_thi where hoc_sinh_id=$1 and ma_de=$2`, [hs.C, M]);
const bc = await q(`select count(*)::int n from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.C, M]);
kiem(b.kq?.lan === 2 && n.kq?.lan === 2 && lc.length === 1 && lc[0].lan === 2 && lc[0].nop && lc[0].bai_lam_id === null && bc[0].n === 0,
  "bạn C (không thi chính thức): luyện thêm là lần 2, không có lần 1, không tạo bai_lam", { b, lc, bc });
ds = await anon("ld_danh_sach", MA.A);
x = (ds.kq?.deThi || []).find((e) => e.ma === M);
kiem(x && x.lamLaiDen === DONG_CUOI && x.dong < Date.now(), "danh sách vẫn có Mốc để làm lại (tới 31/07/2027)", x);

// ---------- 3b. Phía cô và gửi ảnh (R3 trả lại 13/12) ----------
console.log("3b. Phía cô, gửi ảnh");
b = await anon("ld_bat_dau", MA.C, M, null);   // C đang làm lượt luyện thêm thứ hai, chưa nộp
let a = await anon("ld_tai_anh", MA.D, M, "c1", "eA==");
kiem(/Đề đã đóng/.test(a.loi || ""), "gửi ảnh: lượt chính thức đã quá giờ chính thức thì không gửi được (lời giải đã mở)", a);
a = await anon("ld_tai_anh", MA.C, M, "c1", "eA==");
kiem(/không nhận ảnh/.test(a.loi || ""), "gửi ảnh: lượt luyện thêm vẫn qua được bước giờ", a);
c = await co("ld_co_nop_ho", M);
const lD = await q(`select lan, nop is not null nop, nop_muon, bai_lam_id from public.luot_thi where hoc_sinh_id=$1 and ma_de=$2`, [hs.D, M]);
const bD = await q(`select diem, ghi_chu from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.D, M]);
const lC = await q(`select count(*) filter (where nop is null)::int dang from public.luot_thi where hoc_sinh_id=$1 and ma_de=$2`, [hs.C, M]);
kiem(c.kq?.daNopGiup === 1 && lD.length === 1 && lD[0].nop && lD[0].nop_muon && lD[0].bai_lam_id && bD.length === 1 && +bD[0].diem === 2 && lC[0].dang === 1,
  "cô nộp giúp sau giờ chính thức (không chờ 31/07): nộp lượt chính thức của D (bai_lam, điểm 2); lượt luyện thêm của C để yên", { c, lD, bD, lC });
c = await co("ld_co_ket_qua", M);
const tenKq = (c.kq || []).map((e) => JSON.stringify(e)).filter((e) => /THU-A/.test(e)).length;
kiem(Array.isArray(c.kq) && c.kq.length === 3 && tenKq === 1, "phiếu ba mẹ (ld_co_ket_qua): mỗi bạn thi chính thức một dòng (A, B, D), không lặp theo lần làm lại", c);
c = await co("ld_co_luot", M);
kiem(c.kq?.luot?.length === 3 && c.kq.luot.every((e) => e.diem !== null) && ms(c.kq.de.dong) === ms((await q(`select lop_dong from public.de_thi where ma=$1`, [M]))[0].lop_dong),
  "ld_co_luot: chỉ ba lượt chính thức (A, B, D), không có lượt luyện thêm; dong = giờ kết thúc chính thức", c.kq?.luot);
c = await co("ld_co_de_thi");
x = (c.kq || []).find((e) => e.ma === M);
kiem(x && +x.soLuot === 3 && +x.soNop === 3, "ld_co_de_thi: đếm 3 lượt chính thức, không phình theo lần làm lại", x);

// ---------- 4. Mốc đăng kiểu cũ (không lop_dong) và đề khác ----------
console.log("4. Mốc kiểu cũ, đề khác không đổi");
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) select 'moc-cu', 'Mốc cũ', 'moc', now() - interval '1 hour', now() + interval '1 hour', noi_dung from public.de_thi where ma=$1`, [M]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) select 'moc-cu', noi_dung from public.dap_an_de where ma_de=$1`, [M]);
b = await anon("ld_bat_dau", MA.A, "moc-cu", null);
n = await anon("ld_nop", MA.A, "moc-cu", JSON.stringify({ c1: 0 }), "[]");
b = await anon("ld_bat_dau", MA.A, "moc-cu", null);
v = await anon("ld_vao", MA.A, "moc-cu");
kiem(n.kq?.lan === 1 && n.kq?.lamLai === false && /đã nộp bài/.test(b.loi || "") && v.kq?.lamLai === false && v.kq?.luyenThem === false,
  "Mốc không có lop_dong: thi một lần như trước", { n, b, v });
await q(`update public.de_thi set dong = now() - interval '5 minutes' where ma='moc-cu'`);
k = await anon("ld_ket_qua", MA.A, "moc-cu");
b = await anon("ld_bat_dau", MA.A, "moc-cu", null);
kiem(k.kq?.chiTiet && k.kq?.lamLai === false && /đã nộp|hết giờ/i.test(b.loi || ""), "Mốc kiểu cũ đã đóng: xem lời giải, không làm lại", { k: k.kq?.lamLai, b });
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) select 'thuc-chien-thu', 'Thực chiến thử', 'thuc_chien', now() - interval '1 hour', now() + interval '1 hour', noi_dung from public.de_thi where ma=$1`, [M]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) select 'thuc-chien-thu', noi_dung from public.dap_an_de where ma_de=$1`, [M]);
b = await anon("ld_bat_dau", MA.A, "thuc-chien-thu", null);
kiem(b.kq?.de?.phan?.[1]?.moLuc && b.kq?.de?.batDauMuonNhat, "Thực chiến: giữ giờ chung của phòng", b.kq?.de?.phan?.[1]);
await anon("ld_nop", MA.A, "thuc-chien-thu", JSON.stringify({}), "[]");
b = await anon("ld_bat_dau", MA.A, "thuc-chien-thu", null);
kiem(/đã nộp bài/.test(b.loi || ""), "Thực chiến: vẫn thi một lần", b);
const xb = await q(`select count(*)::int n from public.luot_thi where ma_de=$1 and lan = 1 and nop is not null`, [M]);
kiem(xb[0].n === 3, "lần 1 đã nộp của Mốc: chỉ A, B, D (lần thi chính thức); C không có lần 1", xb);

console.log(`\n${dat} đạt, ${sai} sai.`);
process.exit(sai ? 1 : 0);
