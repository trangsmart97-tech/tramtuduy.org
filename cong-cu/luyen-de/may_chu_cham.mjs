// BẢN CHẤM (thu_cham_tra): như may_chu.mjs, thêm bảng auth.users giả và CHAM_MAU=1 nộp sẵn bài của 3 bạn thử để chụp màn chấm, gửi kết quả.
// Máy chủ thử: phát trang luyende (hoặc luyennghe) và đóng vai Supabase (chỉ phần /rest/v1/rpc/ld_*, ln_*), dữ liệu trong PGlite.
// Đáp án bài nghe: nạp mọi tệp supabase/.temp/dang-nghe-*.sql (do dang_bai_nghe.mjs viết) có sẵn lúc khởi động.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import http from "http"; import fs from "fs"; import path from "path";
const [, , REPO, DA, WEB] = process.argv, CONG = Number(process.env.CONG || 8767);
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
// Đối số 6, 7 (tuỳ chọn): tệp đề và tệp đáp án khác đề mẫu, đường dẫn tính từ thư mục dự án.
// Đối số 8 (tuỳ chọn): số phút nữa thì Phần 2 mở theo giờ chung (thử "moLuc").
const tepDe = process.argv[5] || "de-mau (1).json", tepDa = process.argv[6] || "de-mau.dapan.json";
const doc = p => JSON.parse(fs.readFileSync(path.isAbsolute(p) ? p : path.join(DA, p), "utf8"));
const de = doc(tepDe), da = doc(tepDa);
if (process.env.XAO || process.argv[8] === "xao") de.xaoPhuongAn = true;
const nhan = { "Toán": "TO04", "Tiếng Anh": "TA03", "Tiếng Việt": "TV02", "Khoa học": "KH01", "Lịch sử và Địa lý": "LS03" };
for (const k of Object.values(da.cau)) { k.chuDe = k.chuDe || nhan[k.nhom]; k.kyNang = k.kyNang || "KN01"; k.bloom = k.bloom || "Hiểu"; }
// Đối số 13 = "gioRieng": giờ bắt đầu muộn nhất là 30 phút nữa (thử QĐ-018).
if (process.argv[13] === "gioRieng") de.batDauMuonNhat = new Date(Date.now() + 30 * 60000).toISOString().replace(/\.\d+Z$/, "Z");
// Đối số 12 = "anTho": đánh dấu khối bài đọc đầu tiên "anSauThi": true (thử khối ẩn sau giờ thi).
if (process.argv[12] === "anTho") { const k = de.phan.flatMap(p => p.muc).find(m => m.loai === "doan"); if (k) k.anSauThi = true; }
// Đối số 11 = "nopAnh": thử giờ gửi ảnh với giờ rút ngắn (Phần 1: nửa phút, phần cuối: 1 phút làm + 2 phút gửi ảnh).
if (process.argv[11] === "nopAnh") {
  const cuoi = de.phan[de.phan.length - 1];
  de.phan[0].phut = 0.5; cuoi.phut = 1; cuoi.phutNopAnh = 2;
  // Câu tl4 cần ảnh và có tên như trong đề; thêm câu tự luận tl5 không cần ảnh.
  const tl4 = cuoi.muc.find(m => m.id === "tl4"); if (tl4) { tl4.canAnh = true; tl4.tenCau = "Bài 3"; }
  cuoi.muc.push({ loai: "tuluan", id: "tl5", diem: 2, cau: "Câu tự luận không cần ảnh (thử)." });
  da.cau.tl5 = { loai: "tuluan", diem: 2, nhom: "Tiếng Việt", chuDe: "TV02", kyNang: "KN01", bloom: "Hiểu" };
}
// Đối số 10 (tuỳ chọn): số phút nữa thì Phần 1 đóng chung cho mọi bạn (thử "dongLuc").
if (process.argv[10]) de.phan[0].dongLuc = new Date(Date.now() + Number(process.argv[10]) * 60000).toISOString();
if (process.argv[7] && de.phan[1]) de.phan[1].moLuc = new Date(Date.now() + Number(process.argv[7]) * 60000).toISOString();
const maDe = /^[a-z0-9-]+$/.test(de.ma || "") ? de.ma : "de-mau";
await db.query(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, ma_phong, noi_dung) values ($4,$1,'dau_vao', now() - interval '5 min', now() + make_interval(mins => $3), '1234', $2)`, [de.tieuDe, de, Number(process.argv[9] || process.env.PHUT_DONG || 120), maDe]);
await db.query(`insert into public.dap_an_de values ($1, $2)`, [maDe, da]);
console.log("ma de: " + maDe);
// Biến THU_MUC (tuỳ chọn): nạp thêm mọi đề trong thư mục ấy bằng đúng tệp SQL dang_de.mjs đã viết, mở ngay, đóng sau PHUT_DONG phút.
if (process.env.THU_MUC) for (const f of fs.readdirSync(process.env.THU_MUC).filter(f => /^[a-z0-9-]+\.json$/.test(f))) {
  const m = f.replace(/\.json$/, ""), sqlTep = path.join(REPO, `supabase/.temp/dang-de-${m}.sql`);
  if (!fs.existsSync(sqlTep)) { console.log("chưa có tệp SQL cho " + m); continue; }
  await db.exec(fs.readFileSync(sqlTep, "utf8"));
  await db.query(`update public.de_thi set mo = now() - interval '1 min', dong = now() + make_interval(mins => $2) where ma = $1`, [m, Number(process.env.PHUT_DONG || 120)]);
  console.log("nạp đề " + m);
}
// Đề mẫu công khai (mã kết thúc bằng "-mau") mở cho chế độ làm thử ?thu=1.
await db.exec(`update public.de_thi set cong_khai = true where ma like '%-mau'`);
const temp = path.join(REPO, "supabase/.temp");
if (fs.existsSync(temp)) for (const f of fs.readdirSync(temp).filter(f => /^dang-nghe-.*\.sql$/.test(f))) { await db.exec(fs.readFileSync(path.join(temp, f), "utf8")); console.log("nạp bài nghe " + f); }
// Thử Tầng 3 theo tuần và màn trước giờ thi (cô Trang 05/12):
//   SQL_THEM: các tệp SQL dang_de.mjs viết trong supabase/.temp, cách nhau bởi “:”, nạp nguyên giờ (tầng 3 theo tuần).
//   TUAN1_LUI=n: coi như tuần 1 bắt đầu từ n ngày trước. DE_MO_SAU=ma:phut: đề ấy mở sau chừng ấy phút, đóng sau 120 phút nữa.
//   Thêm bạn thường THU-01 (mã thu0hocsinh0000000000000001) và THU-CO (mã thu0cothu0000000000000000001, xem trước).
if (process.env.SQL_THEM) for (const f of process.env.SQL_THEM.split(":")) { await db.exec(fs.readFileSync(path.join(temp, f), "utf8")); console.log("nạp " + f); }
// Tầng 3 mới (cô Trang duyệt 06/12): T3_MOI=<thư mục đề, ví dụ “08 CHỜ ĐĂNG WEB/TUẦN 3”> nạp mọi tang3-*.json kèm đáp án và hình;
//   giờ làm bài của lớp hết sau LOP_PHUT phút (mặc định 60). Thêm THU-02, THU-03 cùng lớp với THU-01 để thử “chờ cả lớp”.
if (process.env.T3_MOI) {
  const thu = path.isAbsolute(process.env.T3_MOI) ? process.env.T3_MOI : path.join(DA, process.env.T3_MOI);
  for (const f of fs.readdirSync(thu).filter(f => /^tang3-tuan-[0-9]+-[a-z-]+-[0-9]+\.json$/.test(f))) {
    const m = f.replace(/\.json$/, ""), d3 = doc(path.join(thu, f)), a3 = doc(path.join(thu, m + ".dapan.json"));
    await db.query(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tang3', 2, $3, now(), now() + interval '1 day', $4)`, [m, d3.tieuDe, Number(m.match(/tuan-([0-9]+)/)[1]), d3]);
    await db.query(`insert into public.dap_an_de values ($1, $2)`, [m, a3]);
    for (const q of d3.phan.flatMap(p => p.muc)) if (q.hinh && fs.existsSync(path.join(thu, q.hinh)))
      await db.query(`insert into public.tep_de (ma_de, ten, loai, du_lieu) values ($1, $2, 'image/png', $3) on conflict do nothing`, [m, q.hinh, fs.readFileSync(path.join(thu, q.hinh))]);
    await db.query(`update public.de_thi set lop_mo = now() - interval '10 minutes', lop_dong = now() + make_interval(mins => $2) where ma = $1`, [m, Number(process.env.LOP_PHUT || 60)]);
    console.log("nạp Tầng 3 mới " + m);
  }
}
if (process.env.TUAN1_LUI) await db.exec(`create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date - ${Number(process.env.TUAN1_LUI)} $$;
  update public.de_thi set tuan = tuan where loai = 'tang3';`);
if (process.env.DE_MO_SAU) { const [m, p] = process.env.DE_MO_SAU.split(":"); await db.query(`update public.de_thi set mo = now() + make_interval(mins => $2), dong = now() + make_interval(mins => $2 + 120) where ma = $1`, [m, Number(p)]); }
await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-01', 'Nguyễn Thử Một', 'Một', 'lop5'), ('THU-CO', 'Cô Thử', 'Cô', 'lop5');
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh0000000000000001' from public.hoc_sinh where ma_hs = 'THU-01';
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0cothu0000000000000000001' from public.hoc_sinh where ma_hs = 'THU-CO';`);
if (process.env.T3_MOI) await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-02', 'Trần Thử Hai', 'Hai', 'lop5'), ('THU-03', 'Lê Thử Ba', 'Ba', 'lop5');
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh000000000000000' || right(ma_hs, 1) from public.hoc_sinh where ma_hs in ('THU-02', 'THU-03');`);
await db.exec(`insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0an0000000000000000000001' from public.hoc_sinh where ma_hs = 'MAU-02';
               insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0binh00000000000000000002' from public.hoc_sinh where ma_hs = 'MAU-03';
               set role anon;`);
// Một cô thử (quản trị) để thử trang Luyện đề trên cổng: mọi lần gọi ld_co_* đóng vai cô này. Chỉ có trên máy thử.
await db.exec(`reset role; insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô thử', 'giang_day', true); set role anon;`);
// Biến THEO_DOI_MAU (tuỳ chọn): hai bạn giả (không phải học sinh mẫu) có ô theo dõi ba tuần gần nhất, để xem bảng của cô.
if (process.env.THEO_DOI_MAU) await db.exec(`reset role;
  insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-TD1', 'Bạn Thử Một', 'lop5'), ('THU-TD2', 'Bạn Thử Hai', 'lop5');
  insert into public.theo_doi_tuan (hoc_sinh_id, tuan_ngay, gio_ngu, phut_hoc, nang_luong, nguoi_dien)
  select h.id, noi_bo.tn_tuan(now()) - 7 * g, case when h.ma_hs = 'THU-TD1' then 8 else 9.5 end, 60 + 15 * g,
         case when h.ma_hs = 'THU-TD1' then 2 else 4 end, case when g = 1 then 'phu_huynh' else 'hoc_sinh' end
  from public.hoc_sinh h, generate_series(0, 2) g where h.ma_hs like 'THU-TD%';
  set role anon;`);
if (process.env.CHAM_MAU) {
  await db.exec(`reset role; insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-02', 'Trần Thử Hai', 'Hai', 'lop5'), ('THU-03', 'Lê Thử Ba', 'Ba', 'lop5') on conflict do nothing;
    insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh000000000000000' || right(ma_hs, 1) from public.hoc_sinh where ma_hs in ('THU-02', 'THU-03') on conflict do nothing;
    insert into public.gia_dinh (email, hoc_sinh_id) select 'me.thu1@vi-du.test', id from public.hoc_sinh where ma_hs = 'THU-01';`);
  const VAN = { van01: "Bạn nhỏ thấy cánh đồng lúa chín vàng như một tấm thảm.", van02: "Từ “lấp lánh” gợi ánh nắng trên mặt sông.", van03: "Câu văn dùng phép so sánh.", van04: "Em thích hình ảnh cây đa đầu làng.",
    van05: "Quê em có con sông nhỏ chảy qua. Mỗi sáng, em cùng bà ra bến sông giặt áo. Nước sông trong veo, nhìn rõ cả những viên sỏi nhỏ…", toan04: "Số học sinh lớp 5A là 36 : 4 × 3 = 27 (bạn). Đáp số: 27 bạn." };
  const traLoi = (muc) => { const t = {}; for (const [k, v] of Object.entries(da.cau)) {
    if (v.loai === "chon") t[k] = muc > 0 ? Number(v.dung) : (Number(v.dung) + 1) % 4;
    else if (v.loai === "dien") t[k] = muc > 1 && Array.isArray(v.dapAn) ? String(v.dapAn[0]) : "khác đáp án";
    else t[k] = VAN[k] || "I like to go to the park with my family on Sunday."; } return t; };
  await db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`);
  for (const [ma, muc] of [["thu0hocsinh0000000000000001", 2], ["thu0hocsinh0000000000000002", 1], ["thu0hocsinh0000000000000003", 2]]) {
    await db.query(`select public.ld_bat_dau($1, $2, '1234')`, [ma, maDe]);
    await db.query(`select public.ld_nop($1, $2, $3::jsonb, '[]'::jsonb)`, [ma, maDe, JSON.stringify(traLoi(muc))]);
  }
  // Cô thử chấm hết bài của bạn Một, chấm dở bài của bạn Hai; bài bạn Ba để nguyên.
  await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"co.thu@vi-du.test"}',false);`);
  const NX = { van05: "Bài viết có mở bài rõ, kể được việc làm cùng bà. Lần sau bạn thêm một câu nói cảm xúc ở kết bài nhé.", toan04: "Lời giải đúng, trình bày gọn." };
  for (const r of (await db.query(`select t.id, t.ma_cau, t.diem_toi_da, h.ma_hs from public.cham_tay t join public.luot_thi l on l.bai_lam_id = t.bai_lam_id join public.hoc_sinh h on h.id = l.hoc_sinh_id where h.ma_hs in ('THU-01','THU-02') order by h.ma_hs, t.ma_cau`)).rows) {
    if (r.ma_hs === "THU-02" && !/^anh/.test(r.ma_cau)) continue;
    const d = Number(r.diem_toi_da), diem = /^van05|toan04/.test(r.ma_cau) ? d - 2 : d;
    await db.query(`select public.ld_co_cham($1::uuid, $2::numeric, $3)`, [r.id, diem, NX[r.ma_cau] || null]);
  }
  await db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`);
  console.log("đã nộp sẵn 3 bài thử");
}
const KIEU = { p_cac: "jsonb", p_lan: "int", p_tu_nop: "boolean", p_chep: "boolean", p_tra_loi: "jsonb", p_su_kien: "jsonb", p_phan: "int", p_id: "uuid", p_diem: "numeric", p_hoc_sinh: "uuid", p_doi: "boolean", p_lan_nghe: "int", p_du_hop: "boolean", p_danh_gia: "boolean", p_gio_ngu: "numeric", p_phut_hoc: "int", p_nang_luong: "int", p_so_tuan: "int", p_phut: "numeric", p_chi_tiet: "jsonb", p_loi: "jsonb" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
let hang = Promise.resolve();
http.createServer((q, a) => {
  const u = q.url.split("?")[0];
  if (q.method === "OPTIONS") { a.writeHead(204, CORS); return a.end(); }
  if (q.method === "POST" && /^\/rest\/v1\/rpc\/(l[dn]|dk|td|tn)_/.test(u)) {
    let than = ""; q.on("data", c => than += c); q.on("end", () => { hang = hang.then(async () => {
      const ham = u.slice(13).replace(/[^a-z0-9_]/g, ""), d = JSON.parse(than || "{}"), ts = [], gt = [];
      for (const [k, v] of Object.entries(d)) { gt.push(typeof v === "object" && v !== null ? JSON.stringify(v) : v); ts.push(`${k.replace(/[^a-z_]/g, "")} => $${gt.length}::${KIEU[k] || "text"}`); }
      const laCo = /^(ld|dk|td|tn)_co_/.test(ham);
      try {
        if (laCo) await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"co.thu@vi-du.test"}',false);`);
        const r = await db.query(`select public.${ham}(${ts.join(", ")}) as r`, gt);
        a.writeHead(200, { "Content-Type": "application/json", ...CORS }); a.end(JSON.stringify(r.rows[0].r));
      } catch (e) { a.writeHead(400, { "Content-Type": "application/json", ...CORS }); a.end(JSON.stringify({ message: e.message })); }
      finally { if (laCo) await db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`); }
    }); }); return;
  }
  if (u === "/cau-hinh.js") { a.writeHead(200, { "Content-Type": "text/javascript" }); return a.end(`var CAU_HINH = { supabase: "", khoaCongKhai: "thu" };`); }
  const tep0 = path.join(WEB, decodeURIComponent(u === "/" ? "index.html" : u)), tep = fs.existsSync(tep0) && fs.statSync(tep0).isDirectory() ? path.join(tep0, "index.html") : tep0;
  if (!tep.startsWith(WEB) || !fs.existsSync(tep)) { a.writeHead(404); return a.end(); }
  const KIEU_TEP = { webp: "image/webp", html: "text/html; charset=utf-8", json: "application/json; charset=utf-8", js: "text/javascript", css: "text/css; charset=utf-8", png: "image/png", mp3: "audio/mpeg", mp4: "video/mp4", wav: "audio/wav", m4a: "audio/mp4" };
  a.writeHead(200, { "Content-Type": KIEU_TEP[tep.split(".").pop()] || "text/plain; charset=utf-8" }); a.end(fs.readFileSync(tep));
}).listen(CONG, () => console.log("san sang " + CONG));
