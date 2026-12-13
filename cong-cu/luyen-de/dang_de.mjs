// Đưa một đề từ "08 CHỜ ĐĂNG WEB/" lên luyende (Supabase).
//
//   node dang_de.mjs --de "<thư mục dự án>/08 CHỜ ĐĂNG WEB/de-dau-vao.json" \   (đề Tầng 3 tang3-tuan-n-…: không cần --mo, --dong)
//                                                                              (Cốt lõi cot-loi-tuan-n-<môn>: cũng không cần)
//     --mo 2026-12-09T19:45+07:00 --dong 2026-12-09T21:15+07:00 [--ma-phong 1234] [--loai dau_vao] [--tuan 0] [--do-tin-cay 1]
//     [--doi-gio] [--doi-tieu-de]
//
// Đề ĐÃ CÓ trên máy chủ (đăng lại để sửa nội dung): giữ nguyên giờ mở, giờ đóng, mã phòng thi và tiêu đề đang có
// (giờ Tầng 3 đã xếp theo lịch thật từng môn). Chỉ đổi khi ghi rõ: --doi-gio (giờ mở, giờ đóng, mã phòng thi
// lấy từ lệnh hoặc tệp đề), --doi-tieu-de (tiêu đề lấy từ tệp đề). Đề chưa có thì tạo mới với giờ và tiêu đề như cũ.
//
// Tệp đáp án là tệp cùng tên đuôi .dapan.json đặt cạnh (đổi bằng --dap-an). Hình và bản ghi đọc theo đường dẫn
// ghi trong đề (ví dụ "hinh/dau-vao-tn03.svg"), tính từ thư mục của tệp đề.
//
// Công cụ làm bốn việc, chưa đưa gì lên mạng:
//   1. Chỉ nhận tệp nằm trong "08 CHỜ ĐĂNG WEB/" (luật 5 của bản chốt). Muốn thử tệp nháp thì thêm --thu.
//   2. Kiểm đề bằng đúng hàm noi_bo.ld_kiem_de trên Postgres cục bộ (lược đồ và danh mục của kho này). Có lỗi thì dừng.
//   3. Kiểm đủ tệp hình và bản ghi; hình phải rõ trên điện thoại (SVG có viewBox, PNG rộng từ 800 điểm ảnh, ≤ 1 MB).
//   4. Viết một tệp SQL vào supabase/.temp/ (thư mục không vào git, vì tệp chứa đáp án). Tệp SQL tự kiểm đề lần nữa
//      trên máy chủ và huỷ cả lần đăng nếu có lỗi; đề đã có lượt thi thì không cho ghi đè.
// Đưa lên thật: chạy lệnh in ra ở cuối (supabase db query), chỉ khi cô Trang đã cho phép.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url";

const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const thamSo = {};
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i];
  if (!k.startsWith("--")) continue;
  const v = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true;
  thamSo[k.slice(2)] = v;
}
const dung = (chu) => { console.error("DỪNG: " + chu); process.exit(1); };
if (!thamSo.de) dung("cần --de (và --mo, --dong nếu tệp đề không ghi moDe, dongDe). Xem đầu tệp này.");

const tepDe = path.resolve(thamSo.de);
const tepDa = path.resolve(thamSo["dap-an"] || tepDe.replace(/\.json$/, ".dapan.json"));
if (!thamSo.thu && !tepDe.split(path.sep).includes("08 CHỜ ĐĂNG WEB")) dung("tệp đề không nằm trong “08 CHỜ ĐĂNG WEB/”. Chỉ đề đã duyệt mới được đăng (thêm --thu nếu chỉ thử).");
for (const t of [tepDe, tepDa]) if (!fs.existsSync(t)) dung("không thấy " + t);
const de = JSON.parse(fs.readFileSync(tepDe, "utf8"));
const da = JSON.parse(fs.readFileSync(tepDa, "utf8"));
const ma = de.ma;
if (!/^[a-z0-9-]+$/.test(ma || "")) dung("tệp đề thiếu “ma” hoặc mã có chữ ngoài a-z, 0-9, gạch nối.");
if (da.ma && da.ma !== ma) dung(`mã đề trong tệp đáp án (${da.ma}) khác tệp đề (${ma}).`);

const moc = (s, ten) => { const t = Date.parse(s); if (isNaN(t) || !/[+-]\d\d:?\d\d$|Z$/.test(s)) dung(`--${ten} phải ghi kèm múi giờ, ví dụ 2026-12-09T19:45+07:00`); return new Date(t).toISOString(); };
// Tầng 3 (cô Trang 05/12): không còn giờ mở, giờ đóng riêng. Tuần n mở 00:00 thứ Hai của tuần ấy (tuần 1 = 14/12/2026),
// mở tới 31/07/2027; trigger dat_gio_tang3 trên máy chủ đặt lại đúng như vậy dù lệnh ghi giờ khác.
{
  const n = Number((ma.match(/^tang3-tuan-(\d+)-/) || [])[1]);
  if (n && !thamSo.mo && !de.moDe) {
    thamSo.mo = new Date(Date.UTC(2026, 11, 13, 17) + (n - 1) * 7 * 86400000).toISOString();
    thamSo.dong = thamSo.dong || "2027-07-31T23:59:00+07:00";
  }
}
// Cốt lõi (QĐ-094, QĐ-103): mã cot-loi-tuan-n-<môn>, môn là toan, tieng-anh, tieng-viet, khoa-hoc, ls-dl (S4 chỉ tính đúng dạng này).
// Mở 08:00 thứ Sáu tuần n (tuần 1 = 18/12/2026; từ tuần 8 lùi hai tuần nghỉ Tết như noi_bo.ld_mo_tuan), mở tới 31/07/2027,
// làm lại nhiều lần (migration 20261219210001). Ba bài cũ mã cot-loi-tuan-n (không có môn) đã đóng theo QĐ-103 Q4.
const MON_COT_LOI = ["toan", "tieng-anh", "tieng-viet", "khoa-hoc", "ls-dl"];
const laCotLoi = new RegExp(`^cot-loi-tuan-[1-9]\\d*-(${MON_COT_LOI.join("|")})$`).test(ma);
if (/^cot-loi-/.test(ma) && !laCotLoi)
  dung(`mã ${ma} chưa đúng dạng cot-loi-tuan-n-<môn> (môn: ${MON_COT_LOI.join(", ")}). Ba bài cũ cot-loi-tuan-n đã đóng (QĐ-103), không đăng lại.`);
if (laCotLoi) {
  const n = Number(ma.match(/^cot-loi-tuan-(\d+)-/)[1]);
  if (!thamSo.mo && !de.moDe) thamSo.mo = new Date(Date.UTC(2026, 11, 18, 1) + ((n - 1) * 7 + (n >= 8 ? 14 : 0)) * 86400000).toISOString();
  if (!thamSo.dong && !de.dongDe) thamSo.dong = "2027-07-31T23:59:00+07:00";
}
// Giờ mở, giờ đóng: lấy từ lệnh (--mo, --dong) nếu có, không thì từ tệp đề ("moDe", "dongDe").
if (!thamSo.mo && !de.moDe) dung("thiếu giờ mở: ghi --mo hoặc \"moDe\" trong tệp đề.");
if (!thamSo.dong && !de.dongDe) dung("thiếu giờ đóng: ghi --dong hoặc \"dongDe\" trong tệp đề.");
const mo = moc(thamSo.mo || de.moDe, "mo"), dong = moc(thamSo.dong || de.dongDe, "dong");
const phutAnh = Number((de.phan || []).slice(-1)[0]?.phutNopAnh) || 0;
if (dong <= mo) dung("--dong phải sau --mo.");
// Bài Cốt lõi (loại tu_kiem): "khongBamGio": true, không bấm giờ, số câu tuỳ phiên Cốt lõi (QĐ-103 Q1, bỏ luật 10 câu của QĐ-063).
// Phần nào không ghi "phut" thì lấy trọn khoảng mở đề; mọi câu phải để máy chấm (không câu "tuluan"), bạn xem đáp án ngay khi nộp.
const laTuKiem = thamSo.loai ? thamSo.loai === "tu_kiem" : laCotLoi;
if (laTuKiem && !laCotLoi) dung(`bài tự kiểm (tu_kiem) phải có mã cot-loi-tuan-n-<môn> (môn: ${MON_COT_LOI.join(", ")}); mã ${ma} chưa đúng dạng.`);
if (laTuKiem) {
  if (de.khongBamGio !== true) dung(`đề tự kiểm ${ma} phải ghi "khongBamGio": true ở gốc tệp đề.`);
  const cuaSo = Math.floor((Date.parse(dong) - Date.parse(mo)) / 60000);
  for (const p of de.phan || []) {
    if (p.phutNopAnh) dung(`đề tự kiểm ${ma}: không dùng "phutNopAnh".`);
    if (p.phut === undefined) p.phut = cuaSo;
    for (const m of p.muc || []) if (m.loai === "tuluan") dung(`đề tự kiểm ${ma}: câu ${m.id} là "tuluan"; bài tự kiểm chỉ có câu máy chấm (chon, dien, viet).`);
  }
  // Làm lại thì đảo thứ tự câu (lần 1 giữ thứ tự gốc; trang thi xếp theo mã riêng của bạn và số lần, xem thi.html xepCau).
  // Câu trả lời lưu theo mã câu; nếu tệp đề bật "xaoPhuongAn" thì lựa chọn vẫn lưu theo số gốc của phương án, nên máy chấm không đổi.
  // Muốn giữ thứ tự câu khi làm lại thì tệp đề ghi "xaoCau": false.
  if (de.xaoCau === undefined) de.xaoCau = true;
} else if (de.khongBamGio) dung(`chỉ bài Cốt lõi (mã cot-loi-tuan-n-<môn>) mới được ghi "khongBamGio".`);
else if (de.xaoCau) dung(`chỉ bài Cốt lõi (mã cot-loi-tuan-n-<môn>) mới được ghi "xaoCau".`);
const tongPhut = (de.phan || []).reduce((s, p) => s + Number(p.phut || 0), 0) + phutAnh;
if ((Date.parse(dong) - Date.parse(mo)) / 60000 < tongPhut) console.warn(`LƯU Ý: khoảng mở đề ngắn hơn tổng thời gian các phần (${tongPhut} phút).`);
const loai = thamSo.loai || (laTuKiem ? "tu_kiem" : ma === "dau-vao" ? "dau_vao" : /^moc-/.test(ma) ? "moc" : /^thuc-chien/.test(ma) ? "thuc_chien" : /^tang3-/.test(ma) ? "tang3" : /^bai-viet-/.test(ma) ? "bai_viet" : "de");
// Đề có giám sát (đầu vào, Mốc, Thực chiến) không xáo phương án: cô chữa bài theo chữ cái, bản giấy phải khớp bản web
// (tầng 5 lần 2, đề đầu vào, việc 12). Công cụ không bao giờ tự bật xáo; tệp đề tự bật thì dừng, trừ khi cô đã cho phép.
if (de.xaoPhuongAn && ["dau_vao", "moc", "thuc_chien"].includes(loai) && !thamSo["co-cho-xao"])
  dung(`đề ${ma} (loại ${loai}) đang bật xaoPhuongAn. Đề có giám sát giữ nguyên thứ tự phương án. Chỉ thêm --co-cho-xao khi cô Trang đã quyết khác.`);
// QĐ-098 (13/12): Tầng 3, Bài viết, Mốc, đề luyện đóng lúc 31/07/2027 23:59 để các tuần đã qua luôn làm lại được.
// Cốt lõi (tu_kiem) cũng vậy: cô Trang chốt chiều 13/12 "mở mãi để làm lại". Muốn đóng sớm hơn phải ghi rõ --cho-dong-som (khi cô đã quyết).
const DONG_CUOI = "2027-07-31T16:59:00.000Z", LOAI_DONG_CUOI = ["tang3", "bai_viet", "moc", "de", "tu_kiem"];
// Mốc (QĐ-102 G10): "dongDe" hay --dong là giờ KẾT THÚC BUỔI THI CHÍNH THỨC. Máy ghi giờ buổi thi vào lop_mo, lop_dong
// và để đề mở tới 31/07/2027 cho bạn làm lại "luyện thêm"; lần thi trong giờ chính thức (lần 1) là số đo của hồ sơ.
const laMoc = loai === "moc";
if (laMoc && Date.parse(dong) >= Date.parse(DONG_CUOI))
  dung(`đề Mốc ${ma}: "dongDe" (hoặc --dong) là giờ kết thúc buổi thi chính thức, không phải 31/07/2027. Máy tự để đề mở tới 31/07/2027 cho bạn làm lại.`);
const lopMo = laMoc ? mo : null, lopDong = laMoc ? dong : null, dongGhi = laMoc ? DONG_CUOI : dong;
if (!laMoc && LOAI_DONG_CUOI.includes(loai) && Date.parse(dong) < Date.parse(DONG_CUOI) && !thamSo["cho-dong-som"])
  dung(`đề ${ma} (loại ${loai}) đóng lúc ${dong}, sớm hơn 2027-07-31T23:59:00+07:00 (QĐ-098). Sửa "dongDe" hoặc --dong; chỉ thêm --cho-dong-som khi cô Trang đã quyết khác.`);
const doTinCay = Number(thamSo["do-tin-cay"] || (loai === "tang3" || loai === "tu_kiem" ? 2 : loai === "bai_viet" ? 3 : 1));
// Bài viết ở nhà (QĐ-048): bạn gõ hoặc nộp ảnh bài viết tay, nên đề phải có câu "tuluan"; "soAnhToiDa" từ 1 đến 10.
{
  const moiCau = (de.phan || []).flatMap((p) => p.muc || []);
  if (loai === "bai_viet" && !moiCau.some((m) => m.loai === "tuluan")) dung(`đề bài viết ${ma} chưa có câu "tuluan" (ô gõ bài và ô nộp ảnh).`);
  for (const m of moiCau) if (m.soAnhToiDa !== undefined) {
    if (m.loai !== "tuluan") dung(`câu ${m.id}: "soAnhToiDa" chỉ dùng cho câu "tuluan".`);
    if (!Number.isInteger(m.soAnhToiDa) || m.soAnhToiDa < 1 || m.soAnhToiDa > 10) dung(`câu ${m.id}: "soAnhToiDa" phải là số nguyên từ 1 đến 10.`);
  }
}
const tuan = thamSo.tuan !== undefined ? Number(thamSo.tuan) : (Number((ma.match(/tuan-(\d+)/) || [])[1]) || null);

// Bài đọc hiện lại sau giờ thi: với đề có giám sát, người đăng phải xem danh sách và ghi --da-xem-bai-doc mới đăng được,
// vì bài đọc có thể là tác phẩm chưa có quyền đăng (tầng 5 lần 3, đề đầu vào, việc 11).
{
  const hienLai = de.phan.flatMap((p) => p.muc.filter((m) => m.loai === "doan" && m.anSauThi !== true && m.anSauKetQua !== true));
  if (hienLai.length && ["dau_vao", "moc", "thuc_chien"].includes(loai) && !thamSo["da-xem-bai-doc"]) {
    console.error("Các bài đọc sau sẽ HIỆN LẠI ở màn hình kết quả sau giờ thi:");
    hienLai.forEach((m) => console.error(`  - “${(m.tieuDe || "không tên").slice(0, 80)}”`));
    dung(`bài nào chưa có quyền đăng thì nhờ người soạn ghi "anSauThi": true ở khối ấy. Đã xem và đúng thì chạy lại kèm --da-xem-bai-doc.`);
  }
}

// 2. Kiểm đề trên Postgres cục bộ. Dựng phần auth giống Supabase (như thu.mjs): migration mới có đọc auth.users.
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) {
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); }
  catch (e) { dung(`không dựng được lược đồ cục bộ ở migration ${f}: ${e.message}. Báo phiên Sửa lỗi web.`); }
}
// Kho thật chỉ còn ln_nop 6 tham số (kiểm pg_proc 12/12), như thu.mjs.
await db.exec(`drop function if exists public.ln_nop(text, text, jsonb, int)`);
await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed/01_danh_muc.sql"), "utf8"));
const loi = (await db.query(`select noi_bo.ld_kiem_de($1,$2) l`, [de, da])).rows.map((r) => r.l);
if (loi.length) { console.error(`Đề ${ma} có ${loi.length} lỗi:`); loi.forEach((l) => console.error("  - " + l)); dung("sửa tệp đề rồi chạy lại."); }

// 3. Tệp hình và bản ghi
const LOAI_TEP = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg" };
const tenTep = new Set();
for (const p of de.phan) for (const m of p.muc) for (const k of ["hinh", "audio"]) if (m[k] !== undefined) {
  if (typeof m[k] !== "string" || !m[k].trim()) dung(`câu ${m.id || "(khối bài đọc)"}: trường "${k}" phải là đường dẫn tệp, ví dụ "hinh/${ma}-c5.svg".`);
  tenTep.add(m[k]);
}
const laHinh = (ten) => /\.(svg|png|jpe?g|webp)$/i.test(ten);
// Hình phải rõ trên điện thoại (QĐ-048): SVG có viewBox để co giãn; PNG rộng từ 800 điểm ảnh; mỗi hình tối đa 1 MB.
const kiemHinh = (ten, b) => {
  if (b.length > 1_000_000) dung(`hình “${ten}” nặng ${Math.round(b.length / 1024)} KB, quá 1 MB: điện thoại tải chậm. Nén lại hoặc dùng SVG.`);
  const duoi = path.extname(ten).toLowerCase();
  if (duoi === ".svg") {
    const s = b.toString("utf8");
    if (!/<svg[\s\S]*?viewBox\s*=/i.test(s.slice(0, 2000))) dung(`hình “${ten}” thiếu viewBox: hình SVG không co giãn được trên điện thoại.`);
    if (/<script|\son[a-z]+\s*=|<foreignObject|href\s*=\s*["']https?:/i.test(s)) dung(`hình “${ten}” có mã chạy, foreignObject hoặc liên kết ra ngoài. Hình SVG chỉ được có hình vẽ và chữ.`);
  }
  if (duoi === ".png") {
    if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") dung(`tệp “${ten}” không phải ảnh PNG.`);
    const rong = b.readUInt32BE(16);
    if (rong < 800) dung(`hình “${ten}” chỉ rộng ${rong} điểm ảnh: mờ trên điện thoại. Xuất lại PNG rộng từ 800 (nên 1200) điểm ảnh, hoặc dùng SVG.`);
  }
};
const tep = [...tenTep].map((ten) => {
  const duongDan = path.resolve(path.dirname(tepDe), ten);
  if (!duongDan.startsWith(path.dirname(tepDe))) dung(`đường dẫn tệp “${ten}” ra ngoài thư mục đề.`);
  if (!fs.existsSync(duongDan)) dung(`thiếu tệp “${ten}” (tìm ở ${duongDan}).`);
  const kieu = LOAI_TEP[path.extname(ten).toLowerCase()];
  if (!kieu) dung(`không nhận loại tệp “${ten}”.`);
  const b = fs.readFileSync(duongDan);
  if (b.length > 15_000_000) dung(`tệp “${ten}” lớn quá 15 MB.`);
  if (laHinh(ten)) kiemHinh(ten, b);
  return { ten, kieu, b64: b.toString("base64"), co: b.length };
});

// 4. Viết tệp SQL
const the = "$j" + crypto.randomBytes(6).toString("hex") + "$";
const chuoi = (s) => (s === null || s === undefined ? "null" : "'" + String(s).replace(/'/g, "''") + "'");
const json = (o) => { const s = JSON.stringify(o); if (s.includes(the)) dung("nội dung trùng thẻ trích dẫn, chạy lại."); return `${the}${s}${the}::jsonb`; };
const doiGio = thamSo["doi-gio"] === true, doiTieuDe = thamSo["doi-tieu-de"] === true;
const giu = (cot, doi) => doi ? `excluded.${cot}` : `public.de_thi.${cot}`;
const sql = `-- Đăng đề ${ma}, sinh bởi cong-cu/luyen-de/dang_de.mjs lúc ${new Date().toISOString()}.
-- TỆP NÀY CHỨA ĐÁP ÁN. Không đưa vào git, không gửi đi. Xoá sau khi đăng.
begin;
do $kiem$ begin
  if exists (select 1 from public.luot_thi where ma_de = ${chuoi(ma)}) then
    raise exception 'Đề ${ma} đã có lượt thi. Không ghi đè; muốn sửa thì làm tay sau khi cô quyết.';
  end if;
end $kiem$;
insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, ma_phong, noi_dung${laMoc ? ", lop_mo, lop_dong" : ""})
values (${chuoi(ma)}, ${chuoi(de.tieuDe || ma)}, ${chuoi(loai)}, ${doTinCay}, ${tuan ?? "null"}, ${chuoi(mo)}, ${chuoi(dongGhi)}, ${chuoi(thamSo["ma-phong"] && thamSo["ma-phong"] !== true ? thamSo["ma-phong"] : null)}, ${json(de)}${laMoc ? `, ${chuoi(lopMo)}, ${chuoi(lopDong)}` : ""})
on conflict (ma) do update set tieu_de = ${giu("tieu_de", doiTieuDe)}, loai = excluded.loai, do_tin_cay = excluded.do_tin_cay, tuan = excluded.tuan,
  mo = ${giu("mo", doiGio)}, dong = ${giu("dong", doiGio)}, ma_phong = ${giu("ma_phong", doiGio)}, noi_dung = excluded.noi_dung${laMoc ? `,
  lop_mo = ${giu("lop_mo", doiGio)}, lop_dong = ${giu("lop_dong", doiGio)}` : ""};
insert into public.dap_an_de (ma_de, noi_dung) values (${chuoi(ma)}, ${json(da)})
on conflict (ma_de) do update set noi_dung = excluded.noi_dung;
delete from public.tep_de where ma_de = ${chuoi(ma)};
${tep.map((t) => `insert into public.tep_de (ma_de, ten, loai, du_lieu) values (${chuoi(ma)}, ${chuoi(t.ten)}, ${chuoi(t.kieu)}, decode('${t.b64}', 'base64'));`).join("\n")}
do $kiem$ declare n int; begin
  select count(*) into n from noi_bo.ld_kiem_de((select noi_dung from public.de_thi where ma = ${chuoi(ma)}), (select noi_dung from public.dap_an_de where ma_de = ${chuoi(ma)}));
  if n > 0 then raise exception 'Máy chủ kiểm đề ${ma} thấy % lỗi. Huỷ lần đăng.', n; end if;
end $kiem$;
do $kiem$ begin
  if ${LOAI_DONG_CUOI.includes(loai) ? "true" : "false"} and (select dong from public.de_thi where ma = ${chuoi(ma)}) < timestamptz '${DONG_CUOI}' then
    raise notice 'LƯU Ý (QĐ-098): đề ${ma} trên máy chủ đóng sớm hơn 31/07/2027 23:59. Muốn đổi thì đăng lại kèm --doi-gio.';
  end if;
end $kiem$;
select ma, tieu_de, to_char(mo at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as mo_gio_vn,${laMoc ? `
  to_char(lop_dong at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as het_thi_chinh_thuc_vn,` : ""}
  to_char(dong at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as dong_gio_vn, ma_phong is not null as co_ma_phong
from public.de_thi where ma = ${chuoi(ma)};
commit;
`;
const thuMucRa = path.join(KHO, "supabase/.temp");
fs.mkdirSync(thuMucRa, { recursive: true });
const tepRa = path.join(thuMucRa, `dang-de-${ma}.sql`);
fs.writeFileSync(tepRa, sql, { mode: 0o600 });

// Thử chạy tệp SQL trên Postgres cục bộ để chắc chắn nó chạy được.
await db.exec(sql);
const daDang = (await db.query(`select (select count(*) from public.tep_de where ma_de=$1)::int tep, (select tieu_de from public.de_thi where ma=$1) ten`, [ma])).rows[0];

const soCau = de.phan.reduce((s, p) => s + p.muc.filter((m) => m.loai !== "doan").length, 0);
console.log(`Đề “${daDang.ten}” (mã ${ma}) đạt kiểm.`);
console.log(`  ${de.phan.length} phần, ${soCau} câu, ${tongPhut} phút; loại ${loai}, độ tin cậy ${doTinCay}${tuan !== null ? ", tuần " + tuan : ""}.`);
console.log(`  Nếu đề CHƯA có trên máy chủ: mở ${mo}, ${laMoc ? `hết giờ thi chính thức ${dong}, sau đó mở để làm lại tới ${dongGhi}` : `đóng ${dong}`}${thamSo["ma-phong"] && thamSo["ma-phong"] !== true ? ", có mã phòng thi" : ", không mã phòng thi"}.`);
console.log(`  Nếu đề ĐÃ có trên máy chủ: ${doiGio ? "ĐỔI giờ mở, giờ đóng, mã phòng thi theo dòng trên (--doi-gio)" : "GIỮ giờ mở, giờ đóng, mã phòng thi đang có"}; ${doiTieuDe ? "ĐỔI tiêu đề theo tệp (--doi-tieu-de)" : "GIỮ tiêu đề đang có"}. Lệnh in ra giờ sau khi đăng để đối chiếu.`);
console.log(phutAnh ? `  Phần cuối có ${phutAnh} phút chỉ để gửi ảnh sau giờ làm bài (đã tính vào tổng phút).` : "  Không có giờ gửi ảnh riêng.");
// Giờ riêng cho từng lượt (QĐ-018): bạn bắt đầu đúng giờ muộn nhất phải làm xong trước giờ đóng.
if (de.batDauMuonNhat) {
  const xongMuonNhat = Date.parse(de.batDauMuonNhat) + tongPhut * 60000;
  console.log(`  Giờ bắt đầu muộn nhất ${new Date(Date.parse(de.batDauMuonNhat)).toISOString()}; bạn bắt đầu lúc ấy làm xong lúc ${new Date(xongMuonNhat).toISOString()}.`);
  if (xongMuonNhat > Date.parse(dong)) console.warn(`  LƯU Ý: giờ đóng ${dong} SỚM HƠN giờ làm xong của bạn bắt đầu muộn nhất. Bạn ấy sẽ bị cắt giờ.`);
  else if (Date.parse(dong) - xongMuonNhat < 3 * 60000) console.warn(`  LƯU Ý: giờ đóng chỉ dư ${Math.round((Date.parse(dong) - xongMuonNhat) / 60000)} phút sau giờ làm xong muộn nhất; nên dư khoảng 5 phút cho mạng chậm.`);
}
const moLucCuoi = Date.parse((de.phan || []).slice(-1)[0]?.moLuc || "");
if (phutAnh && !isNaN(moLucCuoi)) { const hetAnh = new Date(moLucCuoi + (Number(de.phan.slice(-1)[0].phut) + phutAnh) * 60000).toISOString(); if (hetAnh !== dong) console.warn(`  LƯU Ý: phần cuối mở ${new Date(moLucCuoi).toISOString()} + ${de.phan.slice(-1)[0].phut} phút làm + ${phutAnh} phút ảnh = ${hetAnh}, khác giờ đóng ${dong}.`); }
console.log(`  ${daDang.tep} tệp hình và bản ghi, tổng ${Math.round(tep.reduce((s, t) => s + t.co, 0) / 1024)} KB.`);
const dsDoan = de.phan.flatMap((p) => p.muc.filter((m) => m.loai === "doan"));
const ten = (m) => `“${(m.tieuDe || "không tên").slice(0, 60)}”`;
const an = dsDoan.filter((m) => m.anSauThi === true || m.anSauKetQua === true), hien = dsDoan.filter((m) => !an.includes(m));
console.log(`  Bài đọc HIỆN LẠI ở màn hình kết quả sau giờ thi: ${hien.map(ten).join(", ") || "không có"}.`);
console.log(`  Bài đọc ẨN sau giờ thi (anSauThi): ${an.map(ten).join(", ") || "không có"}.`);
if (hien.length) console.log(`  → Bài nào chưa có quyền đăng mà nằm ở dòng “HIỆN LẠI” thì dừng, nhờ người soạn ghi "anSauThi": true.`);
console.log(`  Đã chạy thử tệp SQL trên Postgres cục bộ: được.`);
console.log(`\nTệp SQL: ${tepRa}`);
console.log(`Đưa lên thật (chỉ khi cô Trang đã cho phép), từ thư mục cong-tramtuduy:`);
console.log(`  supabase db query --remote=pqildzyhzpudfkjinhyx -f "supabase/.temp/dang-de-${ma}.sql" && rm "supabase/.temp/dang-de-${ma}.sql"`);
