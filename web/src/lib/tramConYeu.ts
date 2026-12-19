// Khối "Trạm cả lớp còn yếu" ở Bàn làm việc (cô Trang 19/12/2026): chỉ tính học sinh thật và chủ đề lớp đã học, đã làm.
// Hàm thuần, không gọi kho; bài thử: cong-cu/luyen-de/thu_tram_con_yeu.mjs.
import type { BaiLam, Cau, ChuDe } from "./hoSo";

// Đề đầu vào làm trước buổi học đầu tiên; Luyện nghe và câu thực chiến có chỗ xem riêng.
const BO_LOAI = new Set(["dau_vao", "nghe", "thuc_chien"]);
export const DU_BAN = 3, DU_CAU = 6; // ít hơn thì chưa xếp: một hai bạn chưa nói được gì về cả lớp

export type TramLop = { ma: string; ten: string; nhomMon: string; tuan: number | null; dung: number; n: number; soBan: number };
export type BangTram = { tram: TramLop[]; chuaDu: number; canOn: number; tuanCo: number[]; moiNhat: string | null };

// tuan = null: tất cả các tuần đã học. Tuần là tuần dạy chủ đề theo khung, không phải tuần nộp bài.
export function tramConYeu(idHocSinh: string[], bai: BaiLam[], cau: Cau[], chuDe: ChuDe[], tuan: number | null = null): BangTram {
  const that = new Set(idHocSinh), cd = new Map(chuDe.map((c) => [c.ma, c]));
  const baiTinh = new Map(bai.filter((b) => that.has(b.hoc_sinh_id) && !BO_LOAI.has(b.loai) && b.do_tin_cay <= 2).map((b) => [b.id, b]));
  const tuanHoc = Math.max(0, ...[...baiTinh.values()].map((b) => b.tuan ?? 0)); // lớp đã học tới tuần này
  const g = new Map<string, { dung: number; n: number; ban: Set<string>; luc: string }>(), tuanCo = new Set<number>();
  for (const c of cau) {
    const b = baiTinh.get(c.bai_lam_id), t = c.ma_chu_de ? cd.get(c.ma_chu_de) : undefined;
    if (!b || !t || c.dung === null || (t.tuan ?? 0) > tuanHoc) continue;
    if (t.tuan) tuanCo.add(t.tuan);
    if (tuan !== null && t.tuan !== tuan) continue;
    const x = g.get(t.ma) ?? { dung: 0, n: 0, ban: new Set<string>(), luc: "" };
    x.n++; if (c.dung) x.dung++;
    x.ban.add(b.hoc_sinh_id);
    const luc = b.tao_luc ?? b.ngay;
    if (luc > x.luc) x.luc = luc;
    g.set(t.ma, x);
  }
  const het = [...g].map(([ma, x]) => ({ ma, ten: cd.get(ma)!.ten_tre, nhomMon: cd.get(ma)!.nhom_mon, tuan: cd.get(ma)!.tuan, dung: x.dung, n: x.n, soBan: x.ban.size, luc: x.luc }));
  const du = het.filter((t) => t.soBan >= DU_BAN && t.n >= DU_CAU).sort((a, b) => a.dung / a.n - b.dung / b.n || b.n - a.n);
  return {
    tram: du.map(({ luc: _luc, ...t }) => t), chuaDu: het.length - du.length,
    canOn: du.filter(canOnLai).length, tuanCo: [...tuanCo].sort((a, b) => a - b),
    moiNhat: du.reduce((m, t) => (t.luc > m ? t.luc : m), "") || null,
  };
}
export const canOnLai = (t: { dung: number; n: number }) => t.dung * 10 < t.n * 7; // dưới 7 trên 10 câu đúng
