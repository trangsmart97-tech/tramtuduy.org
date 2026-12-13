// Đăng tệp từ vựng tuần lên trang Luyện từ vựng (khuôn: 17 LUYEN TU VUNG/khuon-tep/KHUÔN TỆP TUẦN.md).
// Kiểm từng tệp tuần, rồi chép sang web/public/tu-vung/du-lieu/ (tệp tuần, hinh/) và web/public/tu-vung/am/tuan-nn/.
// Dùng:  node cong-cu/tu-vung/dang_tu_vung.mjs            (kiểm + chép, tuần nào còn lỗi thì không chép)
//        node cong-cu/tu-vung/dang_tu_vung.mjs --kiem     (chỉ kiểm)
//        --nhap   cho phép tuần chưa đủ 25 mục (chỉ để thử trên máy)
//        --tuan 1,2  chỉ chép các tuần này (vẫn kiểm mọi tuần); tuần chưa qua đủ kiểm định thì đừng đưa vào
//        --vao <thư mục>  --ra <thư mục>                   (mặc định: 08 CHỜ ĐĂNG WEB/TỪ VỰNG → web/public/tu-vung)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const tham = process.argv.slice(2), co = k => tham.includes(k), lay = (k, md) => { const i = tham.indexOf(k); return i >= 0 ? tham[i + 1] : md; };
const VAO = path.resolve(lay("--vao", path.join(REPO, "..", "08 CHỜ ĐĂNG WEB", "TỪ VỰNG")));
const RA = path.resolve(lay("--ra", path.join(REPO, "web/public/tu-vung")));
const CHI_KIEM = co("--kiem"), NHAP = co("--nhap");
const CHI_TUAN = lay("--tuan", "") ? lay("--tuan", "").split(",").map(Number).filter(Boolean) : null;

const hop = { module: undefined };
vm.runInNewContext(fs.readFileSync(path.join(REPO, "web/public/tu-vung/kiem.js"), "utf8"), hop);
const K = hop.TvKiem;

const LOAI_MUC = ["tu", "cum", "lenh-de", "giao-tiep"], NGUON = ["nghe", "phieu", "mon", "de", "cach-dung"], GIONG = ["Anh", "Úc", "Mỹ", "Canada", "Ấn Độ"];
const DANG = { "y-nghia": 3, dien: 4, cum: 3, "dang-tu": 0, "nho-ra": 0, "dung-cau": 0 };
// Sổ lời 6d: các chữ không dùng trên trang (chỉ dò chữ tiếng Việt)
const CAM = [[/(?<![\p{L}])(?<!xe\s+)máy(?![\p{L}]|\s+(tính|bay|ảnh|giặt|chiếu|in|quay|nghe))/iu, "máy"], [/(?<![\p{L}])kẹt(?![\p{L}])/iu, "kẹt"], [/(?<![\p{L}])sai(?![\p{L}])/iu, "sai"], [/%/u, "%"]];
const TRUONG_ANH = new Set(["tu", "ipa", "amTiet", "giaiNghia", "cau", "viDu", "cum", "phuongAn", "dapAn", "cauMau", "co", "goc", "bai", "nguonTen", "mauDiKem", "id", "ma", "am", "hinh"]);

const tepTuan = fs.existsSync(VAO) ? fs.readdirSync(VAO).filter(f => /^tuan-\d\d\.json$/.test(f)).sort() : [];
if (!tepTuan.length) { console.log("Chưa có tệp tuần nào trong " + VAO); process.exit(0); }

const idMuc = new Map(), idBt = new Map(), ketQua = [];
let tongLoi = 0;
for (const f of tepTuan) {
  const loi = [], nhac = [], L = (s) => loi.push(s), N = (s) => nhac.push(s);
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(VAO, f), "utf8")); } catch (e) { L("không đọc được JSON: " + e.message); ketQua.push({ f, loi, nhac }); tongLoi++; continue; }
  const so = +f.slice(5, 7);
  if (d.phienBan !== 1) L("phienBan phải là 1");
  if (d.tuan !== so) L(`tuan = ${d.tuan} nhưng tên tệp là tuần ${so}`);
  if (!d.chuDe) L("thiếu chuDe");
  if (!GIONG.includes(d.giong)) N(`giong "${d.giong}" chưa có trong bảng giọng đọc (${GIONG.join(", ")}); trang dùng giọng Anh`);
  const muc = Array.isArray(d.muc) ? d.muc : (L("muc phải là danh sách"), []);
  const theoNgay = [0, 0, 0, 0, 0, 0];
  muc.forEach(m => { if (m.ngay >= 1 && m.ngay <= 5) theoNgay[m.ngay]++; });
  if (muc.length !== 25 || theoNgay.slice(1).some(n => n !== 5)) (NHAP ? N : L)(`cần 25 mục, mỗi ngày 5 mục; đang có ${muc.length} mục (thứ Hai–Sáu: ${theoNgay.slice(1).join(", ")})`);

  muc.forEach((m, i) => {
    const o = `mục ${i + 1} "${m.tu || m.id}"`, P = (s) => L(o + ": " + s);
    if (!/^[a-z0-9-]{1,60}$/.test(m.id || "")) P("id chỉ gồm chữ thường không dấu, số, gạch ngang");
    else if (idMuc.has(m.id)) P(`id "${m.id}" đã có ở ${idMuc.get(m.id)}`); else idMuc.set(m.id, f);
    for (const k of ["tu", "tuLoai", "nguonTen", "ipa", "amTiet", "nghia", "giaiNghia"]) if (!m[k] || typeof m[k] !== "string") P("thiếu " + k);
    if (!LOAI_MUC.includes(m.loaiMuc)) P("loaiMuc phải là " + LOAI_MUC.join(" / "));
    if (!NGUON.includes(m.nguon)) P("nguon phải là " + NGUON.join(" / "));
    if (!["A", "B"].includes(m.nhom)) P('nhom phải là "A" hoặc "B"');
    if (!(m.ngay >= 1 && m.ngay <= 5)) P("ngay phải từ 1 (thứ Hai) đến 5 (thứ Sáu)");
    if (m.giaiNghia && m.giaiNghia.split(/\s+/).length > 15) N(o + ": giaiNghia dài hơn 15 chữ");
    const g = m.gap || {};
    if (!m.gap) P("thiếu gap");
    else {
      if (!Array.isArray(g.cau) || g.cau.length < 2 || g.cau.length > 4) P("gap.cau cần 2–4 câu");
      else if (g.cau.filter(c => /\[\[.+?\]\]/.test(c)).length !== 1) P("gap.cau cần đúng một câu có [[từ]]");
      if (!Number.isInteger(g.soCauDau)) P("gap.soCauDau phải là số");
      if (!Array.isArray(g.phuongAn) || g.phuongAn.length !== 3) P("gap.phuongAn cần 3 phương án");
      if (!(g.dung >= 0 && g.dung <= 2)) P("gap.dung phải là 0, 1 hoặc 2");
      for (const k of ["bai", "hoi", "viSao"]) if (!g[k]) P("thiếu gap." + k);
      if (/^\s*đoán (trúng|đúng)/iu.test(g.viSao || "")) N(o + ': gap.viSao không cần mở bằng "Đoán trúng rồi" (trang tự ghi lời này khi bạn đoán trúng); trang tự bỏ phần mở đầu ấy');
      if (g.hinh && !fs.existsSync(path.join(VAO, "hinh", g.hinh))) P("chưa có hình hinh/" + g.hinh);
    }
    const loi1 = m.nhom === "A";
    for (const [k, ten] of [["hoTu", "viDu"], ["cumTu", "viDu"]]) {
      if (!Array.isArray(m[k]) || !m[k].length) { if (loi1) P("mục lõi cần " + k); continue; }
      m[k].forEach((x, j) => { if (!x[ten] || !/\[\[.+?\]\]/.test(x[ten])) P(`${k}[${j}].viDu cần câu có [[ ]]`); });
    }
    if (loi1) {
      if (!Array.isArray(m.loiHayGap) || m.loiHayGap.length < 2 || m.loiHayGap.length > 4) P("mục lõi cần 2–4 loiHayGap");
      if (!Array.isArray(m.deCau) || !m.deCau.length) P("mục lõi cần deCau");
    }
    (m.loiHayGap || []).forEach((x, j) => {
      if (!/^[a-z0-9-]{1,40}$/.test(x.ma || "")) P(`loiHayGap[${j}].ma chỉ gồm chữ thường không dấu, số, gạch ngang`);
      if (!x.nhan || x.nhan.length > 50) P(`loiHayGap[${j}].nhan cần có và ≤ 50 ký tự`);
      for (const k of ["loi", "goiY", "viDu"]) if (!x[k]) P(`thiếu loiHayGap[${j}].${k}`);
    });
    (m.deCau || []).forEach((x, j) => {
      if (!x.tinhHuong) P(`thiếu deCau[${j}].tinhHuong`);
      if (!Array.isArray(x.goiY) || x.goiY.length < 1 || x.goiY.length > 3) P(`deCau[${j}].goiY cần 1–3 chữ`);
    });
    const bt = Array.isArray(m.baiTap) ? m.baiTap : (P("thiếu baiTap"), []);
    if (loi1 && bt.length < 8) P(`mục lõi cần ít nhất 8 câu gặp lại (đang có ${bt.length})`);
    if (bt.length && !bt.some(b => b.dang === "y-nghia")) P("cần ít nhất một câu y-nghia (dùng cho bước chốt)");
    if (loi1 && !bt.some(b => b.dang === "nho-ra" || b.dang === "dung-cau")) P("mục lõi cần câu nho-ra hoặc dung-cau (bậc Chọn đúng)");
    bt.forEach((b, j) => {
      const q = `${o}, câu ${b.id || j + 1}: `, B = (s) => L(q + s);
      if (!/^[a-z0-9-]{1,60}$/.test(b.id || "")) B("id chỉ gồm chữ thường không dấu, số, gạch ngang");
      else if (idBt.has(b.id)) B(`id đã có ở ${idBt.get(b.id)}`); else idBt.set(b.id, f);
      if (!(b.dang in DANG)) { B("dang phải là " + Object.keys(DANG).join(" / ")); return; }
      if (!b.giaiThich) B("thiếu giaiThich");
      if (b.dang !== "dung-cau" && !/_{4}/.test(b.cau || "") && b.dang !== "y-nghia") B("cau cần chỗ trống ____");
      if (b.dang === "y-nghia" && !/\[\[.+?\]\]/.test(b.cau || "")) B("câu y-nghia cần đánh dấu [[từ]]");
      if (DANG[b.dang]) {
        if (!Array.isArray(b.phuongAn) || b.phuongAn.length !== DANG[b.dang]) B(`cần ${DANG[b.dang]} phương án`);
        else if (!(b.dung >= 0 && b.dung < b.phuongAn.length)) B("dung ngoài khoảng phương án");
        else if (new Set(b.phuongAn.map(K.chuan)).size !== b.phuongAn.length) B("hai phương án trùng nhau");
      }
      if (b.dang === "dang-tu") {
        if (!b.goc) B("thiếu goc");
        if (!Array.isArray(b.dapAn) || !b.dapAn.length) B("thiếu dapAn");
        if (b.phuongAn && !(b.dung >= 0 && b.dung < b.phuongAn.length)) B("dang-tu có phuongAn thì cần dung");
      }
      if (b.dang === "nho-ra") {
        if (!Array.isArray(b.dapAn) || !b.dapAn.length) B("thiếu dapAn");
        if (!b.goiY || typeof b.goiY !== "object") B("thiếu goiY {chuDau, nghia}");
        else if (b.goiY.chuDau && typeof b.goiY.chuDau === "string" && b.dapAn && K.chuan(b.dapAn[0]).charAt(0) !== K.chuan(b.goiY.chuDau).charAt(0)) B("goiY.chuDau khác chữ đầu của dapAn[0]");
      }
      if (b.dang === "dung-cau") {
        if (!Array.isArray(b.goiY) || b.goiY.length < 2) B("goiY cần ít nhất 2 chữ");
        if (!Array.isArray(b.cauMau) || !b.cauMau.length || b.cauMau.length > 2) B("cauMau cần 1–2 câu");
        if (!Array.isArray(b.kiem) || !b.kiem.length || b.kiem.some(k => !Array.isArray(k.co) || !k.co.length || !k.goiY)) B("kiem cần các dòng {co:[…], goiY}");
        else (b.cauMau || []).forEach(c => { const r = K.dungCauKiem(c, b); if (!r.dat) B(`câu mẫu "${c}" chưa qua chính các dòng kiem của nó`); });
      }
    });
    if (m.am && typeof m.am === "object") {
      const ds = [m.am.tu, m.am.tuCham, m.am.gap, ...(m.am.hoTu || []), ...(m.am.cumTu || []), ...Object.values(m.am.baiTap || {})].filter(Boolean);
      ds.forEach(t => { if (!fs.existsSync(path.join(VAO, "am", "tuan-" + f.slice(5, 7), t))) P("chưa có tệp âm am/tuan-" + f.slice(5, 7) + "/" + t); });
    }
  });
  // sổ lời: dò chữ tiếng Việt
  (function do_(x, k) {
    if (typeof x === "string") { if (!TRUONG_ANH.has(k)) CAM.forEach(([re, ten]) => { if (re.test(x)) N(`chữ "${ten}" trong ${k}: “${x.slice(0, 70)}”`); }); return; }
    if (Array.isArray(x)) return x.forEach(y => do_(y, k));
    if (x && typeof x === "object") for (const [kk, v] of Object.entries(x)) do_(v, kk);
  })(d, "");
  ketQua.push({ f, d, loi, nhac });
  tongLoi += loi.length;
}

for (const { f, loi, nhac, d } of ketQua) {
  console.log(`\n${f}: ${d ? d.muc.length + " mục" : ""} · ${loi.length ? loi.length + " lỗi" : "đạt"}${nhac.length ? " · " + nhac.length + " lời nhắc" : ""}`);
  loi.forEach(s => console.log("  ✗ " + s));
  nhac.forEach(s => console.log("  · " + s));
}
if (CHI_KIEM) process.exit(tongLoi ? 1 : 0);

const daChep = [];
for (const { f, d, loi } of ketQua) {
  if (loi.length || !d) continue;
  const so = f.slice(5, 7);
  if (CHI_TUAN && !CHI_TUAN.includes(Number(so))) continue;
  fs.mkdirSync(path.join(RA, "du-lieu"), { recursive: true });
  fs.writeFileSync(path.join(RA, "du-lieu", f), JSON.stringify(d));
  const amVao = path.join(VAO, "am", "tuan-" + so);
  if (fs.existsSync(amVao)) {
    // chỉ chép tệp âm thanh mà tệp tuần dùng; bỏ tệp cũ không còn dùng ở thư mục đích
    const amRa = path.join(RA, "am", "tuan-" + so), can = new Set();
    for (const m of d.muc) if (m.am) [m.am.tu, m.am.tuCham, m.am.gap, ...(m.am.hoTu || []), ...(m.am.cumTu || []), ...Object.values(m.am.baiTap || {})].filter(Boolean).forEach(t => can.add(t));
    fs.mkdirSync(amRa, { recursive: true });
    for (const t of fs.readdirSync(amRa)) if (/\.mp3$/i.test(t) && !can.has(t)) fs.rmSync(path.join(amRa, t));
    for (const t of can) fs.copyFileSync(path.join(amVao, t), path.join(amRa, t));
  }
  for (const m of d.muc) if (m.gap && m.gap.hinh) {
    fs.mkdirSync(path.join(RA, "du-lieu", "hinh"), { recursive: true });
    fs.copyFileSync(path.join(VAO, "hinh", m.gap.hinh), path.join(RA, "du-lieu", "hinh", m.gap.hinh));
  }
  daChep.push(d.tuan);
}
// danh sách tuần: giữ tuần đã đăng trước đó, thêm tuần mới
const dsTep = path.join(RA, "du-lieu", "danh-sach.json");
let cu = []; try { cu = JSON.parse(fs.readFileSync(dsTep, "utf8")).tuan || []; } catch (e) { /* chưa có */ }
const tuan = [...new Set([...cu, ...daChep])].filter(n => n >= 1 && fs.existsSync(path.join(RA, "du-lieu", "tuan-" + String(n).padStart(2, "0") + ".json"))).sort((a, b) => a - b);
if (daChep.length) { fs.mkdirSync(path.dirname(dsTep), { recursive: true }); fs.writeFileSync(dsTep, JSON.stringify({ tuan, capNhat: new Date().toISOString() })); }
// mục lục từ cho hồ sơ, Phòng học, Kế hoạch tuần (tv_ho_so chỉ trả mã từ): { tu: { mã: [chữ, nghĩa, tuần, nhóm] } }, vài chục KB cho 26 tuần
if (daChep.length) {
  const ml = {};
  for (const n of tuan) for (const m of JSON.parse(fs.readFileSync(path.join(RA, "du-lieu", "tuan-" + String(n).padStart(2, "0") + ".json"), "utf8")).muc || [])
    ml[m.id] = [m.tu, m.nghia || "", n, m.nhom || ""];
  fs.writeFileSync(path.join(RA, "du-lieu", "muc-luc.json"), JSON.stringify({ tuan, capNhat: new Date().toISOString(), tu: ml }));
}
console.log(`\nĐã chép: ${daChep.length ? "tuần " + daChep.join(", ") : "chưa tuần nào"} → ${path.relative(process.cwd(), RA) || RA}`);
process.exit(tongLoi ? 1 : 0);
