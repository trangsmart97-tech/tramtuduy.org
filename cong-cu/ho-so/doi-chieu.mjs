#!/usr/bin/env node
// Đối chiếu hồ sơ học tập với bảng bài làm thật trên Supabase (QĐ-082 điều 5, cô Trang 11/12/2026), bản chạy trên máy cô.
//
// Phần tính và so nằm ở supabase/functions/_shared/ho-so/doi-chieu-loi.mjs, dùng chung với Edge Function doi-chieu-ho-so
// (pg_cron gọi 23:00 mỗi đêm, máy cô tắt vẫn chạy, lệch thì gửi thư cho cô; G5, QĐ-099 câu 1, QĐ-104). Công cụ này chỉ lo phần của máy cô:
// đọc kho bằng Supabase CLI (giao dịch chỉ đọc), gọi hàm hồ sơ như trang web gọi, ghi báo cáo vào BẢNG SỰ THẬT.
//
// Chạy:  node cong-cu/ho-so/doi-chieu.mjs              (đối chiếu hàm đang chạy trên web thật, ngay trên máy cô)
//        node cong-cu/ho-so/doi-chieu.mjs --tu-dong    (hẹn giờ và khi mở máy: lấy bản máy chủ vừa chạy nếu còn mới
//                                                       trong 2 giờ; máy chủ chưa chạy hay đã cũ thì tự đối chiếu trên máy cô)
//        node cong-cu/ho-so/doi-chieu.mjs --ban-moi    (đối chiếu bản hàm trong migration mới nhất của hồ sơ, chưa áp)
//        thêm --khong-ghi để chỉ in ra màn hình.
// Kết quả: 00 ĐIỀU PHỐI/BẢNG SỰ THẬT/DOI CHIEU HO SO <yyyy-mm-dd>.md (mỗi lần chạy ghi đè bản của ngày đó)
//          và 00 ĐIỀU PHỐI/BẢNG SỰ THẬT/DOI CHIEU GAN NHAT.md (một dòng: lần đối chiếu gần nhất, Bảng sự thật đọc dòng này).
// Mã học sinh (đường dẫn riêng) chỉ dùng để gọi hồ sơ như trang web gọi (Supabase của Trạm), không in, không ghi ra tệp.
// Hẹn giờ: launchd 23:00 mỗi đêm và mỗi lần mở máy (xem cong-cu/ho-so/README.md).

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { chayDoiChieu, baoCao, gioVN } from "../../supabase/functions/_shared/ho-so/doi-chieu-loi.mjs";
// Bài thử PGlite (thu_ho_so_cot_loi.mjs) lấy SQL_GOC, doiChieu từ đây.
export { SQL_GOC, doiChieu } from "../../supabase/functions/_shared/ho-so/doi-chieu-loi.mjs";

const DU_AN = "pqildzyhzpudfkjinhyx";
const DAY = dirname(fileURLToPath(import.meta.url));
const KHO = resolve(DAY, "../..");
// Bản hàm mới nhất của hồ sơ (G2: thêm cotLoi, bài Cốt lõi vào kỹ năng, chủ đề). Bản trước: 20261219000002_ho_so_ky_nang_viet.sql (G9).
const TEN_MIG = "20261220000001_ho_so_cot_loi.sql";
const MIGRATION = join(KHO, "supabase/migrations", TEN_MIG);
const args = new Set(process.argv.slice(2));
const BAN_MOI = args.has("--ban-moi");
const MOI_TRONG_GIO = 12;  // --tu-dong: bản máy chủ chạy trong 12 giờ qua (bản 23:00 đêm trước, khi cô mở máy buổi sáng) thì dùng luôn

function timThuMucGoc() {
  // Thư mục "DỰ ÁN TÀI LIỆU LUYỆN THI TRẦN ĐẠI NGHĨA": đi lên tới khi gặp "00 ĐIỀU PHỐI".
  let d = KHO;
  for (let i = 0; i < 6; i++) { if (existsSync(join(d, "00 ĐIỀU PHỐI"))) return d; d = dirname(d); }
  throw new Error("Không tìm thấy thư mục 00 ĐIỀU PHỐI phía trên " + KHO);
}

export function chayDoc(sql) {
  const tm = mkdtempSync(join(tmpdir(), "doi-chieu-"));
  const f = join(tm, "q.sql");
  writeFileSync(f, sql);
  try {
    let ra;
    try { ra = execFileSync("supabase", ["db", "query", `--remote=${DU_AN}`, "--read-only", "-o", "json", "-f", f],
      { cwd: KHO, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { ra = String(e.stdout || ""); if (!ra.includes("{")) throw new Error("Không chạy được supabase db query: " + String(e.stderr || e.message).slice(0, 300)); }
    // Chạy từ hẹn giờ: in ra một mảng JSON. Chạy trong phiên Claude: in {"rows": [...]} hoặc {"error": ...}.
    const i = ra.search(/[[{]/);
    if (i < 0) throw new Error("supabase db query không trả dữ liệu: " + ra.slice(0, 300));
    const j = JSON.parse(ra.slice(i, ra.lastIndexOf(ra[i] === "[" ? "]" : "}") + 1));
    if (Array.isArray(j)) return j;
    if (j.error) throw new Error(j.error.message);
    return j.rows;
  } finally { rmSync(tm, { recursive: true, force: true }); }
}

// Bản hàm mới (chưa áp): lấy biểu thức sau "return (" trong migration, chạy thử bằng SQL chỉ đọc.
// Vai chỉ đọc không được gọi các hàm noi_bo, nên thay chúng bằng đúng thân hàm (ld_ten_gon, ld_tuan_1, ld_cau_sau_cham);
// phần sổ lỗi (soLoi) không đổi so với bản đang chạy nên bỏ qua ở chế độ này.
export function bieuThucBanMoi() {
  const s = readFileSync(MIGRATION, "utf8");
  const dau = s.indexOf("  return (\n"), cuoi = s.indexOf("  ));\nend $$;");
  if (dau < 0 || cuoi < 0) throw new Error("Không đọc được thân hàm trong " + MIGRATION);
  let b = s.slice(dau + "  return (\n".length, cuoi);
  b = b.slice(0, b.indexOf("    'soLoi'")) + "    'soLoi', '[]'::jsonb)\n";
  const sauCham = `join public.cau_tra_loi c on c.bai_lam_id = b.id
    left join public.dap_an_de dd on dd.ma_de = b.ma_bai
    cross join lateral (select case when c.dung is not null then c.dung
        when t.so_dong > 0 and t.so_cho = 0 and coalesce(dd.noi_dung->'cau'->c.ma_cau->>'loai', '') not in ('viet', 'tuluan')
          then coalesce(c.diem, 0) >= coalesce(c.diem_toi_da, 0) end dung
      from (select count(*) so_dong, count(*) filter (where ct.diem is null) so_cho from public.cham_tay ct
            where ct.bai_lam_id = c.bai_lam_id and ct.ma_cau = c.ma_cau) t) q`;
  // Khối Cốt lõi (noi_bo.cl_khoi): thay bằng đúng thân hàm trong cùng migration, p_hs đổi thành hs.id.
  const clDau = s.indexOf("as $cl$\n"), clCuoi = s.indexOf("$cl$;");
  if (clDau < 0 || clCuoi < 0) throw new Error("Không đọc được thân hàm noi_bo.cl_khoi trong " + MIGRATION);
  const clThan = s.slice(clDau + "as $cl$\n".length, clCuoi).replace(/\bp_hs\b/g, "hs.id");
  const thay = [
    [/noi_bo\.cl_khoi\(hs\.id\)/, "(" + clThan + ")"],
    [/cross join lateral noi_bo\.ld_cau_sau_cham\(b\.id\) q\s*join public\.cau_tra_loi c on c\.bai_lam_id = b\.id and c\.ma_cau = q\.ma_cau/, sauCham],
    [/noi_bo\.ld_ten_gon\(([\w.]+)\)/g, (_, x) => `regexp_replace(regexp_replace(coalesce(${x}, ''), '^Tầng 3 THỬ \\(kiểm định\\): ', ''), ', Tầng 3:.*$', '')`],
    [/noi_bo\.ld_tuan_1\(\)/g, "date '2026-12-14'"],
    [/\bloai_tinh\b/g, "array['tang3','moc','thuc_chien','dau_vao']"],
    [/\bt7\b/g, "(now() - interval '7 days')"],
    [/\bnay\b/g, "((now() at time zone 'Asia/Ho_Chi_Minh')::date)"],
  ];
  for (const [a, c] of thay) { if (!a.test(b)) throw new Error("Migration đã đổi, cần sửa phần chạy thử: " + a); a.lastIndex = 0; b = b.replace(a, typeof c === "function" ? c : () => c); }
  if (/noi_bo\./.test(b)) throw new Error("Còn hàm noi_bo trong bản chạy thử.");
  return "(" + b + ")";
}

// Gọi hồ sơ đúng như trang web gọi: hàm RPC qua khoá công khai (publishable) của trang luyende.
// Chỉ lấy khoá công khai từ trang; địa chỉ luôn là của dự án (DU_AN): trang bị sửa cũng không đưa được mã các em đi nơi khác.
const DIA_CHI = `https://${DU_AN}.supabase.co`;
let CH = null;
async function cauHinh() {
  if (CH) return CH;
  const js = await (await fetch("https://luyende.tramtuduy.org/cau-hinh.js", { signal: AbortSignal.timeout(20_000) })).text();
  const url = /supabase:\s*"([^"]+)"/.exec(js), khoa = /khoaCongKhai:\s*"([^"]+)"/.exec(js);
  if (!url || !khoa) throw new Error("Không đọc được cau-hinh.js của luyende.");
  if (url[1].replace(/\/+$/, "") !== DIA_CHI) throw new Error("cau-hinh.js trỏ tới địa chỉ lạ, không gọi hồ sơ.");
  return (CH = { url: DIA_CHI, khoa: khoa[1] });
}
async function goiRpc(ham, ma) {
  const ch = await cauHinh();
  const r = await fetch(`${ch.url}/rest/v1/rpc/${ham}`, { method: "POST",
    headers: { "Content-Type": "application/json", apikey: ch.khoa, Authorization: "Bearer " + ch.khoa }, body: JSON.stringify({ p_ma: ma }),
    signal: AbortSignal.timeout(30_000) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${ham}: ${j && j.message ? j.message : r.status}`);
  return j;
}

// Ghi báo cáo + dòng "Đối chiếu gần nhất" vào BẢNG SỰ THẬT.
function ghiTep(md, lucKiem, nguon, soLech, soHs) {
  const thuMuc = join(timThuMucGoc(), "00 ĐIỀU PHỐI", "BẢNG SỰ THẬT");
  mkdirSync(thuMuc, { recursive: true });
  const tep = join(thuMuc, `DOI CHIEU HO SO ${lucKiem.slice(0, 10)}${BAN_MOI ? " (ban moi)" : ""}.md`);
  writeFileSync(tep, md);
  console.log("Đã ghi: " + tep);
  if (BAN_MOI) return;
  const gio = `${lucKiem.slice(11, 16)} ${lucKiem.slice(8, 10)}/${lucKiem.slice(5, 7)}/${lucKiem.slice(0, 4)}`;
  writeFileSync(join(thuMuc, "DOI CHIEU GAN NHAT.md"),
    `Đối chiếu gần nhất lúc ${gio} (${nguon}): ${soHs} học sinh, ${soLech === 0 ? "khớp 100%" : soLech + " chỗ lệch"}. ` +
    `Báo cáo: DOI CHIEU HO SO ${lucKiem.slice(0, 10)}.md. Quá 26 giờ chưa có lần mới thì điều phối báo cô.\n` +
    `<!-- luc=${lucKiem} nguon=${nguon} -->\n`);
}

// --tu-dong: lấy bản máy chủ nếu còn mới. Kho chưa có bảng noi_bo.doi_chieu_lan (migration G5 chưa áp) thì trả null.
function banMayChu() {
  const co = chayDoc("select to_regclass('noi_bo.doi_chieu_lan') is not null as co")[0]?.co === true;
  if (!co) return null;
  const r = chayDoc(`select to_char(luc at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') luc_kiem, so_hs, so_lech, bao_cao, loi,
      extract(epoch from now() - luc) / 3600 as gio_truoc
    from noi_bo.doi_chieu_lan where nguon = 'may_chu' order by luc desc limit 1`)[0];
  return r && !r.loi && r.bao_cao && Number(r.gio_truoc) <= MOI_TRONG_GIO ? r : null;
}

// Bài thử PGlite đặt DOI_CHIEU_CHI_NHAP=1 rồi chỉ nhập các hàm, không chạy phần dưới. Gọi bình thường thì chạy.
if (!process.env.DOI_CHIEU_CHI_NHAP) {
  const tuDong = args.has("--tu-dong") && !BAN_MOI;
  const mc = tuDong ? banMayChu() : null;
  if (mc) {
    console.log(mc.bao_cao);
    if (!args.has("--khong-ghi")) ghiTep(mc.bao_cao, mc.luc_kiem, "máy chủ", Number(mc.so_lech), Number(mc.so_hs));
    process.exitCode = Number(mc.so_lech) ? 1 : 0;
  } else {
    const XUAT = process.env.DOI_CHIEU_XUAT;   // chỉ để thử trang: ghi gói số của từng bạn ra tệp JSON (không có mã)
    const kqChay = await chayDoiChieu({ docSql: chayDoc, goiRpc, banMoi: BAN_MOI ? bieuThucBanMoi() : null, giuThem: !!XUAT });
    if (XUAT) writeFileSync(XUAT, JSON.stringify(kqChay.rows.map(({ ma_hs, hoso, dv, moc, nghe }) => ({ ma_hs, hoso, dv, moc, nghe }))));
    const md = baoCao(kqChay, { nguon: "máy cô", tenMig: TEN_MIG });
    console.log(md);
    if (!args.has("--khong-ghi")) ghiTep(md, kqChay.lucKiem, "máy cô", kqChay.tongLech, kqChay.kq.length);
    if (tuDong) console.log(`(Bản máy chủ chưa có hoặc cũ hơn ${MOI_TRONG_GIO} giờ, đã đối chiếu trên máy cô lúc ${gioVN()}.)`);
    process.exitCode = kqChay.tongLech ? 1 : 0;
  }
}
