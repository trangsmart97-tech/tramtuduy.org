#!/usr/bin/env node
// Đối chiếu hồ sơ học tập với bảng bài làm thật trên Supabase (QĐ-082 điều 5, cô Trang 11/12/2026).
//
// Mỗi số trên hồ sơ (trang Ba mẹ xem và Hành trình) đọc từ hàm public.ld_ho_so (cùng ld_dau_vao cho Đề đầu vào).
// Công cụ này tính lại từng số thẳng từ các bảng gốc (bai_lam, cau_tra_loi, cham_tay, dap_an_de, ld_bac_chu_de)
// bằng mã JavaScript riêng, không dùng hàm ld_*, rồi so từng số. Bài viết và kỹ năng viết (G9): tinh-viet.mjs. Từ vựng (G3, tv_ho_so): tinh-tu-vung.mjs. Cốt lõi (G2, cotLoi): tinh-cot-loi.mjs. Kỹ năng phòng thi và điểm kiến thức (G12, ld_ho_so_diem): tinh-phong-thi.mjs. Chỉ đọc: mọi câu SQL chạy trong giao dịch chỉ đọc.
//
// Chạy:  node cong-cu/ho-so/doi-chieu.mjs              (đối chiếu hàm đang chạy trên web thật)
//        node cong-cu/ho-so/doi-chieu.mjs --ban-moi    (đối chiếu bản hàm trong migration mới nhất của hồ sơ, chưa áp)
//        thêm --khong-ghi để chỉ in ra màn hình.
// Kết quả: 00 ĐIỀU PHỐI/BẢNG SỰ THẬT/DOI CHIEU HO SO <yyyy-mm-dd>.md (mỗi lần chạy ghi đè bản của ngày đó).
// Mã học sinh (đường dẫn riêng) chỉ dùng để gọi hồ sơ như trang web gọi (Supabase của Trạm), không in, không ghi ra tệp.
// Hẹn giờ: 23:00 mỗi đêm (launchd, xem cong-cu/ho-so/README.md).

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { SQL_VIET, tinhViet, soViet } from "./tinh-viet.mjs";
import { SQL_TU_VUNG, soTuVung } from "./tinh-tu-vung.mjs";
import { laCotLoi, tinhCotLoi, soCotLoi } from "./tinh-cot-loi.mjs";
import { SQL_PHONG_THI, soPhongThi } from "./tinh-phong-thi.mjs";

const DU_AN = "pqildzyhzpudfkjinhyx";
const DAY = dirname(fileURLToPath(import.meta.url));
const KHO = resolve(DAY, "../..");
// Bản hàm mới nhất của hồ sơ (G2: thêm cotLoi, bài Cốt lõi vào kỹ năng, chủ đề). Bản trước: 20261219000002_ho_so_ky_nang_viet.sql (G9).
const TEN_MIG = "20261220000001_ho_so_cot_loi.sql";
const MIGRATION = join(KHO, "supabase/migrations", TEN_MIG);
const args = new Set(process.argv.slice(2));
const BAN_MOI = args.has("--ban-moi");

function timThuMucGoc() {
  // Thư mục "DỰ ÁN TÀI LIỆU LUYỆN THI TRẦN ĐẠI NGHĨA": đi lên tới khi gặp "00 ĐIỀU PHỐI".
  let d = KHO;
  for (let i = 0; i < 6; i++) { if (existsSync(join(d, "00 ĐIỀU PHỐI"))) return d; d = dirname(d); }
  throw new Error("Không tìm thấy thư mục 00 ĐIỀU PHỐI phía trên " + KHO);
}

function chayDoc(sql) {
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
    const j = JSON.parse(ra.slice(i));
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

// Mọi bài làm của một bạn, mỗi câu kèm đúng/sai, điểm, chấm tay, loại câu (cũng dùng trong bài thử PGlite).
export const SQL_GOC = (hs) => `
  (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'loai', b.loai, 'ma_bai', b.ma_bai, 'ten', b.ten_bai, 'ngay', b.ngay, 'luc', b.tao_luc,
     'so_lan', b.so_lan, 'cac_lan', b.cac_lan,
     'cau', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_cau, 'mon', c.nhom_mon, 'cd', c.ma_chu_de, 'kn', c.ma_ky_nang,
               'dung', c.dung, 'chac', c.chac, 'diem', c.diem, 'toi', c.diem_toi_da,
               'kieu', d.noi_dung->'cau'->c.ma_cau->>'loai', 'loaiCau', d.noi_dung->'cau'->c.ma_cau->>'loaiCau',
               'tay', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau),
               'cho', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau and t.diem is null))), '[]')
             from public.cau_tra_loi c left join public.dap_an_de d on d.ma_de = b.ma_bai where c.bai_lam_id = b.id))), '[]')
   from public.bai_lam b where b.hoc_sinh_id = ${hs})`;

const sqlChinh = (CO_VIET, CO_TV = false, CO_G12 = false) => `
with ds as (
  select distinct on (hs.id) hs.*, m.ma from public.hoc_sinh hs join public.ma_thi m on m.hoc_sinh_id = hs.id
  where not hs.la_mau and hs.dang_hoc order by hs.id, m.ma
)
select hs.ma_hs, hs.ho_ten, hs.ma,
  ${BAN_MOI ? bieuThucBanMoi() : "null"} as hoso,
  ${SQL_GOC("hs.id")} as goc,
  (select coalesce(jsonb_object_agg(x.ma_chu_de, x.bac), '{}') from public.ld_bac_chu_de x where x.hoc_sinh_id = hs.id) as bac_goc,
  ${CO_VIET ? SQL_VIET("hs.id") : "null"} as viet,
  ${CO_TV ? SQL_TU_VUNG("hs.id") : "null"} as tv_goc,
  ${CO_G12 ? SQL_PHONG_THI("hs.id") : "null"} as g12_goc,
  to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') as luc_kiem
from ds hs order by hs.ma_hs`;

// Gọi hồ sơ đúng như trang web gọi: hàm RPC qua khoá công khai (publishable) của trang luyende.
let CH = null;
async function cauHinh() {
  if (CH) return CH;
  const js = await (await fetch("https://luyende.tramtuduy.org/cau-hinh.js")).text();
  const url = /supabase:\s*"([^"]+)"/.exec(js), khoa = /khoaCongKhai:\s*"([^"]+)"/.exec(js);
  if (!url || !khoa) throw new Error("Không đọc được cau-hinh.js của luyende.");
  return (CH = { url: url[1], khoa: khoa[1] });
}
async function goiRpc(ham, ma) {
  const ch = await cauHinh();
  const r = await fetch(`${ch.url}/rest/v1/rpc/${ham}`, { method: "POST",
    headers: { "Content-Type": "application/json", apikey: ch.khoa, Authorization: "Bearer " + ch.khoa }, body: JSON.stringify({ p_ma: ma }) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${ham}: ${j && j.message ? j.message : r.status}`);
  return j;
}

// ---------- Tính lại từ bảng gốc ----------
const LOAI_TINH = ["tang3", "moc", "thuc_chien", "dau_vao"], LOAI_HOC = ["tang3", "moc", "thuc_chien"];
// Đúng/sai sau khi cô chấm (cùng luật với trang kết quả Đề đầu vào, Mốc).
function dungSauCham(c) {
  if (c.dung !== null && c.dung !== undefined) return c.dung;
  if (c.tay > 0 && c.cho === 0 && !["viet", "tuluan"].includes(c.kieu || "")) return Number(c.diem ?? 0) >= Number(c.toi ?? 0);
  return null;
}
const tenGon = (t) => String(t ?? "").replace(/^Tầng 3 THỬ \(kiểm định\): /, "").replace(/, Tầng 3:.*$/, "");
const so = (ma) => { const m = /(\d+)$/.exec(ma); return m ? +m[1] : null; };
function ngayVN(d = new Date()) { return new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); }
const truNgay = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);

// coCl: hàm hồ sơ đã có khối Cốt lõi (migration 20261220000001) thì bài Cốt lõi (lần đầu) vào kỹ năng, chủ đề, chỗ cần gỡ, bài gốc.
function tinhLai(r, coCl = false) {
  const nay = ngayVN();
  const cau = [];
  for (const b of r.goc) for (const c of b.cau) cau.push({ ...c, dung: dungSauCham(c), bai: b.id, loai: b.loai, ten: b.ten, ngay: b.ngay, luc: b.luc, cl: coCl && laCotLoi(b) });
  const tinh = cau.filter((c) => (LOAI_TINH.includes(c.loai) || c.cl) && c.dung !== null);
  const hoc = new Set(cau.filter((c) => (LOAI_HOC.includes(c.loai) || c.cl) && c.cd).map((c) => c.cd));
  const bac = Object.fromEntries(Object.entries(r.bac_goc).filter(([k]) => hoc.has(k)));
  const dem = (ds) => [ds.filter((c) => c.dung).length, ds.length];
  const nhom = (ds, f) => { const m = new Map(); for (const c of ds) { const k = f(c); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(c); } return m; };
  const kyNang = Object.fromEntries([...nhom(tinh, (c) => c.kn)].map(([k, ds]) => [k, dem(ds)]));
  const cdBai = {};
  for (const [cd, ds] of nhom(tinh, (c) => c.cd)) {
    cdBai[cd] = [...nhom(ds, (c) => c.bai)].map(([id, x]) => ({ id: id.slice(0, 8), ten: tenGon(x[0].ten), ngay: x[0].ngay, luc: x[0].luc, so: dem(x) }))
      .sort((a, b) => (a.ngay + a.luc).localeCompare(b.ngay + b.luc));
  }
  const baiTuan = [...nhom(tinh.filter((c) => c.loai === "tang3" && c.ngay > truNgay(nay, 7)), (c) => c.bai)]
    .map(([id, x]) => ({ id: id.slice(0, 8), ten: tenGon(x[0].ten), so: dem(x) }));
  const nghen = {};
  for (const [cd, ds] of nhom(tinh.filter((c) => hoc.has(c.cd)), (c) => c.cd)) {
    const moi = ds.reduce((a, c) => ((c.ngay + c.luc) > (a.ngay + a.luc) ? c : a));
    const x = ds.filter((c) => c.bai === moi.bai);
    const [d, t] = dem(x), cs = x.filter((c) => !c.dung && c.chac === "chac").length;
    if (cs >= 2 || (t >= 3 && d * 3 <= t)) nghen[cd] = { loai: cs >= 2 ? "cs" : "kt", dung: d, tong: t, id: moi.bai.slice(0, 8) };
  }
  const baiGoc = r.goc.filter((b) => [...LOAI_TINH, "nghe"].includes(b.loai) || (coCl && laCotLoi(b)))
    .map((b) => ({ id: b.id.slice(0, 8), loai: b.loai, ten: tenGon(b.ten), soCau: b.cau.length, dung: b.cau.map((c) => [c.ma, dungSauCham(c)]) }));
  const dvBai = r.goc.filter((b) => b.loai === "dau_vao").sort((a, b) => b.luc.localeCompare(a.luc))[0];
  const dauVao = dvBai ? Object.fromEntries([...nhom(dvBai.cau.map((c) => ({ ...c, dung: dungSauCham(c) })).filter((c) => c.dung !== null), (c) => c.mon)].map(([m, ds]) => [m, dem(ds)])) : null;
  return { hoc, bac, kyNang, cdBai, baiTuan, nghen, baiGoc, dauVao, soCau: cau.length, cotLoi: coCl ? tinhCotLoi(r.goc) : null };
}

// ---------- So từng số ----------
export function doiChieu(r) {
  const h = r.hoso || {}, coCl = !!h.cotLoi, k = tinhLai(r, coCl), lech = [], ghi = (cho, web, that) => lech.push({ cho, web, that });
  const s = (x) => JSON.stringify(x);
  // Bậc chủ đề
  const bWeb = h.bac || {};
  for (const cd of new Set([...Object.keys(bWeb), ...Object.keys(k.bac)])) {
    if (!(cd in k.bac)) ghi(`Bậc chủ đề ${cd}`, `bậc ${bWeb[cd]}`, k.hoc.has(cd) ? "không có dòng bậc" : "chưa có bài học nào của chủ đề này (chỉ có Đề đầu vào)");
    else if (!(cd in bWeb)) ghi(`Bậc chủ đề ${cd}`, "không hiện", `bậc ${k.bac[cd]}`);
    else if (bWeb[cd] !== k.bac[cd]) ghi(`Bậc chủ đề ${cd}`, `bậc ${bWeb[cd]}`, `bậc ${k.bac[cd]}`);
  }
  for (const cd of k.hoc) if (!(cd in r.bac_goc)) ghi(`Bậc chủ đề ${cd}`, "—", "đã có bài học mà bảng ld_bac_chu_de chưa có dòng");
  // Kỹ năng
  const kWeb = h.kyNang || {};
  for (const kn of new Set([...Object.keys(kWeb), ...Object.keys(k.kyNang)]))
    if (s(kWeb[kn] ?? null) !== s(k.kyNang[kn] ?? null)) ghi(`Kỹ năng ${kn}`, kWeb[kn] ? `${kWeb[kn][0]} trên ${kWeb[kn][1]} câu` : "không hiện", k.kyNang[kn] ? `${k.kyNang[kn][0]} trên ${k.kyNang[kn][1]} câu` : "không có câu");
  // Từng chủ đề, từng bài
  const cWeb = h.cdBai || {};
  for (const cd of new Set([...Object.keys(cWeb), ...Object.keys(k.cdBai)])) {
    const a = (cWeb[cd] || []).map((x) => `${x[0]}: ${x[2]} trên ${x[3]}`), b = (k.cdBai[cd] || []).map((x) => `${x.ten}: ${x.so[0]} trên ${x.so[1]}`);
    if (s(a) !== s(b)) ghi(`Các lần gặp chủ đề ${cd}`, a.join("; ") || "không hiện", b.join("; ") || "không có câu");
  }
  // Bài tuần này
  const tWeb = (h.baiTuan || []).map((x) => `${x.ten}: ${x.dung} trên ${x.tong}`).sort(), tThat = k.baiTuan.map((x) => `${x.ten}: ${x.so[0]} trên ${x.so[1]}`).sort();
  if (s(tWeb) !== s(tThat)) ghi("Bài Tầng 3 trong 7 ngày", tWeb.join("; ") || "không có", tThat.join("; ") || "không có");
  // Chỗ cần gỡ
  const nWeb = h.nghen || {};
  for (const cd of new Set([...Object.keys(nWeb), ...Object.keys(k.nghen)])) {
    const a = nWeb[cd] ? `${nWeb[cd].loai} ${nWeb[cd].dung} trên ${nWeb[cd].tong}` : "không", b = k.nghen[cd] ? `${k.nghen[cd].loai} ${k.nghen[cd].dung} trên ${k.nghen[cd].tong}` : "không";
    if (a !== b) ghi(`Chỗ cần gỡ ${cd}`, a, b);
  }
  // Đề đầu vào theo môn
  const dWeb = r.dv && r.dv.mon ? Object.fromEntries(r.dv.mon.map((m) => [m.mon, [m.dung, m.tong]])) : null;
  if (s(dWeb && Object.keys(dWeb).sort().map((m) => [m, dWeb[m]])) !== s(k.dauVao && Object.keys(k.dauVao).sort().map((m) => [m, k.dauVao[m]])))
    ghi("Đề đầu vào theo môn", s(dWeb), s(k.dauVao));
  // Bài gốc (bấm vào số để xem): đủ bài, đủ câu, đúng từng câu
  let coGoc = Array.isArray(h.baiGoc);
  if (coGoc) {
    const gWeb = new Map(h.baiGoc.map((b) => [b.id, b]));
    for (const b of k.baiGoc) {
      const w = gWeb.get(b.id);
      if (!w) { ghi(`Bài gốc ${b.ten}`, "không có", `${b.soCau} câu`); continue; }
      const dw = Object.fromEntries(w.cau.map((c) => [c[0], c[2]]));
      const sai = b.dung.filter(([ma, d]) => (dw[ma] ?? null) !== d).map(([ma]) => ma);
      if (w.cau.length !== b.soCau || sai.length) ghi(`Bài gốc ${b.ten}`, `${w.cau.length} câu`, `${b.soCau} câu${sai.length ? "; lệch đúng/sai ở " + sai.join(", ") : ""}`);
      gWeb.delete(b.id);
    }
    for (const w of gWeb.values()) ghi(`Bài gốc ${w.ten}`, `${w.cau.length} câu`, "không có trong bảng bài làm");
    // Số trên hồ sơ phải bằng đúng số câu khi bấm vào xem (tính lại từ chính baiGoc của trang).
    const cauWeb = h.baiGoc.filter((b) => LOAI_TINH.includes(b.loai) || b.loai === "tu_kiem").flatMap((b) => b.cau.filter((c) => c[2] !== null).map((c) => ({ d: c[2], cd: c[3], kn: c[4] })));
    for (const [kn, v] of Object.entries(kWeb)) {
      const x = cauWeb.filter((c) => c.kn === kn);
      if (x.length !== v[1] || x.filter((c) => c.d).length !== v[0]) ghi(`Bấm vào kỹ năng ${kn}`, `${v[0]} trên ${v[1]}`, `bài gốc cho ${x.filter((c) => c.d).length} trên ${x.length}`);
    }
  }
  // Bài viết và kỹ năng viết (G9): tính lại từ viet_bai, viet_muc, cham_tay, luot_thi; chỉ bài cô Trang đã duyệt.
  const coViet = !!(r.viet && h.baiViet && h.kyNangViet);
  if (coViet) lech.push(...soViet(h, tinhViet(r.viet)));
  // Từ vựng (G3): khối tv_ho_so so với tv_hs_tu, tv_buoi.
  const coTv = !!(r.tv && r.tv_goc);
  if (coTv) lech.push(...soTuVung(r.tv, r.tv_goc));
  // Cốt lõi (G2): khối cotLoi so với tính lại từ bai_lam, cau_tra_loi, dap_an_de (loaiCau).
  if (coCl) lech.push(...soCotLoi(h, k.cotLoi));
  // Kỹ năng phòng thi, điểm kiến thức (G12): khối ld_ho_so_diem so với luot_thi, ld_cau_lam, cau_tra_loi.
  const coG12 = !!(r.g12 && r.g12_goc);
  if (coG12) lech.push(...soPhongThi(r.g12, r.g12_goc));
  return { lech, k, coGoc, coViet, coTv, coCl, coG12 };
}

// ---------- Chạy ----------
// Bài thử PGlite đặt DOI_CHIEU_CHI_NHAP=1 rồi chỉ nhập bieuThucBanMoi, không chạy phần dưới. Gọi bình thường (hẹn giờ 23:00) thì chạy.
if (!process.env.DOI_CHIEU_CHI_NHAP) {
// Sổ kỹ năng viết (20261219000001) chưa áp trên kho thì bỏ qua phần bài viết, không làm hỏng cả lần đối chiếu.
const CO_VIET = chayDoc("select to_regclass('public.viet_muc') is not null and to_regclass('public.viet_bai') is not null as co")[0]?.co === true;
// Khối Từ vựng của hồ sơ (20261219200001) chưa áp thì bỏ qua phần từ vựng.
const CO_TV = chayDoc("select to_regprocedure('public.tv_ho_so(text,date)') is not null as co")[0]?.co === true;
// Khối G12 (20261221000001) chưa áp thì bỏ qua phần kỹ năng phòng thi, điểm kiến thức.
const CO_G12 = chayDoc("select to_regprocedure('public.ld_ho_so_diem(text)') is not null as co")[0]?.co === true;
const rows = chayDoc(sqlChinh(CO_VIET, CO_TV, CO_G12));
const XUAT = process.env.DOI_CHIEU_XUAT;   // chỉ để thử trang: ghi gói số của từng bạn ra tệp JSON (không có mã)
for (const r of rows) {
  if (!BAN_MOI) r.hoso = await goiRpc("ld_ho_so", r.ma);
  r.dv = await goiRpc("ld_dau_vao", r.ma);
  if (CO_TV) r.tv = await goiRpc("tv_ho_so", r.ma);
  if (CO_G12) r.g12 = await goiRpc("ld_ho_so_diem", r.ma);
  if (XUAT) { r.moc = await goiRpc("ld_moc", r.ma); r.nghe = await goiRpc("ln_doi_tai", r.ma).catch(() => null); }
  delete r.ma;   // không giữ mã sau khi gọi xong
}
if (XUAT) writeFileSync(XUAT, JSON.stringify(rows.map(({ ma_hs, hoso, dv, moc, nghe }) => ({ ma_hs, hoso, dv, moc, nghe }))));
const lucKiem = rows[0]?.luc_kiem ?? ngayVN();
const kq = rows.map((r) => ({ r, ...doiChieu(r) }));
const tongLech = kq.reduce((s, x) => s + x.lech.length, 0);
const dong = [];
dong.push(`# Đối chiếu hồ sơ với bảng bài làm thật · ${lucKiem.slice(8, 10)}/${lucKiem.slice(5, 7)}/${lucKiem.slice(0, 4)}`);
dong.push("");
dong.push(`- Giờ kiểm: ${lucKiem.slice(11)} (giờ Việt Nam), ${BAN_MOI ? `bản hàm mới trong migration ${TEN_MIG.slice(0, 14)} (chưa áp, chạy thử chỉ đọc)` : "hàm public.ld_ho_so đang chạy trên web thật"}.`);
dong.push(`- Nguồn: Supabase dự án tramtuduy, bảng bai_lam (kể cả cac_lan của bài Cốt lõi), cau_tra_loi, cham_tay, dap_an_de, ld_bac_chu_de${CO_VIET ? ", luot_thi, viet_bai, viet_muc, viet_ky_nang" : ""}${CO_TV ? ", tv_hs_tu, tv_buoi (so với hàm tv_ho_so)" : ""}${CO_G12 ? ", ld_cau_lam, luot_thi (so với hàm ld_ho_so_diem)" : ""} (đọc trong giao dịch chỉ đọc). Công cụ: \`cong-tramtuduy/cong-cu/ho-so/doi-chieu.mjs\`.`);
dong.push(`- Kết quả: **${kq.length} học sinh, ${tongLech === 0 ? "khớp 100%" : tongLech + " chỗ lệch"}**.`);
dong.push("");
dong.push("| Học sinh | Bài | Câu | Chủ đề đã học | Chỗ lệch |");
dong.push("|---|---|---|---|---|");
for (const x of kq) dong.push(`| ${x.r.ho_ten} (${x.r.ma_hs}) | ${x.r.goc.length} | ${x.k.soCau} | ${x.k.hoc.size} | ${x.lech.length || "khớp"} |`);
for (const x of kq.filter((x) => x.lech.length)) {
  dong.push("", `## ${x.r.ho_ten} (${x.r.ma_hs})`, "", "| Chỗ | Hồ sơ ghi | Bảng bài làm thật |", "|---|---|---|");
  const gom = new Map();
  for (const l of x.lech) { const key = l.web + "|" + l.that; if (!gom.has(key)) gom.set(key, []); gom.get(key).push(l.cho); }
  for (const [key, cho] of gom) { const [w, t] = key.split("|"); dong.push(`| ${cho.length > 3 ? cho.slice(0, 3).join(", ") + ` và ${cho.length - 3} chỗ cùng kiểu` : cho.join(", ")} | ${w} | ${t} |`); }
}
if (!CO_G12) dong.push("", "Ghi chú: kho chưa có khối kỹ năng phòng thi, điểm kiến thức (migration 20261221000001), nên chưa kiểm phần này.");
if (kq.some((x) => !x.coCl)) dong.push("", "Ghi chú: hàm hồ sơ đang chạy chưa trả khối Cốt lõi (cotLoi), nên chưa kiểm phần Cốt lõi. Phần này kiểm được khi migration 20261220000001 đã áp.");
if (!CO_TV) dong.push("", "Ghi chú: kho chưa có khối Từ vựng của hồ sơ (migration 20261219200001), nên chưa kiểm phần từ vựng.");
if (!CO_VIET) dong.push("", "Ghi chú: kho chưa có Sổ kỹ năng viết (migration 20261219000001), nên chưa kiểm phần bài viết và kỹ năng viết.");
else if (kq.some((x) => !x.coViet)) dong.push("", "Ghi chú: hàm hồ sơ đang chạy chưa trả baiViet, kyNangViet, nên chưa kiểm phần bài viết. Phần này kiểm được khi migration 20261219000002 đã áp.");
if (kq.some((x) => !x.coGoc)) dong.push("", "Ghi chú: hàm đang chạy chưa trả bài gốc (baiGoc), nên chưa kiểm được phần bấm vào số để xem bài gốc. Phần này kiểm được khi migration 20261218120001 đã áp.");
const md = dong.join("\n") + "\n";
console.log(md);
if (!args.has("--khong-ghi")) {
  const thuMuc = join(timThuMucGoc(), "00 ĐIỀU PHỐI", "BẢNG SỰ THẬT");
  mkdirSync(thuMuc, { recursive: true });
  const tep = join(thuMuc, `DOI CHIEU HO SO ${lucKiem.slice(0, 10)}${BAN_MOI ? " (ban moi)" : ""}.md`);
  writeFileSync(tep, md);
  console.log("Đã ghi: " + tep);
}
process.exitCode = tongLech ? 1 : 0;
}
