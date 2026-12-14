// Thử G4 + G5 (đối chiếu chạy trên máy chủ mỗi giờ, kiểm thêm bậc nghe, thẻ Mốc, bài chờ chấm, lượt bỏ dở) trên PGlite.
// Chạy: node thu_doi_chieu_may_chu.mjs <thư mục cong-tramtuduy>
// Kiểm:
//  1. Mọi migration chạy được (nơi không có pg_cron thì bỏ qua hẹn giờ, không hỏng).
//  2. Lõi đối chiếu (supabase/functions/_shared/ho-so/doi-chieu-loi.mjs) chạy bằng hai hàm docSql/goiRpc như Edge Function:
//     dữ liệu đúng thì khớp 100%, kể cả bậc năm việc nghe (so ln_doi_tai) và thẻ Mốc (so ld_moc).
//  3. Bắt được chỗ lệch khi gói số trang nhận sai (bậc nghe, số đúng của Mốc).
//  4. "Cần cô để ý": câu chờ chấm quá 2 ngày, lượt bỏ dở quá 3 giờ; bài mới nộp, lượt mới bắt đầu thì không báo.
//  5. noi_bo.doi_chieu_lan: máy chủ ghi được, anon và authenticated không đọc được; tóm tắt không có mã học sinh.
//  6. noi_bo.doi_chieu_goi(): chưa có bí mật thì không gọi; có bí mật thì gọi đúng địa chỉ, kèm bí mật ở đầu x-doi-chieu-khoa.
//  7. Công cụ trên máy cô và tệp chuyển tiếp tinh-viet/tinh-tu-vung nhập được.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = path.resolve(process.argv[2] || ".");
const LOI = await import(path.join(REPO, "supabase/functions/_shared/ho-so/doi-chieu-loi.mjs"));
const MOI = "20261220100001_doi_chieu_may_chu.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
console.log("1. Migration");
let hong = null;
for (const f of fs.readdirSync(mig).sort()) {   // mọi migration của nhánh (kể cả ld_moc mới của G10, 20261221000003)
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); } catch (e) { hong = f + ": " + e.message; break; }
}
kiem(!hong, "mọi migration chạy được", hong);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
kiem((await q(`select to_regclass('noi_bo.doi_chieu_lan') is not null co`))[0].co, "có bảng noi_bo.doi_chieu_lan", null);
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
kiem(true, "chạy lại migration vẫn được", null);

// ---------- Dữ liệu của một bạn thử ----------
const HS = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-DC','Bạn thử đối chiếu','Thử','lop5') returning id`))[0].id;
const MA = "mathudoichieu0000000000000001";   // mã giả, chỉ có trên PGlite
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [HS, MA]);
const truoc = (gio) => new Date(Date.now() - gio * 3600e3).toISOString();
const ngay = (gio) => new Date(Date.now() - gio * 3600e3 + 7 * 3600e3).toISOString().slice(0, 10);

// Ba bài nghe (lần đầu), một bài làm lại: NG1 đủ 5 câu từ 2 bài, NG2 có câu chính tả và câu âm cuối, NG4 có câu đổi cả câu.
const nghe = async (ma, gio, lan, lanNghe, cau, tuSua = 0) => {
  const id = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, do_tin_cay, diem, diem_toi_da, thoi_gian_phut, tao_luc)
    values ($1,'nghe',$2,$3,$4,2,$5,$6,10,$7) returning id`, [HS, ma, `Bài nghe ${ma} (lần ${lan})`, ngay(gio), cau.filter((c) => c.d).length, cau.length, truoc(gio)]))[0].id;
  await q(`insert into public.ln_lam (bai_lam_id, lan, lan_nghe, cham, giong, tu_moi_phut, do_dai_giay) values ($1,$2,$3,false,'Anh',150,95)`, [id, lan, lanNghe]);
  let i = 0;
  for (const c of cau) {
    i++;
    await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, dung, diem, diem_toi_da, chac) values ($1,$2,'Tiếng Anh',$3,$4,1,$5)`, [id, "c" + i, c.d, c.d ? 1 : 0, c.chac ?? null]);
    await q(`insert into public.ln_cau (bai_lam_id, ma_cau, viec, loi, doi_cach, tu_sua_luc) values ($1,$2,$3,$4,$5,$6)`,
      [id, "c" + i, c.v, c.loi ?? null, c.dc ?? null, i <= tuSua ? truoc(gio - 1) : null]);
  }
};
await nghe("nghe-1", 30, 1, 2, [{ v: "NG1", d: true, chac: "chac" }, { v: "NG1", d: true }, { v: "NG1", d: false, chac: "hoi" }, { v: "NG2", d: false, loi: "chinh-ta" }, { v: "NG4", d: true, dc: "ca-cau" }], 1);
await nghe("nghe-2", 20, 1, 1, [{ v: "NG1", d: true }, { v: "NG1", d: true, chac: "doan" }, { v: "NG2", d: false, loi: "am-cuoi" }, { v: "NG2", d: true }, { v: "NG4", d: true }]);
await nghe("nghe-2", 19, 2, 3, [{ v: "NG1", d: true }, { v: "NG1", d: true }, { v: "NG2", d: true }, { v: "NG2", d: true }, { v: "NG4", d: true }], 2);
await nghe("nghe-3", 10, 1, 2, [{ v: "NG1", d: true }, { v: "NG3", d: false }, { v: "NG5", d: true }]);

// Một bài Mốc đã đóng giờ: 3 câu chọn, 1 câu điền cô chấm tay đủ điểm, 1 câu viết cô chấm xong, 1 câu viết còn chờ (quá 2 ngày).
// Mốc đã mở làm lại (thẻ D, G10): dong dời tới 31/07/2027, giờ thi thật ở lop_dong; thẻ Mốc hiện khi đã qua lop_dong.
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, lop_mo, lop_dong, noi_dung) values ('moc-thu-1','Mốc thử 1','moc',$1,'2027-07-31 23:59+07',$1,$2,'{"phan":[]}')`, [truoc(80), truoc(75)]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ('moc-thu-1', $1)`, [{ cau: { a: { loai: "chon" }, b: { loai: "chon" }, c: { loai: "chon" }, d: { loai: "dien" }, v1: { loai: "viet" }, v2: { loai: "tuluan" } } }]);
const MOC = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, do_tin_cay, tao_luc) values ($1,'moc','moc-thu-1','Mốc thử 1',$2,1,$3) returning id`, [HS, ngay(76), truoc(76)]))[0].id;
for (const [ma, mon, cd, kn, dung, toi] of [["a", "Toán", "TO01", "KN01", true, 1], ["b", "Toán", "TO01", "KN03", false, 1], ["c", "Khoa học", "KH01", "KN01", true, 1],
  ["d", "Toán", "TO02", "KN04", null, 1], ["v1", "Tiếng Việt", null, null, null, 2], ["v2", "Tiếng Việt", null, null, null, 2]])
  await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, dung, diem, diem_toi_da) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [MOC, ma, mon, cd, kn, dung, dung ? 1 : ma === "d" ? 1 : 0, toi]);
await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da) values ($1,'d','Cả câu',1,1),($1,'v1','Cả câu',1.5,2),($1,'v2','Cả câu',null,2)`, [MOC]);
await q(`select noi_bo.ld_xet_bac($1)`, [MOC]);   // như ld_nop: nộp xong thì xét bậc chủ đề
// Đề đầu vào nộp 1 giờ trước, có câu chờ chấm: chưa quá 2 ngày nên không báo.
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('dau-vao-thu','Đề đầu vào thử','dau_vao',$1,$2,'{"phan":[]}')`, [truoc(5), truoc(-5)]);
const DV = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, do_tin_cay, tao_luc) values ($1,'dau_vao','dau-vao-thu','Đề đầu vào thử',$2,1,$3) returning id`, [HS, ngay(1), truoc(1)]))[0].id;
await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, dung, diem_toi_da) values ($1,'x','Toán',true,1),($1,'y','Toán',null,2)`, [DV]);
await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da) values ($1,'y','Cả câu',null,2)`, [DV]);
// Hai lượt chưa nộp: một bắt đầu 5 giờ trước (bỏ dở, đã trả lời 2 câu), một vừa bắt đầu (không báo).
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('tang3-thu-1','Toán tuần 1, phiếu thử 1','tang3',$1,$2,'{"phan":[]}'),('tang3-thu-2','Toán tuần 1, phiếu thử 2','tang3',$1,$2,'{"phan":[]}')`, [truoc(10), truoc(-100)]);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bat_dau, tra_loi) values ($1,'tang3-thu-1',$2,'{"c1":1,"c2":"x"}'),($1,'tang3-thu-2',$3,'{}')`, [HS, truoc(5), truoc(0.2)]);

// ---------- Lõi đối chiếu chạy như Edge Function ----------
const docSql = async (sql) => { await db.exec("begin read only"); try { return (await db.query(sql)).rows; } finally { await db.exec("commit"); } };
let suaWeb = (ham, x) => x;
const goiRpc = async (ham, ma) => { await db.exec("reset role; set role anon;"); try { return suaWeb(ham, (await q(`select public.${ham}($1) x`, [ma]))[0].x); } finally { await db.exec("reset role"); } };
const chay = async () => (await LOI.chayDoiChieu({ docSql, goiRpc })).kq.find((x) => x.r.ma_hs === "THU-DC");

console.log("2. Dữ liệu đúng thì khớp");
const ch = await LOI.chayDoiChieu({ docSql, goiRpc, giuThem: true });
const x = ch.kq.find((x) => x.r.ma_hs === "THU-DC");
kiem(ch.co.co_nghe === true && ch.co.co_moc === true, "kho thử có khối nghe chung và ld_moc", ch.co);
kiem(x && x.coNghe && x.coMoc, "đã so phần nghe và phần Mốc", { coNghe: x?.coNghe, coMoc: x?.coMoc });
kiem(x && x.lech.length === 0, "khớp 100%", x?.lech);
const web = x.r.nghe.viec;
kiem(web.NG1 && web.NG1.bac >= 1 && web.NG1.tong === 6 && web.NG1.bai === 3, "NG1 lần đầu 6 câu từ 3 bài (bỏ lần làm lại)", web.NG1);
kiem(JSON.stringify(LOI.bacNghe(x.r.nghe_goc, LOI.tuanLich(LOI.ngayVN()))) === JSON.stringify(Object.fromEntries(Object.entries(web).sort())) || x.nghe.lech.length === 0,
  "bậc năm việc tính lại = ln_doi_tai", { web, that: x.nghe.viec });
kiem(x.nghe.soBai === 3 && Number(x.r.nghe.tuSua) === 3, "3 bài nghe lần đầu, 3 câu tự sửa", { soBai: x.nghe.soBai, tuSua: x.r.nghe.tuSua });
kiem(x.moc.moc.length === 1 && x.moc.moc[0].choCham === 1 && x.moc.moc[0].viet === 2, "Mốc: 1 bài, 1 câu còn chấm, 2 câu phần viết", x.moc.moc);
kiem(x.moc.moc[0].mon.join() === "Khoa học 1/1,Toán 2/3", "Mốc: Toán 2 trên 3 (câu điền cô chấm đủ điểm tính đúng), Khoa học 1 trên 1", x.moc.moc[0].mon);
kiem(!JSON.stringify(ch.rows).includes(MA), "dòng dữ liệu không còn mã học sinh sau khi gọi", null);

console.log("3. Bắt được chỗ lệch");
suaWeb = (ham, v) => (ham === "ln_doi_tai" ? { ...v, viec: { ...v.viec, NG1: { ...v.viec.NG1, bac: v.viec.NG1.bac + 1 } } } : v);
let y = await chay();
kiem(y.lech.some((l) => l.cho === "Nghe: việc NG1"), "bậc NG1 sai trên hồ sơ thì báo", y.lech);
suaWeb = (ham, v) => (ham === "ld_moc" ? v.map((b) => ({ ...b, mon: b.mon.map((m) => (m.mon === "Toán" ? { ...m, dung: m.dung + 1 } : m)) })) : v);
y = await chay();
kiem(y.lech.some((l) => l.cho === "Thẻ Mốc và thi thử"), "số đúng Toán của Mốc sai trên hồ sơ thì báo", y.lech);
suaWeb = (ham, v) => (ham === "ld_moc" ? [] : v);
y = await chay();
kiem(y.lech.some((l) => l.cho === "Thẻ Mốc và thi thử"), "Mốc thiếu trên hồ sơ thì báo", y.lech);
suaWeb = (ham, x) => x;

console.log("4. Cần cô để ý");
kiem(x.deY.choCham.length === 1 && x.deY.choCham[0].ten === "Mốc thử 1" && x.deY.choCham[0].soCau === 1, "báo bài Mốc chờ chấm quá 2 ngày (1 câu); Đề đầu vào mới nộp thì không", x.deY.choCham);
kiem(x.deY.boDo.length === 1 && x.deY.boDo[0].soCau === 2, "báo 1 lượt bỏ dở (đã trả lời 2 câu); lượt vừa bắt đầu thì không", x.deY.boDo);
{ // Bài viết Đề đầu vào chờ kỹ năng viết: chờ theo lịch (điều phối 13/12), không tính quá hạn; bài viết khác vẫn báo kèm loại bài.
  const cu = new Date(Date.now() - 5 * 864e5).toISOString();
  const rv = { goc: [], dang: [], viet: { vb: [], bai: [{ id: "b1", ten: "Đề đầu vào", duyet: false }, { id: "b2", ten: "Bài viết tuần 1", duyet: false }],
    luot: [{ bai: "b1", nop: cu, loaiDe: "dau_vao", cau: [{ loai: "tuluan", cd: "TV21" }] }, { bai: "b2", nop: cu, loaiDe: "bai_viet", cau: [{ loai: "tuluan", cd: null }] }] } };
  const dy = LOI.canDeY(rv);
  kiem(dy.theoLich.length === 1 && dy.theoLich[0].ten === "Đề đầu vào" && dy.choCham.length === 1 && dy.choCham[0].loai === "bai_viet",
    "bài viết Đề đầu vào: chờ theo lịch; bài viết tuần vẫn báo quá hạn", dy);
  const md = LOI.baoCao({ kq: [{ r: { ho_ten: "Bạn thử", ma_hs: "THU-X", goc: [] }, k: { soCau: 0, hoc: new Set() }, lech: [], deY: dy }], co: {}, lucKiem: "2026-12-13 19:30", banMoi: false, tongLech: 0 });
  kiem(/1 bài chờ cô chấm quá 2 ngày/.test(md) && /Bài viết tuần 1 \(bài viết\)/.test(md) && /1 bài viết Đề đầu vào chờ theo lịch kỹ năng viết/.test(md), "báo cáo tách hai nhóm, ghi loại bài", md.slice(md.indexOf("## Cần")));
}
const md = LOI.baoCao(ch, { nguon: "thử" });
kiem(md.includes("Cần cô để ý") && md.includes("Mốc thử 1") && md.includes("bỏ dở") && md.includes("khớp 100%"), "báo cáo có phần Cần cô để ý", md.slice(-600));
kiem(!md.includes(MA), "báo cáo không có mã học sinh", null);
const tt = LOI.tomTat(ch);
kiem(!JSON.stringify(tt).includes(MA) && tt.soLech === 0 && tt.soDeY >= 2, "tóm tắt không có mã, đếm đúng", tt);

console.log("5. Bảng kết quả");
await q(`insert into noi_bo.doi_chieu_lan (nguon, so_hs, so_lech, so_de_y, tom_tat, bao_cao) values ('may_chu',$1,$2,$3,$4,$5)`, [tt.soHs, tt.soLech, tt.soDeY, tt, md]);
for (const vai of ["anon", "authenticated"]) {
  let bi = false;
  await db.exec(`set role ${vai}`);
  try { await q(`select * from noi_bo.doi_chieu_lan`); } catch { bi = true; }
  await db.exec("reset role");
  kiem(bi, `${vai} không đọc được noi_bo.doi_chieu_lan`, null);
}
const dong = (await q(`select so_hs, so_lech, extract(epoch from now() - luc) < 60 moi from noi_bo.doi_chieu_lan order by luc desc limit 1`))[0];
kiem(dong.moi && dong.so_lech === 0, "máy chủ ghi được một dòng", dong);

console.log("6. Hàm gọi Edge Function");
await db.exec(`create schema if not exists vault; create table if not exists vault.decrypted_secrets (name text, decrypted_secret text);
  create schema if not exists net; create table if not exists net.goi_thu (url text, body jsonb, headers jsonb, han int);
  create or replace function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as
  $$ insert into net.goi_thu values (url, body, headers, timeout_milliseconds); select 7::bigint $$;`);
kiem((await q(`select noi_bo.doi_chieu_goi() x`))[0].x === null && (await q(`select count(*)::int n from net.goi_thu`))[0].n === 0, "chưa có bí mật: không gọi", null);
await q(`insert into vault.decrypted_secrets values ('doi_chieu_khoa', $1)`, ["k".repeat(40)]);
const id = (await q(`select noi_bo.doi_chieu_goi() x`))[0].x;
const g = (await q(`select * from net.goi_thu`))[0];
kiem(Number(id) === 7 && g.url === "https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/doi-chieu-ho-so" && g.headers["x-doi-chieu-khoa"] === "k".repeat(40) && g.han === 120000,
  "có bí mật: gọi đúng địa chỉ, kèm bí mật, chờ tối đa 120 giây", g);
kiem(g.body && g.body.thu === false, "lần chạy hẹn giờ: không xin thư thử", g.body);
await q(`delete from net.goi_thu`); await q(`select noi_bo.doi_chieu_goi(true)`);
kiem((await q(`select body from net.goi_thu`))[0].body.thu === true, "doi_chieu_goi(true): xin một thư thử", null);
{ const mig = fs.readFileSync(path.join(REPO, "supabase/migrations/20261220100001_doi_chieu_may_chu.sql"), "utf8");
  kiem(/cron\.schedule\('doi-chieu-ho-so', '0 16 \* \* \*'/.test(mig) && !/'5 \* \* \* \*'/.test(mig), "hẹn giờ 23:00 giờ Việt Nam (16:00 UTC) mỗi đêm (QĐ-104)", null); }
let bi = false;
await db.exec("set role anon");
try { await q(`select noi_bo.doi_chieu_goi()`); } catch { bi = true; }
await db.exec("reset role");
kiem(bi, "anon không gọi được noi_bo.doi_chieu_goi", null);

console.log("6b. Thư cho cô khi lệch (QĐ-099 câu 1, QĐ-104)");
{ const k = (ds) => ({ lucKiem: "2026-12-14 23:00", kq: ds.map(([ma, n]) => ({ r: { ma_hs: ma }, lech: Array.from({ length: n }, (_, i) => ({ cho: i ? "Nghe: việc NG1" : "Kỹ năng KN03" })) })) });
  kiem(LOI.thuBao(k([["HS-01", 0], ["HS-02", 0]])) === null, "khớp hết: không gửi thư", null);
  kiem(LOI.thuBao(k([["HS-01", 0], ["THU-CO", 2]])) === null, "chỉ bạn thử THU-… lệch: không gửi thư", null);
  const t = LOI.thuBao(k([["HS-01", 0], ["HS-04", 2], ["THU-CO", 1]]));
  kiem(t && /2 chỗ lệch \(HS-04\)/.test(t.tieuDe) && /HS-04: 2 chỗ \(Kỹ năng; Nghe\)/.test(t.chu) && /2 bạn/.test(t.chu) && !/THU-CO/.test(t.tieuDe + t.chu),
    "HS thật lệch: thư ghi mã HS, số chỗ, nhóm chỗ; không tính bạn thử", t);
  const tt = LOI.thuBao(k([["HS-01", 0]]), { thu: true });
  kiem(tt && tt.tieuDe.startsWith("[Thư thử]") && /khớp hết/.test(tt.tieuDe), "thư thử: gửi cả khi khớp", tt && tt.tieuDe);
  const tl = LOI.thuLoi("ld_ho_so: timeout", "2026-12-14 23:00");
  kiem(/không chạy được/.test(tl.tieuDe) && /timeout/.test(tl.chu), "chạy hỏng: thư báo không chạy được", tl.tieuDe);
  kiem([t, tt, tl].every((x) => !/[Mm]áy/.test(x.tieuDe + x.chu) && /Ong Vàng/.test(x.chu)), "thư do Ong Vàng báo, không để \"máy\" làm chủ ngữ (cô dặn 10/12)", null);
  const thuThat = LOI.thuBao({ ...ch, kq: ch.kq.map((x) => ({ ...x, r: { ...x.r, ma_hs: "HS-09" }, lech: [{ cho: "Kỹ năng KN01" }] })) });
  kiem(thuThat && !(thuThat.tieuDe + thuThat.chu).includes(MA), "thư không có mã riêng của học sinh", null);
  const ts0 = fs.readFileSync(path.join(REPO, "supabase/functions/doi-chieu-ho-so/index.ts"), "utf8");
  kiem(/thuBao\(kq/.test(ts0) && /guiThu\(thuLoi/.test(ts0) && /GMAIL_MAT_KHAU/.test(ts0) && /tt\.thu =/.test(ts0), "Edge Function gửi thư khi lệch hoặc hỏng, ghi kết quả gửi vào tóm tắt", null);
}

console.log("7. Nhập công cụ");
process.env.DOI_CHIEU_CHI_NHAP = "1";
const cc = await import(path.join(REPO, "cong-cu/ho-so/doi-chieu.mjs"));
kiem(typeof cc.bieuThucBanMoi === "function" && cc.bieuThucBanMoi().length > 1000, "doi-chieu.mjs nhập được, --ban-moi dựng được biểu thức", null);
const tv = await import(path.join(REPO, "cong-cu/ho-so/tinh-viet.mjs")), tu = await import(path.join(REPO, "cong-cu/ho-so/tinh-tu-vung.mjs"));
kiem(typeof tv.tinhViet === "function" && typeof tv.sangCon === "function" && typeof tu.soTuVung === "function", "tệp chuyển tiếp tinh-viet, tinh-tu-vung vẫn xuất đủ hàm", null);
{ // Bước 1 của cô (cong-cu/ho-so/may-chu/dat-khoa.sh): chạy lần đầu tạo khoá trong Vault, chạy lại thì thay, không lỗi trùng tên.
  await db.exec(`create table if not exists vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
    create or replace function vault.create_secret(s text, n text) returns uuid language sql as $f$ insert into vault.secrets (name, secret) values (n, s) returning id $f$;
    create or replace function vault.update_secret(i uuid, s text) returns void language sql as $f$ update vault.secrets set secret = s where id = i $f$;`);
  const sh = fs.readFileSync(path.join(REPO, "cong-cu/ho-so/may-chu/dat-khoa.sh"), "utf8");
  const khoi = sh.slice(sh.indexOf('<<SQL\n') + 6, sh.indexOf("\nSQL\n")).replace(/\\\$/g, "$");
  await db.exec(khoi.replace(/\$K/g, "a".repeat(64)));
  await db.exec(khoi.replace(/\$K/g, "b".repeat(64)));
  const v = await q(`select secret from vault.secrets where name = 'doi_chieu_khoa'`);
  kiem(v.length === 1 && v[0].secret === "b".repeat(64) && sh.indexOf("db query") < sh.indexOf("secrets set") && /trap 'rm -f/.test(sh) && /umask 077/.test(sh),
    "đặt khoá chạy lại được (Vault thay khoá cũ), ghi Vault trước bí mật hàm, tệp tạm luôn xoá", v);
}
const ts = fs.readFileSync(path.join(REPO, "supabase/functions/doi-chieu-ho-so/index.ts"), "utf8");
kiem(!/cau-hinh\.js/.test(ts) && /SUPABASE_URL/.test(ts) && /AbortSignal\.timeout/.test(ts), "Edge Function chỉ gọi đúng địa chỉ của dự án (SUPABASE_URL), có thời hạn", null);
kiem(/from "\.\.\/_shared\/ho-so\/doi-chieu-loi\.mjs"/.test(ts) && !/from "node:/.test(fs.readFileSync(path.join(REPO, "supabase/functions/_shared/ho-so/doi-chieu-loi.mjs"), "utf8")),
  "Edge Function dùng chung lõi; lõi không dùng thư viện Node", null);

console.log(`\nKết quả: ${dat} đạt, ${loi} sai.`);
process.exit(loi ? 1 : 0);
