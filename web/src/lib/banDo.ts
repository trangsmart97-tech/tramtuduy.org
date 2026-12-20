// Bản đồ hành trình trạm kiến thức (QĐ-113, cô Trang 20/12/2026): mỗi tuần, mỗi môn một dòng; trạm chỉ tính là “đã học”
// khi lớp đã học xong theo lịch dạy (lichTram.ts), không tính theo số tuần.
import { LICH_TRAM } from "./lichTram";
import type { BaiLam, Cau, KetQuaChuDe, TrangThai } from "./hoSo";

// truoc: lớp chưa học tới. trong: lớp đã học, bạn chưa có câu nào trên web. Bốn trạng thái còn lại giữ đúng luật ở hoSo.ts.
export type TrangThaiTram = "truoc" | "trong" | Exclude<TrangThai, "chua">;
export const TEN_TRAM: Record<TrangThaiTram, { ten: string; ky: string }> = {
  vung: { ten: "Đã vững", ky: "●" }, luyen: { ten: "Đang luyện", ky: "◐" }, moi: { ten: "Mới học", ky: "○" },
  on: { ten: "Cần ôn lại", ky: "↻" }, trong: { ten: "Đã học, chưa có câu", ky: "–" }, truoc: { ten: "Lớp chưa học", ky: "·" },
};
// Thứ tự và tên năm dòng môn cô chốt 20/12. Khoá là nhom_mon trong kho.
export const DONG_MON: [string, string][] = [
  ["Toán", "Toán"], ["Tiếng Anh", "Tiếng Anh"], ["Tiếng Việt", "Tiếng Việt (đọc hiểu)"], ["Khoa học", "Khoa học"],
  ["Lịch sử và Địa lý", "Lịch sử, Địa lý, Xã hội"],
];

export type Tram = KetQuaChuDe & {
  ttTram: TrangThaiTram; moRong: boolean; daDay: boolean;
  ngayHoc: string | null; tuHoc: boolean;          // ngày lớp học xong (yyyy-mm-dd), hay hạn tự học ở nhà
  gapTruoc: boolean;                               // đã có câu từ Đề đầu vào hay bài khác trước khi lớp học
  coCham: { diem: number; toiDa: number } | null;  // điểm các câu viết cô đã chấm (không đếm vào đúng/sai)
  choCham: number;                                 // số câu viết còn chờ cô chấm
};

// Thời điểm xét: hôm nay thì lấy giờ hiện tại; ngày khác (hồ sơ mẫu) thì lấy cuối ngày ấy.
export const lucXet = (ngayXet: string, homNay: string, bayGio = Date.now()) =>
  ngayXet === homNay ? bayGio : Date.parse(ngayXet + "T23:59:59+07:00");

export function banDoTram(kq: KetQuaChuDe[], baiLam: BaiLam[], cau: Cau[], luc: number): Tram[] {
  const bai = new Map(baiLam.map((b) => [b.id, b]));
  const viet = new Map<string, { diem: number; toiDa: number; cho: number }>();
  for (const c of cau) {
    const b = bai.get(c.bai_lam_id);
    if (!b || !c.ma_chu_de || b.do_tin_cay === 4 || c.dung !== null) continue;
    const v = viet.get(c.ma_chu_de) ?? { diem: 0, toiDa: 0, cho: 0 };
    if (c.diem === null) v.cho++; else { v.diem += Number(c.diem); v.toiDa += Number(c.diem_toi_da); }
    viet.set(c.ma_chu_de, v);
  }
  return kq.map((k) => {
    const lich = LICH_TRAM[k.cd.ma];
    const daDay = !!lich && Date.parse(lich[0]) <= luc;
    const v = viet.get(k.cd.ma);
    const coBai = k.so_cau > 0 || !!v;
    const ttTram: TrangThaiTram = !daDay ? "truoc" : k.tt !== "chua" ? k.tt : v ? "moi" : "trong";
    return { ...k, ttTram, moRong: /^MO\d/.test(k.cd.ma), daDay, ngayHoc: lich ? lich[0].slice(0, 10) : null, tuHoc: !!lich && lich[1] === 1,
      gapTruoc: !daDay && coBai, coCham: v && v.toiDa > 0 ? { diem: v.diem, toiDa: v.toiDa } : null, choCham: v ? v.cho : 0 };
  });
}

// Đếm trạm lớp đã học (không kể trạm mở rộng tự chọn): các số cộng lại luôn bằng tổng.
export function demTram(ds: Tram[]) {
  const hoc = ds.filter((t) => t.daDay && !t.moRong);
  const n = (x: TrangThaiTram) => hoc.filter((t) => t.ttTram === x).length;
  return { tong: hoc.length, vung: n("vung"), luyen: n("luyen"), moi: n("moi"), on: n("on"), trong: n("trong") };
}
