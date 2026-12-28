import { sb } from "./supabase";

export type HocSinh = { id: string; ma_hs: string; ho_ten: string; ten_goi: string | null; nhom_lop: string; dich_diem: number; la_mau: boolean };
export type ChuDe = { ma: string; ten_tre: string; nhom_mon: string; tuan: number | null; ten_day_du: string | null; bloom: string | null; ky_nang_chinh: string | null; y_tuong_lon: string | null };
export type KyNang = { ma: string; ten: string; loi_cho_tre: string | null };
export type BaiLam = { id: string; hoc_sinh_id: string; loai: string; ma_bai: string; ten_bai: string | null; ngay: string; tuan: number | null; do_tin_cay: number; diem: number | null; diem_toi_da: number | null; thoi_gian_phut: number | null;
  // Tầng 3 làm lại nhiều lần (05/12/2026): diem là lần đầu; các lần sau ghi ở đây.
  so_lan?: number | null; diem_tot_nhat?: number | null; cac_lan?: { lan: number; luc: number; diem: number; toiDa: number; dungSai: Record<string, boolean | null> }[] | null;
  tao_luc?: string; duyet_luc?: string | null; ghi_chu?: string | null };
export type Cau = { id: string; bai_lam_id: string; ma_cau: string; nhom_mon: string; ma_chu_de: string | null; ma_ky_nang: string | null; bloom: string | null; dung: boolean | null; diem: number | null; diem_toi_da: number | null; loai_loi: string | null; giay: number | null };
export type ChamTay = { id: string; bai_lam_id: string; ma_cau: string; tieu_chi: string; muc: string | null; diem: number | null; diem_toi_da: number | null; nhan_xet: string | null; diem_hong: string | null };
export type ChuyenCan = { id: string; hoc_sinh_id: string; ngay: string; buoi: string | null; co_mat: boolean; tuong_tac: number | null; ghi_chu: string | null };
export type GhiChuCoach = { id: string; hoc_sinh_id: string; ngay: string; van_de: string; ke_hoach: string | null; chia_se_phu_huynh: boolean };
export type BaoCao = { id: string; hoc_sinh_id: string; tuan: number; tu_ngay: string | null; den_ngay: string | null; noi_dung: Record<string, unknown>; trang_thai: string };
// Sổ kỹ năng viết (QĐ-095, migration 20261219000001): lần chấm (cham = cô Ngọc, doc_lai = cô Nguyên đọc lại), mức 0/1/2 từng kỹ năng.
export type VietBai = { bai_lam_id: string; lan: "cham" | "doc_lai"; ma_cau: string; kieu: string; lac_de: boolean; dan_y: boolean; tu_soat: boolean;
  nhan_xet_tot: string | null; nhan_xet_tiep: string | null; tot_ma: string | null; tiep_ma: string | null };
export type VietMuc = { bai_lam_id: string; lan: string; ma_kn: string; muc: number };
export type VietKyNang = { ma: string; kieu: string; thu_tu: number; nhom: string; ten_nhom: string; ten: string; tot_con: string; tiep_con: string };
export type NhanSu = { email: string; ho_ten: string; vai: string; mo_ta_vai: string | null; quan_tri: boolean; thu_tu: number };

export const NHOM_MON = ["Toán", "Tiếng Anh", "Tiếng Việt", "Khoa học", "Lịch sử và Địa lý"] as const;
export const BLOOM = ["Nhớ", "Hiểu", "Vận dụng", "Phân tích", "Đánh giá", "Sáng tạo"] as const;
export const LOAI_LOI: Record<string, { ten: string; giai_thich: string }> = {
  kien_thuc: { ten: "Chưa nắm kiến thức", giai_thich: "Câu sai vì con chưa có công cụ để giải." },
  hieu_sai_de: { ten: "Hiểu sai đề", giai_thich: "Con biết cách làm nhưng đọc nhầm điều đề hỏi." },
  tinh_sai: { ten: "Tính sai hoặc ẩu", giai_thich: "Con đúng hướng nhưng sai một phép tính hay chép nhầm." },
  het_gio: { ten: "Hết giờ", giai_thich: "Con dừng lại quá lâu và không kịp làm." },
};
export const LOAI_BAI: Record<string, string> = {
  dau_vao: "Bài thi đầu vào", moc: "Bài kiểm tra Mốc", de: "Đề thi", tang3: "Tầng 3 của phiếu",
  nghe: "Bài nghe", tu_kiem: "Tự kiểm CỐT LÕI tuần", lab: "Phòng thí nghiệm", bai_viet: "Bài viết đoạn", loi_giai: "Lời giải Toán", de_giay: "Đề giấy",
};
export const DO_TIN_CAY: Record<number, string> = { 1: "Có giám sát trên lớp", 2: "Tầng 3 làm trên web", 3: "Cô chấm theo barem", 4: "Con tự đánh giá" };

// Trạng thái chủ đề, đúng luật của dự án:
// “Đã vững”: ít nhất 6 câu, ở ít nhất 2 lần làm cách nhau từ 7 ngày, đúng từ 80%.
// “Cần ôn lại”: đã vững nhưng quá 28 ngày chưa gặp lại.
// Dưới 4 câu: “chưa đủ dữ liệu”, không kết luận.
export type TrangThai = "chua" | "moi" | "luyen" | "vung" | "on";
export const TEN_TT: Record<TrangThai, { ten: string; ky: string }> = {
  chua: { ten: "Chưa học", ky: "·" }, moi: { ten: "Mới học", ky: "○" }, luyen: { ten: "Đang luyện", ky: "◐" },
  vung: { ten: "Đã vững", ky: "●" }, on: { ten: "Cần ôn lại", ky: "↻" },
};

export type KetQuaChuDe = { cd: ChuDe; so_cau: number; dung: number; so_lan: number; lan_cuoi: string | null; tt: TrangThai; du_lieu_du: boolean };

const ngayGiua = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function tinhChuDe(chuDe: ChuDe[], baiLam: BaiLam[], cau: Cau[], ngayXet: string): KetQuaChuDe[] {
  const baiById = new Map(baiLam.map((b) => [b.id, b]));
  const gom = new Map<string, { n: number; d: number; ngay: Set<string> }>();
  for (const c of cau) {
    const b = baiById.get(c.bai_lam_id);
    if (!b || !c.ma_chu_de || b.do_tin_cay === 4 || c.dung === null) continue;
    const g = gom.get(c.ma_chu_de) ?? { n: 0, d: 0, ngay: new Set<string>() };
    g.n++; if (c.dung) g.d++; g.ngay.add(b.ngay);
    gom.set(c.ma_chu_de, g);
  }
  return chuDe.map((cd) => {
    const g = gom.get(cd.ma);
    if (!g || g.n === 0) return { cd, so_cau: 0, dung: 0, so_lan: 0, lan_cuoi: null, tt: "chua" as TrangThai, du_lieu_du: false };
    const ngay = [...g.ngay].sort();
    const lanCuoi = ngay[ngay.length - 1];
    const cachNhau = ngayGiua(ngay[0], lanCuoi) >= 7;
    let tt: TrangThai;
    if (g.n < 4) tt = "moi";
    else if (g.n >= 6 && ngay.length >= 2 && cachNhau && g.d / g.n >= 0.8) tt = ngayGiua(lanCuoi, ngayXet) > 28 ? "on" : "vung";
    else tt = "luyen";
    return { cd, so_cau: g.n, dung: g.d, so_lan: ngay.length, lan_cuoi: lanCuoi, tt, du_lieu_du: g.n >= 4 };
  });
}

export type Gom = { n: number; dung: number; giay: number[] };
export function gomTheo<K extends string>(cau: Cau[], key: (c: Cau) => K | null | undefined) {
  const m = new Map<K, Gom>();
  for (const c of cau) {
    const k = key(c); if (!k || c.dung === null) continue;
    const g = m.get(k) ?? { n: 0, dung: 0, giay: [] };
    g.n++; if (c.dung) g.dung++; if (c.giay) g.giay.push(c.giay);
    m.set(k, g);
  }
  return m;
}

export const phanTram = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export const ngayVN = (s: string | null | undefined) => {
  if (!s) return "";
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
export const trungVi = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b); const i = Math.floor(s.length / 2);
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
};

// Ngày xét của học sinh mẫu: hết tuần 6 (Chủ nhật 24/01/2027). Học sinh thật dùng ngày hôm nay.
export const NGAY_XET_MAU = "2027-01-24";
export const NGAY_BAT_DAU = "2026-12-14";
// Thứ Hai của từng tuần theo KHUNG CHƯƠNG TRÌNH 18 TUẦN v2 (giống web/public/phong-hoc/lich-khung-v2.js, tuan-hoc.js là chuẩn):
// nghỉ Tết giữa tuần 7 và tuần 8, nên không đếm thẳng 7 ngày một tuần (sửa lỗi 12/12, review #18). Tuần 19–26 nối tiếp 7 ngày.
const THU_HAI = ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25",
  "2027-02-15", "2027-02-22", "2027-03-01", "2027-03-08", "2027-03-15", "2027-03-22", "2027-03-29", "2027-04-05",
  "2027-04-12", "2027-04-19", "2027-04-26"];
while (THU_HAI.length < 26) THU_HAI.push(new Date(Date.parse(THU_HAI[THU_HAI.length - 1]) + 7 * 86400000).toISOString().slice(0, 10));
export const tuanTheoNgay = (ngay: string) => THU_HAI.filter((d) => d <= ngay.slice(0, 10)).length;
// Ngày hôm nay theo giờ Việt Nam (không theo giờ UTC: 00:00–07:00 thứ Hai vẫn là thứ Hai).
export const homNayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

export type HoSoDayDu = {
  hs: HocSinh; chuDe: ChuDe[]; kyNang: KyNang[]; baiLam: BaiLam[]; cau: Cau[]; chamTay: ChamTay[];
  chuyenCan: ChuyenCan[]; coach: GhiChuCoach[]; baoCao: BaoCao[]; ngayXet: string;
  vietBai: VietBai[]; vietMuc: VietMuc[]; vietKyNang: VietKyNang[];
  // Kịp giờ từng bài viết đã duyệt (hàm kv_kip_gio; luot_thi không mở quyền đọc). Trống khi kho chưa có hàm.
  kipGio: Record<string, boolean>;
  // Cốt lõi (G2): khối cotLoi từ hàm cl_ho_so, cùng cách tính với ld_ho_so. null khi kho chưa có hàm.
  cotLoi: CotLoi | null;
  // Điểm kiến thức từng phiếu, kỹ năng phòng thi, các lần làm (hàm cl_ho_so_diem). null khi kho chưa có hàm: khối tự ẩn.
  diem: HoSoDiem | null;
};

// Cùng dạng với hàm ld_ho_so_diem của hồ sơ mở bằng mã.
export type DiemKT = { ma: string; ten: string; trongTam: boolean; nheTay?: boolean; tt: "nam" | "dang" | "can"; dung: number; so: number; go: { ngay: string; ma: string; lan: number } | null; hoi?: string | null; gapCo?: string | null; hoiSai?: boolean };
export type PhieuDiem = { ma: string; ten: string; ngay: string; id: string; nam: number; tong: number; diem: DiemKT[] };
export type LanDo = { lan: number; dung: number; tong: number; ngay: string };
export type CacLan = { loai: "tang3" | "moc"; ten: string; soLan: number; soDo: LanDo | null; ganNhat: LanDo; luyenThem: number };
export type HoSoDiem = { phongThi?: Record<string, [number, number]>; khongCan?: number; diemKT?: PhieuDiem[]; cacLan?: Record<string, CacLan>; capNhat?: string };

// ---------- Cốt lõi trên hồ sơ (G2, QĐ-102, QĐ-103) ----------
// Bài tu_kiem mã cot-loi-tuan-<n>-<môn>; ba bài tự kiểm cũ (cot-loi-tuan-1..3) không tính. Lần đầu là số đo, lần mới nhất cho thấy tiến bộ.
// Thẻ mỗi mã của tuần theo lần đầu: 3 trên 3 Vững, 2 trên 3 Gần vững, 0–1 trên 3 Chỗ cần gỡ; làm lại đúng hết mã ấy thì Đã gỡ.
export const LA_COT_LOI = /^cot-loi-tuan-\d+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$/;
export const MON_COT_LOI: Record<string, string> = { toan: "Toán", "tieng-viet": "Tiếng Việt", "tieng-anh": "Tiếng Anh", "khoa-hoc": "Khoa học", "ls-dl": "Lịch sử và Địa lý" };
export const THE_COT_LOI = { vung: "Vững", gan: "Gần vững", go: "Chỗ cần gỡ" } as const;
export type TheCotLoi = { cd: string; dung: number; tong: number; muc: keyof typeof THE_COT_LOI; daGo: boolean };
export type BaiCotLoi = { id: string; ma: string; tuan: number; mon: string; ngay: string; soLan: number; dung: number; tong: number;
  on: [number, number]; moi: { dung: number; tong: number; luc: number } | null;
  cacLan: { lan: number; luc: number; dung: number; tong: number }[]; the: TheCotLoi[] };
export type CotLoi = { vung: number; gan: number; go: number; daGo: number; bai: BaiCotLoi[] };

async function layHet<T>(q: () => any): Promise<T[]> {
  const out: T[] = []; let from = 0; const step = 1000;
  for (;;) {
    const { data, error } = await q().range(from, from + step - 1);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < step) break;
    from += step;
  }
  return out;
}

export async function taiHoSo(hsId: string): Promise<HoSoDayDu> {
  const { data: hs, error } = await sb.from("hoc_sinh").select("*").eq("id", hsId).single();
  if (error) throw error;
  const [chuDe, kyNang, baiLam, chuyenCan, coach, baoCao] = await Promise.all([
    layHet<ChuDe>(() => sb.from("chu_de").select("*").order("tuan").order("ma")),
    layHet<KyNang>(() => sb.from("ky_nang").select("*").order("ma")),
    // Đề chặng 2 (G6, QĐ-092) là bài loại thuc_chien: tính như Mốc, cùng cách với ld_ho_so. Hồ sơ mẫu vẫn bỏ loại này
    // (bài mẫu cũ mang tên "Thực chiến", QĐ-092 không dùng tên này). Bài tu_kiem chỉ giữ Cốt lõi mã dạng mới (G2).
    layHet<BaiLam>(() => {
      const x = sb.from("bai_lam").select("*").eq("hoc_sinh_id", hsId);
      return ((hs as HocSinh).la_mau ? x.neq("loai", "thuc_chien") : x).order("ngay");
    }).then((ds) => ds.filter((b) => b.loai !== "tu_kiem" || LA_COT_LOI.test(b.ma_bai ?? ""))),
    layHet<ChuyenCan>(() => sb.from("chuyen_can").select("*").eq("hoc_sinh_id", hsId).order("ngay")),
    layHet<GhiChuCoach>(() => sb.from("ghi_chu_coach").select("*").eq("hoc_sinh_id", hsId).order("ngay", { ascending: false })),
    layHet<BaoCao>(() => sb.from("bao_cao_tuan").select("*").eq("hoc_sinh_id", hsId).order("tuan", { ascending: false })),
  ]);
  const ids = baiLam.map((b) => b.id);
  const cau: Cau[] = []; const chamTay: ChamTay[] = []; const vietBai: VietBai[] = []; const vietMuc: VietMuc[] = [];
  // Sổ kỹ năng viết: kho chưa có hai bảng này (trước khi chạy migration 20261219000001) thì để trống, không chặn hồ sơ.
  const coViet = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  const vietKyNang = await coViet(layHet<VietKyNang>(() => sb.from("viet_ky_nang").select("*").order("thu_tu")));
  for (let i = 0; i < ids.length; i += 150) {
    const phan = ids.slice(i, i + 150);
    const [c, t] = await Promise.all([
      layHet<Cau>(() => sb.from("cau_tra_loi").select("*").in("bai_lam_id", phan)),
      layHet<ChamTay>(() => sb.from("cham_tay").select("*").in("bai_lam_id", phan)),
    ]);
    cau.push(...c); chamTay.push(...t);
    // Chỉ cần bài cô Trang đã duyệt (hồ sơ chỉ hiện bài đã duyệt)
    const duyet = phan.filter((id) => baiLam.find((b) => b.id === id)?.duyet_luc);
    if (duyet.length && vietKyNang.length) {
      const [v, m] = await Promise.all([
        coViet(layHet<VietBai>(() => sb.from("viet_bai").select("*").in("bai_lam_id", duyet))),
        coViet(layHet<VietMuc>(() => sb.from("viet_muc").select("*").in("bai_lam_id", duyet))),
      ]);
      vietBai.push(...v); vietMuc.push(...m);
    }
  }
  const ngayXet = (hs as HocSinh).la_mau ? NGAY_XET_MAU : homNayVN();
  const kipGio: Record<string, boolean> = {};
  if (vietBai.length) {
    const { data } = await sb.rpc("kv_kip_gio", { p_hs: hsId });
    for (const x of (data ?? []) as { bai_lam_id: string; kip_gio: boolean }[]) kipGio[x.bai_lam_id] = x.kip_gio;
  }
  // Cốt lõi: hàm cl_ho_so (kho chưa áp migration 20261220000001 thì để trống, không chặn hồ sơ).
  const cotLoi = baiLam.some((b) => b.loai === "tu_kiem")
    ? await sb.rpc("cl_ho_so", { p_hs: hsId }).then(({ data, error }) => (error ? null : (data as CotLoi | null)), () => null)
    : { vung: 0, gan: 0, go: 0, daGo: 0, bai: [] };
  const diem = await sb.rpc("cl_ho_so_diem", { p_hs: hsId }).then(({ data, error }) => (error ? null : (data as HoSoDiem | null)), () => null);
  return { hs: hs as HocSinh, chuDe, kyNang, baiLam, cau, chamTay, chuyenCan, coach, baoCao, ngayXet, vietBai, vietMuc, vietKyNang, kipGio, cotLoi, diem };
}

// ---------- Kỹ năng viết trên hồ sơ (G9, cô Trang duyệt 13/12/2026) ----------
// Cùng luật với khối baiViet, kyNangViet của hàm ld_ho_so (migration 20261219000002) và cong-cu/ho-so/tinh-viet.mjs:
// chỉ bài cô Trang đã duyệt; mỗi bài lấy lần chốt (đọc lại nếu có, không thì lần chấm); điểm năm phần đổi về thang 12, tròn 0,5;
// mỗi kỹ năng: mức của ba bài gần nhất; Đã vững khi hai bài gần nhất đều Đã vững; Chưa thấy khi bài gần nhất Chưa thấy; còn lại Đang tập.
export const MUC_VIET = ["Chưa thấy", "Đang tập", "Đã vững"] as const;
export type BaiVietHS = { id: string; ten: string | null; ngay: string; kieu: string; lacDe: boolean; danY: boolean; tuSoat: boolean; kipGio: boolean | null;
  diem: number; phan: [string, number, number][]; totCon: string | null; tiepCon: string | null; dangTap: string | null };
export type KyNangVietHS = { ma: string; ten: string; nhom: string; muc: number[]; tt: "vung" | "tap" | "chua" };
const HOA = "A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ";
const DUNG_SAU = `(?![a-zA-Z])(?! (bè|[${HOA}]))`;
// Câu cô tự gõ (không lấy từ kho): đổi chữ "bạn" xưng hô thành "con"; giữ "bạn bè" và "bạn Lan".
export const sangCon = (s: string | null) => s ? s.replace(new RegExp("bạn" + DUNG_SAU, "g"), "con").replace(new RegExp("Bạn" + DUNG_SAU, "g"), "Con") : null;
const tron05 = (x: number) => Math.round(x * 2 + 1e-9) / 2;

export function tinhViet(baiLam: BaiLam[], chamTay: ChamTay[], vietBai: VietBai[], vietMuc: VietMuc[], dm: VietKyNang[], kipGio: Record<string, boolean> = {}) {
  const chot = new Map<string, VietBai>();
  for (const v of vietBai) {
    const b = baiLam.find((x) => x.id === v.bai_lam_id);
    if (!b?.duyet_luc) continue;
    if (!chot.has(b.id) || v.lan === "doc_lai") chot.set(b.id, v);
  }
  const bais = baiLam.filter((b) => chot.has(b.id))
    .sort((a, b) => b.ngay.localeCompare(a.ngay) || (b.tao_luc ?? "").localeCompare(a.tao_luc ?? "") || b.id.localeCompare(a.id));
  const thuTu = (ten: string) => Math.min(...dm.filter((k) => k.ten_nhom === ten).map((k) => k.thu_tu), 1e9);
  const kho = (ma: string | null, kieu: string, cot: "tot_con" | "tiep_con") => (ma && dm.find((k) => k.ma === ma && (k.kieu === "chung" || k.kieu === kieu))?.[cot]) || null;
  const bai: BaiVietHS[] = bais.map((b) => {
    const v = chot.get(b.id)!;
    const ct = chamTay.filter((c) => c.bai_lam_id === b.id && c.ma_cau === v.ma_cau);
    const toi = ct.reduce((s, c) => s + Number(c.diem_toi_da ?? 0), 0);
    const phan = ct.slice().sort((x, y) => thuTu(x.tieu_chi) - thuTu(y.tieu_chi) || (x.tieu_chi < y.tieu_chi ? -1 : 1))
      .map((c) => [c.tieu_chi, toi ? tron05(Number(c.diem ?? 0) * 12 / toi) : 0, toi ? tron05(Number(c.diem_toi_da ?? 0) * 12 / toi) : 0] as [string, number, number]);
    return { id: b.id, ten: b.ten_bai, ngay: b.ngay, kieu: v.kieu, lacDe: v.lac_de, danY: v.dan_y, tuSoat: v.tu_soat, kipGio: kipGio[b.id] ?? null,
      diem: phan.reduce((s, p) => s + p[1], 0), phan,
      totCon: kho(v.tot_ma, v.kieu, "tot_con") ?? sangCon(v.nhan_xet_tot), tiepCon: kho(v.tiep_ma, v.kieu, "tiep_con") ?? sangCon(v.nhan_xet_tiep),
      dangTap: ct.map((c) => c.diem_hong).filter(Boolean).join("; ") || null };
  });
  const kn: KyNangVietHS[] = [];
  for (let i = 1; i <= 12; i++) {
    const ma = "V" + i;
    const ds = bais.map((b) => ({ b, m: vietMuc.find((m) => m.bai_lam_id === b.id && m.lan === chot.get(b.id)!.lan && m.ma_kn === ma) }))
      .filter((x) => x.m).slice(0, 3);
    if (!ds.length) continue;
    const m1 = ds[0].m!.muc, m2 = ds[1]?.m!.muc;
    const kieu = chot.get(ds[0].b.id)!.kieu;
    const d = dm.find((k) => k.ma === ma && k.kieu === (["V3", "V4", "V5"].includes(ma) ? kieu : "chung"));
    kn.push({ ma, ten: d?.ten ?? ma, nhom: d?.ten_nhom ?? "", muc: ds.map((x) => x.m!.muc).reverse(), tt: m1 === 2 && m2 === 2 ? "vung" : m1 === 0 ? "chua" : "tap" });
  }
  return { bai, kn, vung: kn.filter((k) => k.tt === "vung").length };
}

// Ba việc của tuần này: rút từ dữ liệu, nói điều con làm được trước rồi mới nói việc cần làm.
export function baViec(kq: KetQuaChuDe[], cau: Cau[], kyNang: KyNang[]): { viec: string; viSao: string }[] {
  const out: { viec: string; viSao: string }[] = [];
  const on = kq.filter((k) => k.tt === "on").sort((a, b) => (a.lan_cuoi ?? "").localeCompare(b.lan_cuoi ?? ""));
  if (on[0]) out.push({ viec: `Ôn lại trạm “${on[0].cd.ten_tre}”`, viSao: `Con đã vững trạm này, nhưng hơn bốn tuần con chưa gặp lại.` });
  const luyen = kq.filter((k) => k.tt === "luyen").sort((a, b) => a.dung / a.so_cau - b.dung / b.so_cau);
  if (luyen[0]) out.push({ viec: `Luyện thêm trạm “${luyen[0].cd.ten_tre}”`, viSao: `Con làm đúng ${luyen[0].dung} trên ${luyen[0].so_cau} câu. Thêm một lần luyện nữa là con tiến gần mức vững.` });
  const kn = [...gomTheo(cau, (c) => c.ma_ky_nang)].filter(([, g]) => g.n >= 8).sort((a, b) => a[1].dung / a[1].n - b[1].dung / b[1].n);
  if (kn[0]) {
    const t = kyNang.find((k) => k.ma === kn[0][0]);
    out.push({ viec: `Rèn kỹ năng “${t?.ten ?? kn[0][0]}”`, viSao: `Ở kỹ năng này con đúng ${kn[0][1].dung} trên ${kn[0][1].n} câu, thấp nhất trong các kỹ năng.${t?.loi_cho_tre ? ` Cách làm: ${t.loi_cho_tre}` : ""}` });
  }
  const loi = [...gomTheo(cau.filter((c) => c.loai_loi), (c) => c.loai_loi)].sort((a, b) => b[1].n - a[1].n);
  const VIEC_THEO_LOI: Record<string, string> = {
    kien_thuc: "Đọc lại phần Kiến thức mới của trạm còn vướng, rồi tự giải thích lại bằng lời của con",
    hieu_sai_de: "Gạch từ khoá trước khi trả lời",
    tinh_sai: "Tập soát bài ba phút cuối",
    het_gio: "Làm hai lượt: câu chắc làm trước, câu khó đánh dấu làm sau",
  };
  if (out.length < 3 && loi[0]) out.push({ viec: VIEC_THEO_LOI[loi[0][0]], viSao: `Lỗi “${LOAI_LOI[loi[0][0]].ten}” là loại lỗi con gặp nhiều nhất (${loi[0][1].n} câu). ${LOAI_LOI[loi[0][0]].giai_thich}` });
  return out.slice(0, 3);
}
