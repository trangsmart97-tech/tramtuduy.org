// Lõi đối chiếu hồ sơ (QĐ-082 điều 5; G4 + G5, cô Trang duyệt 13/12/2026, QĐ-099, QĐ-102).
// Một bản mã chạy ở hai nơi:
//   - Edge Function doi-chieu-ho-so (supabase/functions/doi-chieu-ho-so), pg_cron gọi 23:00 mỗi đêm, máy cô tắt vẫn chạy;
//   - công cụ trên máy cô cong-cu/ho-so/doi-chieu.mjs (chạy bù khi mở máy, chạy thử bản migration chưa áp).
// Không dùng thư viện của Node hay Deno: nơi gọi đưa vào hai hàm docSql(sql) → mảng dòng (giao dịch CHỈ ĐỌC)
// và goiRpc(ham, ma) → kết quả hàm RPC gọi như trang web gọi (khoá công khai).
//
// Cách làm: một câu SQL chỉ đọc lấy dữ liệu thô từ bảng gốc; mã JavaScript ở đây tự tính lại từng số (không dùng hàm ld_*,
// ln_*), rồi so với đúng gói số mà trang web nhận. Mã học sinh (đường dẫn riêng) chỉ dùng để gọi hàm, không in, không ghi.
//
// Phần so: bậc chủ đề, kỹ năng, các lần gặp chủ đề, bài Tầng 3 trong 7 ngày, chỗ cần gỡ, Đề đầu vào, bài gốc (G1–G3 cũ);
// bài viết và kỹ năng viết (tinh-viet.mjs); Từ vựng (tinh-tu-vung.mjs); G4: bậc năm việc nghe (ln_doi_tai), thẻ Mốc và
// thi thử (ld_moc). Cốt lõi (G2) do phiên Hồ sơ B thêm vào lõi này. Thêm phần "Cần cô để ý" (không tính là lệch): câu chờ cô chấm quá
// 2 ngày, bài viết chờ chấm hoặc duyệt kỹ năng quá 2 ngày, lượt làm bài bỏ dở.
import { SQL_VIET, tinhViet, soViet } from "./tinh-viet.mjs";
import { SQL_TU_VUNG, soTuVung } from "./tinh-tu-vung.mjs";
import { laCotLoi, tinhCotLoi, soCotLoi } from "./tinh-cot-loi.mjs";
import { SQL_PHONG_THI, soPhongThi } from "./tinh-phong-thi.mjs";
// Khối nghe câu 5–6, G8 (thẻ C): sanSang, soDuHaiLuot, chac, tuiTu của ln_doi_tai và bài đã nghe của ln_vao.
import { SQL_NGHE as SQL_NGHE_MOI, soNghe as soNgheMoi } from "./tinh-nghe.mjs";

export const LOAI_TINH = ["tang3", "moc", "thuc_chien", "dau_vao"], LOAI_HOC = ["tang3", "moc", "thuc_chien"];
export const GIO_CHO_CHAM = 48;   // câu chờ cô chấm quá 2 ngày thì báo
export const GIO_BO_DO = 3;       // lượt đã bắt đầu quá 3 giờ mà chưa nộp là bỏ dở

// ---------- Tiện ích ----------
// Đúng/sai sau khi cô chấm (cùng luật với trang kết quả Đề đầu vào, Mốc: noi_bo.ld_cau_sau_cham).
export function dungSauCham(c) {
  if (c.dung !== null && c.dung !== undefined) return c.dung;
  if (c.tay > 0 && c.cho === 0 && !["viet", "tuluan"].includes(c.kieu || "")) return Number(c.diem ?? 0) >= Number(c.toi ?? 0);
  return null;
}
export const tenGon = (t) => String(t ?? "").replace(/^Tầng 3 THỬ \(kiểm định\): /, "").replace(/, Tầng 3:.*$/, "");
export function ngayVN(d = new Date()) { return new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); }
export const gioVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
const truNgay = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const nhom = (ds, f) => { const m = new Map(); for (const c of ds) { const k = f(c); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(c); } return m; };
const s = (x) => JSON.stringify(x);
const ngayGio = (iso) => { const t = gioVN(new Date(iso)); return `${t.slice(11)} ${t.slice(8, 10)}/${t.slice(5, 7)}`; };

// ---------- SQL ----------
// Kho đã có khối nào (migration chưa áp thì bỏ qua phần đó, không làm hỏng cả lần đối chiếu).
export const SQL_CO = `select
  to_regclass('public.viet_muc') is not null and to_regclass('public.viet_bai') is not null as co_viet,
  to_regprocedure('public.tv_ho_so(text,date)') is not null as co_tv,
  to_regprocedure('public.ln_doi_tai(text)') is not null and to_regclass('public.ln_lam') is not null
    and to_regprocedure('noi_bo.ln_bac(uuid,integer)') is not null as co_nghe,
  to_regprocedure('public.ld_moc(text)') is not null as co_moc,
  to_regprocedure('public.ld_ho_so_diem(text)') is not null as co_g12,
  to_regclass('public.go_diem_dot') is not null as co_go_diem,
  to_regclass('public.dap_an_nghe') is not null and to_regclass('public.ln_lam') is not null as co_nghe_moi,
  to_regprocedure('public.ln_vao(text)') is not null as co_vao`;

// Nghe: mọi bài nghe của một bạn, kèm lần nộp (ln_lam) và từng câu (cau_tra_loi + ln_cau).
const SQL_NGHE = (hs) => `(select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'ngay', b.ngay, 'luc', b.tao_luc,
     'lan', l.lan, 'lanNghe', l.lan_nghe, 'cham', l.cham, 'giong', l.giong, 'doDai', l.do_dai_giay, 'tmp', l.tu_moi_phut,
     'tuSua', (select count(*) from public.ln_cau q where q.bai_lam_id = b.id and q.tu_sua_luc is not null),
     'cau', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_cau, 'dung', c.dung, 'chac', c.chac,
               'viec', q.viec, 'loi', q.loi, 'doiCach', q.doi_cach)), '[]')
             from public.cau_tra_loi c join public.ln_cau q on q.bai_lam_id = c.bai_lam_id and q.ma_cau = c.ma_cau
             where c.bai_lam_id = b.id))), '[]')
   from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
   where b.hoc_sinh_id = ${hs} and b.loai = 'nghe')`;

// Lượt chưa nộp (để báo bỏ dở).
const SQL_DANG = (hs) => `(select coalesce(jsonb_agg(jsonb_build_object('de', l.ma_de, 'ten', t.tieu_de, 'loai', t.loai, 'lan', l.lan,
     'batDau', l.bat_dau, 'dong', t.dong,
     'soCau', case when jsonb_typeof(l.tra_loi) = 'object' then (select count(*) from jsonb_object_keys(l.tra_loi)) else 0 end)), '[]')
   from public.luot_thi l join public.de_thi t on t.ma = l.ma_de where l.hoc_sinh_id = ${hs} and l.nop is null)`;

// banMoi: biểu thức SQL thay cho hàm ld_ho_so (chạy thử bản migration chưa áp; chỉ công cụ trên máy cô dùng).
// Mọi bài làm của một bạn, mỗi câu kèm đúng/sai, điểm, chấm tay, loại câu; giờ đóng đề (Mốc), số lần và các lần (Cốt lõi).
// Cũng dùng trong bài thử PGlite (thu_ho_so_cot_loi.mjs).
export const SQL_GOC = (hs) => `
  (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'loai', b.loai, 'ma_bai', b.ma_bai, 'ten', b.ten_bai, 'ngay', b.ngay, 'luc', b.tao_luc,
     'so_lan', b.so_lan, 'cac_lan', b.cac_lan,
     -- Hết giờ thi chính thức: lop_dong nếu có (Mốc mở làm lại thì dong dời tới 31/07/2027), không thì dong (cùng ld_moc, 20261221000003).
     'dong', (select coalesce(d.lop_dong, d.dong) from public.de_thi d where d.ma = b.ma_bai),
     'cau', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_cau, 'mon', c.nhom_mon, 'cd', c.ma_chu_de, 'kn', c.ma_ky_nang,
               'dung', c.dung, 'chac', c.chac, 'diem', c.diem, 'toi', c.diem_toi_da,
               'kieu', d.noi_dung->'cau'->c.ma_cau->>'loai', 'loaiCau', d.noi_dung->'cau'->c.ma_cau->>'loaiCau',
               'tay', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau),
               'cho', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau and t.diem is null))), '[]')
             from public.cau_tra_loi c left join public.dap_an_de d on d.ma_de = b.ma_bai where c.bai_lam_id = b.id))), '[]')
   from public.bai_lam b where b.hoc_sinh_id = ${hs})`;

export const sqlChinh = ({ banMoi = null, coViet = false, coTv = false, coNghe = false, coG12 = false, coNgheMoi = false, coGoDiem = false } = {}) => `
with ds as (
  select distinct on (hs.id) hs.*, m.ma from public.hoc_sinh hs join public.ma_thi m on m.hoc_sinh_id = hs.id
  where not hs.la_mau and hs.dang_hoc order by hs.id, m.ma
)
select hs.ma_hs, hs.ho_ten, hs.ma,
  ${banMoi || "null"} as hoso,
  ${SQL_GOC("hs.id")} as goc,
  (select coalesce(jsonb_object_agg(x.ma_chu_de, x.bac), '{}') from public.ld_bac_chu_de x where x.hoc_sinh_id = hs.id) as bac_goc,
  ${coViet ? SQL_VIET("hs.id") : "null"} as viet,
  ${coTv ? SQL_TU_VUNG("hs.id") : "null"} as tv_goc,
  ${coNghe ? SQL_NGHE("hs.id") : "null"} as nghe_goc,
  ${coNgheMoi ? SQL_NGHE_MOI("hs.id") : "null"} as nghe_moi_goc,
  ${coG12 ? SQL_PHONG_THI("hs.id", coGoDiem) : "null"} as g12_goc,
  ${SQL_DANG("hs.id")} as dang,
  to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') as luc_kiem
from ds hs order by hs.ma_hs`;

// ---------- Tính lại từ bảng gốc: hồ sơ chung ----------
// coCl: hàm hồ sơ đã có khối Cốt lõi (migration 20261220000001, G2) thì bài Cốt lõi (lần đầu) vào kỹ năng, chủ đề, chỗ cần gỡ, bài gốc.
export function tinhLai(r, nay = ngayVN(), coCl = false) {
  const cau = [];
  for (const b of r.goc) for (const c of b.cau) cau.push({ ...c, dung: dungSauCham(c), bai: b.id, loai: b.loai, ten: b.ten, ngay: b.ngay, luc: b.luc, cl: coCl && laCotLoi(b) });
  const tinh = cau.filter((c) => (LOAI_TINH.includes(c.loai) || c.cl) && c.dung !== null);
  const hoc = new Set(cau.filter((c) => (LOAI_HOC.includes(c.loai) || c.cl) && c.cd).map((c) => c.cd));
  const bac = Object.fromEntries(Object.entries(r.bac_goc).filter(([k]) => hoc.has(k)));
  const dem = (ds) => [ds.filter((c) => c.dung).length, ds.length];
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

// ---------- G4. Bậc năm việc nghe (cùng luật noi_bo.ln_bac, 20261213000001) ----------
// Tuần lịch của khoá: tuần 1 = 14/12/2026; nghỉ Tết 01/02–14/02/2027 gộp vào tuần 7; bài trước 14/12 tính vào tuần 1.
export function tuanLich(iso) {
  const D = (x) => Date.parse(x + "T00:00:00Z"), d = D(iso), ngay = (a, b) => Math.round((a - b) / 864e5);
  if (d < D("2027-02-01")) return Math.max(1, Math.trunc(ngay(d, D("2026-12-14")) / 7) + 1);
  if (d < D("2027-02-15")) return 7;
  return 8 + Math.trunc(ngay(d, D("2027-02-15")) / 7);
}
// Bậc của tuần w: lần nộp đầu (ln_lam.lan = 1) của các tuần w-3..w. Chính tả không hạ bậc nghe.
export function bacNghe(nghe, w) {
  const dau = nghe.filter((b) => b.lan === 1 && tuanLich(b.ngay) >= w - 3 && tuanLich(b.ngay) <= w);
  const cau = dau.flatMap((b) => b.cau.filter((c) => c.viec != null && c.dung !== null && c.dung !== undefined).map((c) => ({
    ...c, bai: b.id, luc: b.luc,
    dungNghe: c.dung === true || c.loi === "chinh-ta",
    dkThi: Number(b.lanNghe) <= 2 && b.cham === false,
    kho: (b.giong ?? "Mỹ") !== "Mỹ" || Number(b.doDai ?? 0) >= 90 || Number(b.tmp ?? 0) >= 140,
  })));
  const ng2 = cau.filter((c) => c.viec === "NG2").sort((a, b) => String(b.luc).localeCompare(String(a.luc)));
  const giaiMa = ng2.length > 0 && cau.some((c) => c.viec === "NG2" && c.bai === ng2[0].bai && ["am-cuoi", "mao-tu"].includes(c.loi));
  const kq = {};
  for (const [viec, ds] of nhom(cau, (c) => c.viec)) {
    const dem = (f) => ds.filter(f).length, baiCua = (f) => new Set(ds.filter(f).map((c) => c.bai)).size;
    const tong = ds.length, dung = dem((c) => c.dungNghe), soBai = baiCua(() => true);
    const nThi = dem((c) => c.dkThi), bThi = baiCua((c) => c.dkThi), dThi = dem((c) => c.dkThi && c.dungNghe);
    const nKd = dem((c) => c.dkThi && c.chac !== "doan"), dKd = dem((c) => c.dkThi && c.dungNghe && c.chac !== "doan");
    const coKho = ds.some((c) => c.dkThi && c.kho), nChac = dem((c) => c.chac === "chac"), chacSai = dem((c) => c.chac === "chac" && !c.dungNghe);
    const caCau = ds.some((c) => c.doiCach === "ca-cau" && c.dungNghe);
    let bac = 0;
    if (!(tong < 4 || soBai < 2)) {
      const theoSo = nThi >= 10 && bThi >= 3 && coKho && nKd > 0 && dKd >= 0.7 * nKd && chacSai <= 0.15 * nChac && dThi >= 0.7 * nThi ? 4
        : nThi >= 6 && bThi >= 2 && dThi >= 0.7 * nThi ? 3 : dung >= 0.7 * tong ? 2 : 1;
      const tran = viec === "NG2" && giaiMa ? 2 : viec === "NG4" && !caCau ? 3 : 4;
      bac = Math.min(theoSo, tran);
    }
    kq[viec] = { bac, dung, tong, bai: soBai };
  }
  return kq;
}
export function soNghe(web, nghe, nay) {
  const lech = [], ghi = (cho, w, t) => lech.push({ cho, web: w, that: t });
  const w = tuanLich(nay), viec = bacNghe(nghe, w), vWeb = (web && web.viec) || {};
  if (web && web.tuanNay !== w) ghi("Nghe: tuần đang xét", `tuần ${web.tuanNay}`, `tuần ${w}`);
  const chu = (x) => (x ? `bậc ${x.bac}, ${x.dung} trên ${x.tong} câu, ${x.bai} bài` : "không có câu");
  for (const k of new Set([...Object.keys(vWeb), ...Object.keys(viec)]).values())
    if (chu(vWeb[k]) !== chu(viec[k])) ghi(`Nghe: việc ${k}`, chu(vWeb[k]), chu(viec[k]));
  const soBai = nghe.filter((b) => b.lan === 1).length, tuSua = nghe.reduce((a, b) => a + Number(b.tuSua || 0), 0);
  if (web && Number(web.soBai) !== soBai) ghi("Nghe: số bài đã nộp lần đầu", String(web.soBai), String(soBai));
  if (web && Number(web.tuSua) !== tuSua) ghi("Nghe: số câu tự sửa", String(web.tuSua), String(tuSua));
  return { lech, viec, soBai };
}

// ---------- G4. Thẻ Mốc và thi thử (cùng luật public.ld_moc + noi_bo.ld_goi_ket_qua, 20261216000001) ----------
// Chỉ bài lần 1 (bai_lam), chỉ khi đề đã đóng giờ.
export function tinhMoc(goc, bayGio = Date.now()) {
  return goc.filter((b) => ["moc", "thuc_chien"].includes(b.loai) && b.dong && Date.parse(b.dong) <= bayGio)
    .sort((a, b) => (a.ngay + a.luc).localeCompare(b.ngay + b.luc))
    .map((b) => {
      const cs = b.cau.map((c) => ({ ...c, d: dungSauCham(c) }));
      const mon = [...nhom(cs.filter((c) => c.d !== null), (c) => c.mon)].map(([m, x]) => `${m} ${x.filter((c) => c.d).length}/${x.length}`).sort();
      return { ma: b.ma_bai, ten: tenGon(b.ten), choCham: cs.filter((c) => c.cho > 0).length, mon,
        viet: cs.filter((c) => ["viet", "tuluan"].includes(c.kieu || "") && c.tay > 0).length };
    });
}
export function soMoc(web, goc, bayGio) {
  const lech = [], that = tinhMoc(goc, bayGio);
  const chu = (x) => `${x.ma}: ${x.mon.join(", ") || "chưa có câu đã chấm"}; còn chấm ${x.choCham}; phần viết ${x.viet}`;
  const a = (web || []).map((x) => chu({ ma: x.ma, choCham: Number(x.choCham), viet: (x.phanViet || []).length,
    mon: (x.mon || []).map((m) => `${m.mon} ${m.dung}/${m.tong}`).sort() })).sort();
  const b = that.map(chu).sort();
  if (s(a) !== s(b)) lech.push({ cho: "Thẻ Mốc và thi thử", web: a.join(" | ") || "không có", that: b.join(" | ") || "không có" });
  return { lech, moc: that };
}

// ---------- G4. Cần cô để ý (không tính là lệch) ----------
export function canDeY(r, bayGio = Date.now()) {
  const qua = (iso, gio) => iso && bayGio - Date.parse(iso) > gio * 3600e3;
  const choCham = [], theoLich = [];
  for (const b of r.goc) {
    const n = b.cau.filter((c) => c.cho > 0).length;
    if (n && qua(b.luc, GIO_CHO_CHAM)) choCham.push({ ten: tenGon(b.ten), loai: b.loai, luc: b.luc, soCau: n, viec: "chấm điểm câu" });
  }
  // Bài viết đã nộp mà kỹ năng viết chưa chấm xong hoặc chưa duyệt (G9: cô Ngọc chấm, cô Nguyên đọc lại, cô Trang duyệt).
  if (r.viet) {
    const baiById = new Map(r.viet.bai.map((b) => [b.id, b]));
    const daCham = new Set(r.viet.vb.map((v) => v.bai_lam_id));
    const laViet = (l) => l.cau.some((c) => c.loai === "tuluan" && (l.loaiDe === "bai_viet" || /^TV(2[1-9]|3[0-3])$/.test(c.cd ?? "")));
    for (const l of r.viet.luot) {
      const b = baiById.get(l.bai);
      if (!l.nop || !b || b.duyet || !laViet(l) || !qua(l.nop, GIO_CHO_CHAM)) continue;
      const muc = { ten: tenGon(b.ten), loai: l.loaiDe, luc: l.nop, soCau: 1, viec: daCham.has(b.id) ? "duyệt kỹ năng viết" : "chấm kỹ năng viết" };
      // Bài viết Đề đầu vào: cô Ngọc, cô Nguyên ghi mức kỹ năng viết sau buổi tập 21–23/12 (điều phối 13/12), nên là chờ theo lịch, không phải quá hạn.
      (l.loaiDe === "dau_vao" ? theoLich : choCham).push(muc);
    }
  }
  const boDo = (r.dang || []).filter((l) => qua(l.batDau, GIO_BO_DO))
    .map((l) => ({ ten: tenGon(l.ten || l.de), luc: l.batDau, soCau: Number(l.soCau || 0), lan: l.lan, hetHan: !!(l.dong && Date.parse(l.dong) < bayGio) }));
  const xep = (ds) => ds.sort((a, b) => String(a.luc).localeCompare(String(b.luc)));
  return { choCham: xep(choCham), boDo, theoLich: xep(theoLich) };
}

// ---------- So từng số ----------
export function doiChieu(r, nay = ngayVN(), bayGio = Date.now()) {
  const h = r.hoso || {}, coCl = !!h.cotLoi, k = tinhLai(r, nay, coCl), lech = [], ghi = (cho, web, that) => lech.push({ cho, web, that });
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
  const coGoc = Array.isArray(h.baiGoc);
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
  // Bài viết và kỹ năng viết (G9): chỉ bài cô Trang đã duyệt.
  const coViet = !!(r.viet && h.baiViet && h.kyNangViet);
  if (coViet) lech.push(...soViet(h, tinhViet(r.viet)));
  // Từ vựng (G3)
  const coTv = !!(r.tv && r.tv_goc);
  if (coTv) lech.push(...soTuVung(r.tv, r.tv_goc));
  // Cốt lõi (G2): khối cotLoi so với tính lại từ bai_lam (cả cac_lan), cau_tra_loi, dap_an_de (loaiCau).
  if (coCl) lech.push(...soCotLoi(h, k.cotLoi));
  // Kỹ năng phòng thi, điểm kiến thức, các lần làm (G12, G10): khối ld_ho_so_diem so với luot_thi, ld_cau_lam, cau_tra_loi.
  const coG12 = !!(r.g12 && r.g12_goc);
  if (coG12) lech.push(...soPhongThi(r.g12, r.g12_goc));
  // Khối nghe câu 5–6, G8: ln_doi_tai và ln_vao so với bai_lam, ln_lam, cau_tra_loi, ln_cau, dap_an_nghe.
  const coNgheMoi = !!(r.nghe && r.nghe_moi_goc), coNgheKhoaMoi = coNgheMoi && "sanSang" in r.nghe;
  if (coNgheMoi) lech.push(...soNgheMoi(r.nghe, r.nghe_moi_goc, r.vaoNghe));
  // G4: nghe, Mốc
  const coNghe = !!(r.nghe && r.nghe_goc);
  let nghe = null;
  if (coNghe) { nghe = soNghe(r.nghe, r.nghe_goc, nay); lech.push(...nghe.lech); }
  const coMoc = Array.isArray(r.moc);
  let moc = null;
  if (coMoc) { moc = soMoc(r.moc, r.goc, bayGio); lech.push(...moc.lech); }
  return { lech, k, coGoc, coViet, coTv, coCl, coG12, coNgheMoi, coNgheKhoaMoi, coNghe, coMoc, nghe, moc, deY: canDeY(r, bayGio) };
}

// ---------- Chạy một lần ----------
// docSql(sql) → mảng dòng (giao dịch chỉ đọc). goiRpc(ham, ma) → kết quả JSON. banMoi: xem sqlChinh.
// Trả { rows, kq, co, lucKiem, tongLech, soDeY }. rows không còn mã học sinh khi trả về.
export async function chayDoiChieu({ docSql, goiRpc, banMoi = null, bayGio = new Date(), giuThem = false }) {
  const co = (await docSql(SQL_CO))[0] || {};
  const rows = await docSql(sqlChinh({ banMoi, coViet: co.co_viet === true, coTv: co.co_tv === true, coNghe: co.co_nghe === true, coG12: co.co_g12 === true, coGoDiem: co.co_go_diem === true, coNgheMoi: co.co_nghe_moi === true }));
  for (const r of rows) {
    const [hoso, dv, tv, nghe, moc, g12, vaoNghe] = await Promise.all([
      banMoi ? Promise.resolve(r.hoso) : goiRpc("ld_ho_so", r.ma),
      goiRpc("ld_dau_vao", r.ma),
      co.co_tv === true ? goiRpc("tv_ho_so", r.ma) : null,
      co.co_nghe === true ? goiRpc("ln_doi_tai", r.ma) : null,
      co.co_moc === true ? goiRpc("ld_moc", r.ma) : null,
      co.co_g12 === true ? goiRpc("ld_ho_so_diem", r.ma) : null,
      co.co_vao === true ? goiRpc("ln_vao", r.ma) : null,
    ]);
    Object.assign(r, { hoso, dv, tv, nghe, moc, g12, vaoNghe });
    delete r.ma;   // không giữ mã sau khi gọi xong
  }
  const nay = ngayVN(bayGio), ms = bayGio.getTime();
  const kq = rows.map((r) => ({ r, ...doiChieu(r, nay, ms) }));
  const lucKiem = rows[0]?.luc_kiem ?? gioVN(bayGio);
  return { rows: giuThem ? rows : undefined, kq, co, lucKiem, banMoi: !!banMoi,
    tongLech: kq.reduce((a, x) => a + x.lech.length, 0),
    soDeY: kq.reduce((a, x) => a + x.deY.choCham.length + x.deY.boDo.length, 0) };
}

// ---------- Báo cáo ----------
// nguon: "máy chủ (Edge Function doi-chieu-ho-so, 23:00 mỗi đêm)" hoặc "máy cô". tenMig: chỉ khi banMoi.
export function baoCao(kqChay, { nguon = "máy cô", tenMig = "" } = {}) {
  const { kq, co, lucKiem, banMoi, tongLech } = kqChay;
  const dong = [];
  dong.push(`# Đối chiếu hồ sơ với bảng bài làm thật · ${lucKiem.slice(8, 10)}/${lucKiem.slice(5, 7)}/${lucKiem.slice(0, 4)}`);
  dong.push("");
  dong.push(`- Giờ kiểm: ${lucKiem.slice(11)} (giờ Việt Nam), chạy trên ${nguon}, ${banMoi ? `bản hàm mới trong migration ${tenMig.slice(0, 14)} (chưa áp, chạy thử chỉ đọc)` : "hàm public.ld_ho_so đang chạy trên web thật"}.`);
  dong.push(`- Nguồn: Supabase dự án tramtuduy, bảng bai_lam (kể cả cac_lan của bài Cốt lõi), cau_tra_loi, cham_tay, dap_an_de, de_thi, luot_thi, ld_bac_chu_de${co.co_viet ? ", viet_bai, viet_muc, viet_ky_nang" : ""}${co.co_tv ? ", tv_hs_tu, tv_buoi (so với hàm tv_ho_so)" : ""}${co.co_nghe ? ", ln_lam, ln_cau" + (co.co_nghe_moi ? ", dap_an_nghe" : "") + " (so với hàm ln_doi_tai" + (co.co_vao ? ", ln_vao" : "") + ")" : ""}${co.co_g12 ? ", ld_cau_lam (so với hàm ld_ho_so_diem)" : ""}${co.co_moc ? " (Mốc so với hàm ld_moc)" : ""} (đọc trong giao dịch chỉ đọc). Công cụ: \`supabase/functions/_shared/ho-so/doi-chieu-loi.mjs\`.`);
  dong.push(`- Kết quả: **${kq.length} học sinh, ${tongLech === 0 ? "khớp 100%" : tongLech + " chỗ lệch"}**.`);
  dong.push("");
  dong.push("| Học sinh | Bài | Câu | Chủ đề đã học | Bài nghe lần đầu | Mốc, thi thử | Chỗ lệch |");
  dong.push("|---|---|---|---|---|---|---|");
  for (const x of kq) dong.push(`| ${x.r.ho_ten} (${x.r.ma_hs}) | ${x.r.goc.length} | ${x.k.soCau} | ${x.k.hoc.size} | ${x.nghe ? x.nghe.soBai : "–"} | ${x.moc ? x.moc.moc.length : "–"} | ${x.lech.length || "khớp"} |`);
  for (const x of kq.filter((x) => x.lech.length)) {
    dong.push("", `## ${x.r.ho_ten} (${x.r.ma_hs})`, "", "| Chỗ | Hồ sơ ghi | Bảng bài làm thật |", "|---|---|---|");
    const gom = new Map();
    for (const l of x.lech) { const key = l.web + "|" + l.that; if (!gom.has(key)) gom.set(key, []); gom.get(key).push(l.cho); }
    for (const [key, cho] of gom) { const [w, t] = key.split("|"); dong.push(`| ${cho.length > 3 ? cho.slice(0, 3).join(", ") + ` và ${cho.length - 3} chỗ cùng kiểu` : cho.join(", ")} | ${w} | ${t} |`); }
  }
  // Cần cô để ý
  const choCham = kq.flatMap((x) => x.deY.choCham.map((c) => ({ ...c, hs: x.r })));
  const boDo = kq.flatMap((x) => x.deY.boDo.map((c) => ({ ...c, hs: x.r })));
  dong.push("", "## Cần cô để ý (không tính là lệch)", "");
  const LOAI = { tang3: "Tầng 3", moc: "Mốc", thuc_chien: "thi thử", dau_vao: "Đề đầu vào", de: "đề", bai_viet: "bài viết", tu_kiem: "tự kiểm", nghe: "nghe" };
  const theoLich = kq.flatMap((x) => (x.deY.theoLich || []).map((c) => ({ ...c, hs: x.r })));
  if (!choCham.length) dong.push("- Không có bài nào chờ cô chấm quá 2 ngày.");
  else {
    dong.push(`- **${choCham.length} bài chờ cô chấm quá 2 ngày:**`);
    for (const c of choCham) dong.push(`  - ${c.hs.ho_ten} (${c.hs.ma_hs}) · ${c.ten} (${LOAI[c.loai] || c.loai || "bài"}) · nộp ${ngayGio(c.luc)} · ${c.viec}${c.viec === "chấm điểm câu" ? ` (${c.soCau} câu)` : ""}`);
  }
  if (theoLich.length) dong.push(`- ${theoLich.length} bài viết Đề đầu vào chờ theo lịch kỹ năng viết (cô Ngọc, cô Nguyên ghi sau buổi tập 21–23/12), không tính là quá hạn: ` +
    theoLich.map((c) => `${c.hs.ho_ten} (${c.hs.ma_hs})`).join(", ") + ".");
  if (!boDo.length) dong.push("- Không có lượt làm bài bỏ dở (bắt đầu quá 3 giờ mà chưa nộp).");
  else {
    dong.push(`- **${boDo.length} lượt làm bài bỏ dở** (bắt đầu quá 3 giờ mà chưa nộp):`);
    for (const c of boDo) dong.push(`  - ${c.hs.ho_ten} (${c.hs.ma_hs}) · ${c.ten}${c.lan > 1 ? ` (lần ${c.lan})` : ""} · bắt đầu ${ngayGio(c.luc)} · đã trả lời ${c.soCau} câu${c.hetHan ? " · đề đã đóng" : ""}`);
  }
  const ghiChu = [];
  if (kq.some((x) => !x.coCl)) ghiChu.push("hàm hồ sơ đang chạy chưa trả khối Cốt lõi (cotLoi), nên chưa kiểm phần Cốt lõi. Phần này kiểm được khi migration 20261220000001 đã áp.");
  if (!co.co_g12) ghiChu.push("kho chưa có khối kỹ năng phòng thi, điểm kiến thức (migration 20261221000001), nên chưa kiểm phần này.");
  if (!co.co_tv) ghiChu.push("kho chưa có khối Từ vựng của hồ sơ (migration 20261219200001), nên chưa kiểm phần từ vựng.");
  if (!co.co_viet) ghiChu.push("kho chưa có Sổ kỹ năng viết (migration 20261219000001), nên chưa kiểm phần bài viết và kỹ năng viết.");
  else if (kq.some((x) => !x.coViet)) ghiChu.push("hàm hồ sơ đang chạy chưa trả baiViet, kyNangViet, nên chưa kiểm phần bài viết. Phần này kiểm được khi migration 20261219000002 đã áp.");
  if (kq.some((x) => !x.coGoc)) ghiChu.push("hàm đang chạy chưa trả bài gốc (baiGoc), nên chưa kiểm được phần bấm vào số để xem bài gốc.");
  if (!co.co_nghe) ghiChu.push("kho chưa có khối nghe chung (migration 20261213000001), nên chưa kiểm bậc nghe.");
  if (co.co_nghe && kq.some((x) => x.coNgheMoi && !x.coNgheKhoaMoi)) ghiChu.push("khối nghe chưa có sanSang, soDuHaiLuot, chac, tuiTu (migration 20261219300001 chưa áp), nên mới kiểm phần bài đã nghe.");
  if (!co.co_moc) ghiChu.push("kho chưa có hàm ld_moc, nên chưa kiểm thẻ Mốc.");
  for (const g of ghiChu) dong.push("", "Ghi chú: " + g);
  return dong.join("\n") + "\n";
}

// ---------- Thư cho cô (QĐ-099 câu 1, QĐ-104) ----------
// Gửi khi hồ sơ của học sinh thật (mã HS-…) có chỗ lệch; bạn thử (THU-…) chỉ ghi trong báo cáo, không gửi thư.
// Thư chỉ ghi mã HS-xx, không ghi tên, không ghi mã riêng. thu = true: thư thử, gửi cả khi khớp.
// Trả null khi không cần gửi, hoặc { tieuDe, chu }.
const ngayVi = (luc) => `${luc.slice(8, 10)}/${luc.slice(5, 7)}/${luc.slice(0, 4)}`;
// Tên nhóm của một chỗ lệch, bỏ mã chủ đề, kỹ năng, tên bài: "Kỹ năng KN03" → "Kỹ năng", "Nghe: việc NG2" → "Nghe".
const nhomCho = (cho) => cho.includes(":") ? cho.split(":")[0] : cho.startsWith("Bài gốc") ? "Bài gốc" : cho.replace(/\s\S*\d\S*$/, "");
export function thuBao(kqChay, { thu = false } = {}) {
  const that = kqChay.kq.filter((x) => /^HS-/.test(x.r.ma_hs));
  const lech = that.filter((x) => x.lech.length);
  if (!lech.length && !thu) return null;
  const tong = lech.reduce((a, x) => a + x.lech.length, 0), luc = kqChay.lucKiem;
  const dau = thu ? "[Thư thử] " : "";
  const tieuDe = lech.length
    ? `${dau}Đối chiếu hồ sơ ${ngayVi(luc)}: ${tong} chỗ lệch (${lech.map((x) => x.r.ma_hs).join(", ")})`
    : `${dau}Đối chiếu hồ sơ ${ngayVi(luc)}: ${that.length} bạn, khớp hết`;
  const chu = [
    "Cô Trang ơi, Ong Vàng báo cô kết quả đối chiếu hồ sơ ạ.",
    thu ? "Đây là thư thử, để cô biết thư đối chiếu đã đến được hộp thư của cô. Từ nay Ong Vàng chỉ gửi thư khi có chỗ lệch." : null,
    "",
    `Lúc ${luc.slice(11)} ngày ${ngayVi(luc)}, Ong Vàng tính lại mọi số trên hồ sơ của ${that.length} bạn từ bài làm thật, rồi so với số trang web đang hiện.`,
    "",
    lech.length ? `Hồ sơ của ${lech.length} bạn có số khác với bài làm thật:` : "Hồ sơ của mọi bạn đều khớp với bài làm thật.",
    ...lech.map((x) => `- ${x.r.ma_hs}: ${x.lech.length} chỗ (${[...new Set(x.lech.map((l) => nhomCho(l.cho)))].slice(0, 3).join("; ")})`),
    lech.length ? "Hồ sơ của các bạn còn lại khớp." : null,
    "",
    lech.length ? "Cô không cần làm gì ngay: phiên Hồ sơ đọc chi tiết từng chỗ trong Bảng sự thật sáng mai (tệp DOI CHIEU HO SO), tìm nguyên nhân và sửa, rồi báo cô qua điều phối." : null,
    "Thư này chỉ ghi mã học sinh, không ghi tên. Nguồn: Supabase, bảng noi_bo.doi_chieu_lan.",
  ].filter((x) => x !== null).join("\n");
  return { tieuDe, chu };
}
// Lần chạy hỏng: thư ngắn báo không chạy được (lời lỗi không chứa mã học sinh).
export function thuLoi(loi, luc) {
  return { tieuDe: `Đối chiếu hồ sơ ${ngayVi(luc)}: không chạy được`,
    chu: ["Cô Trang ơi, Ong Vàng báo cô ạ.", "", `Lúc ${luc.slice(11)} ngày ${ngayVi(luc)}, việc đối chiếu hồ sơ chưa chạy được.`, "", `Lỗi ghi nhận được: ${String(loi).slice(0, 300)}`, "",
      "Cô không cần làm gì ngay: phiên Hồ sơ xem và sửa. Nguồn: Supabase, bảng noi_bo.doi_chieu_lan."].join("\n") };
}

// Tóm tắt lưu cùng báo cáo (bảng noi_bo.doi_chieu_lan): không có mã học sinh.
export function tomTat(kqChay) {
  return { lucKiem: kqChay.lucKiem, banMoi: kqChay.banMoi, soHs: kqChay.kq.length, soLech: kqChay.tongLech, soDeY: kqChay.soDeY,
    hs: kqChay.kq.map((x) => ({ maHs: x.r.ma_hs, lech: x.lech.length, choCham: x.deY.choCham.length, boDo: x.deY.boDo.length, theoLich: (x.deY.theoLich || []).length })) };
}
