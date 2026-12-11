import { useEffect, useState } from "react";
import { sb } from "../lib/supabase";

// Phần Luyện nghe của hồ sơ quản lý (cô Trang duyệt 08/12/2026). Một nguồn với cửa học sinh và ba mẹ: hàm ln_ho_so_hs
// (migration 20261213000001_ln_ho_so_chung). Chỉ lần nộp đầu là số đo; đủ 4 câu từ 2 bài mới xếp bậc; bậc chốt theo tuần.
type Viec = { bac: number; dung: number; tong: number; bai: number };
type Tuan = { tuan: number; tu: string; viec: Record<string, Viec>; truot: Record<string, number>; tuSua: number; phut: number;
  dung: number | null; tong: number | null; soBai: number; giot: boolean };
type Bai = { ma: string; ten: string; tuan: number | null; tuanLich: number; ngay: string; dung: number; tong: number; lanNghe: number;
  cham: boolean; chacSai: string[]; truot: Record<string, number>; tuSua: number; phut: number; soLan: number };
type KhoiNghe = { tuanNay: number; soBai: number; tuSua: number; viec: Record<string, Viec>; lichSu?: Tuan[]; bai?: Bai[] };

const VIEC: [string, string][] = [["NG1", "Bắt chi tiết"], ["NG2", "Bắt trọn cụm từ"], ["NG3", "Nắm ý chính"], ["NG4", "Nhận ra cách nói khác"], ["NG5", "Suy ra"]];
const TAI = ["", "Tai tò mò", "Tai kiên nhẫn", "Tai thính", "Tai thám hiểm"];
const TRUOT: Record<string, string> = { "am-cuoi": "âm cuối", "mao-tu": "a/the", "nghe-khac": "nghe thành từ khác", "chinh-ta": "chính tả",
  "thieu-tu": "thiếu từ", "thua-tu": "thừa từ", "qua-dai": "quá 4 từ", "bo-trong": "để trống" };
const so = (c: string) => c.replace(/^dt/, "câu ").replace(/^tn(\d+)/, (_, n) => "câu " + (Number(n) + 4));

function O({ v }: { v?: Viec }) {
  if (!v) return <span className="ln-cho">chưa có câu</span>;
  if (!v.bac) return <span className="ln-cho">đang nghe thêm: {v.tong < 4 ? `${v.tong}/4 câu` : "cần bài thứ 2"}</span>;
  return (<span className="ln-o" title={`${TAI[v.bac]}: đúng ${v.dung} trên ${v.tong} câu, ${v.bai} bài`}>
    <span aria-hidden>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= v.bac ? "c" : ""} />)}</span>
    <small>{TAI[v.bac]} · {v.tong} câu</small></span>);
}

function CotNho({ ten, so: ds, phu, giot }: { ten: string; so: { tuan: number; gt: number }[]; phu: string; giot?: boolean[] }) {
  const lon = Math.max(1, ...ds.map((x) => x.gt));
  return (<div className="ln-cot">
    <b>{ten}</b>
    <div className="ln-cot-ve" role="img" aria-label={`${ten}: ` + ds.map((x) => `tuần ${x.tuan} ${x.gt}`).join(", ")}>
      {ds.map((x) => <span key={x.tuan} title={`Tuần ${x.tuan}: ${x.gt}`} style={{ height: Math.max(3, (x.gt / lon) * 56) }} />)}
    </div>
    <div className="ln-cot-so">{ds.map((x, i) => <span key={x.tuan}>{Math.round(x.gt)}{giot?.[i] ? <i className="ln-giot" title="có giọt mật" /> : null}</span>)}</div>
    <div className="ln-cot-so mo">{ds.map((x) => <span key={x.tuan}>T{x.tuan}</span>)}</div>
    <p className="rat-nho" style={{ margin: "4px 0 0" }}>{phu}</p>
  </div>);
}

export function PhanLuyenNghe({ hsId }: { hsId: string }) {
  const [k, setK] = useState<KhoiNghe | null | undefined>(undefined);
  useEffect(() => {
    // Khách (chưa đăng nhập, xem hồ sơ mẫu) không có quyền gọi hàm này: không gọi, để khỏi lỗi 401 đỏ ở console (tổng duyệt 12/12 L1).
    let con = true;
    sb.auth.getSession().then(({ data: { session } }) => {
      if (!session) { if (con) setK(null); return; }
      sb.rpc("ln_ho_so_hs", { p_hs: hsId }).then(({ data, error }) => { if (con) setK(error ? null : (data as KhoiNghe)); });
    });
    return () => { con = false; };
  }, [hsId]);
  if (k === undefined || k === null) return null;   // chưa tải xong, hoặc tài khoản không có quyền: không hiện phần này
  const ls = (k.lichSu ?? []).slice(-8), bai = k.bai ?? [];
  if (!k.soBai) return (<section className="phan"><div className="khung">
    <div className="tieu"><h2>Luyện nghe</h2><span className="nguon">Chưa có bài nghe nào</span></div></div></section>);
  const dem = (t: Tuan, loi: string) => t.truot[loi] ?? 0;
  const xuHuong = (loi: string) => { const a = ls.map((t) => dem(t, loi)); return a.length > 1 ? `Tuần ${ls[0].tuan} → ${ls[ls.length - 1].tuan}: ${a[0]} → ${a[a.length - 1]} chỗ` : `${a[0] ?? 0} chỗ`; };
  return (<section className="phan"><div className="khung">
    <div className="tieu"><h2>Luyện nghe: năm việc của đôi tai</h2>
      <span className="nguon">{k.soBai} bài · chỉ lần nộp đầu là số đo · đủ 4 câu từ 2 bài mới xếp bậc · bậc chốt theo tuần (4 tuần gần nhất)</span></div>
    <div className="bang-bao"><table className="ln-bang">
      <thead><tr><th>Việc</th>{ls.map((t) => <th key={t.tuan}>Tuần {t.tuan}<small>{t.tu}</small></th>)}</tr></thead>
      <tbody>{VIEC.map(([m, ten]) => <tr key={m}><td><b>{ten}</b></td>{ls.map((t) => <td key={t.tuan}><O v={t.viec[m]} /></td>)}</tr>)}</tbody>
    </table></div>
    <p className="rat-nho" style={{ marginTop: 8 }}>Mỗi chấm tím là một bậc. Tai thám hiểm (bậc 4) cần bài giọng lạ, bài dài hoặc nhanh, và câu đổi cả câu; bài chưa có loại này thì chưa ai lên bậc 4.</p>
    <div className="ln-nhieu">
      <CotNho ten="Âm cuối -s, -ed" so={ls.map((t) => ({ tuan: t.tuan, gt: dem(t, "am-cuoi") }))} phu={xuHuong("am-cuoi")} />
      <CotNho ten="a / an / the" so={ls.map((t) => ({ tuan: t.tuan, gt: dem(t, "mao-tu") }))} phu={xuHuong("mao-tu")} />
      <CotNho ten="Nghe thành từ khác" so={ls.map((t) => ({ tuan: t.tuan, gt: dem(t, "nghe-khac") }))} phu={xuHuong("nghe-khac")} />
      <CotNho ten="Phút nghe" so={ls.map((t) => ({ tuan: t.tuan, gt: t.phut }))} giot={ls.map((t) => t.giot)} phu="Chấm vàng: tuần có giọt mật (≥ 24 phút, lần đầu đúng ≥ 7/10)" />
      <CotNho ten="Tự sửa được" so={ls.map((t) => ({ tuan: t.tuan, gt: t.tuSua }))} phu={`Tổng ${k.tuSua} chỗ sau khi nghe lại`} />
    </div>
    <p className="rat-nho" style={{ marginTop: 6 }}>Chính tả tách riêng, không hạ bậc nghe. Kiểu lỗi do máy chủ tự xếp từ câu trả lời.</p>
    <div className="bang-bao" style={{ marginTop: 12 }}><table>
      <thead><tr><th>Ngày</th><th>Bài</th><th className="so">Đúng lần đầu</th><th className="so">Lượt nghe</th><th>Nghe chậm</th><th>“Chắc” mà sai</th><th>Trượt ở đâu</th><th className="so">Tự sửa</th><th className="so">Số lần</th><th className="so">Phút</th></tr></thead>
      <tbody>{bai.slice(0, 16).map((b) => (<tr key={b.ma + b.ngay}>
        <td>{b.ngay.slice(8, 10)}/{b.ngay.slice(5, 7)}</td><td>{b.ten}<small className="rat-nho"> · tuần {b.tuan ?? b.tuanLich}</small></td>
        <td className="so">{b.dung}/{b.tong}</td><td className="so">{b.lanNghe}</td><td>{b.cham ? "có" : "không"}</td>
        <td>{b.chacSai.length ? b.chacSai.map(so).join(", ") : "không"}</td>
        <td className="nho">{Object.keys(b.truot).length ? Object.entries(b.truot).map(([l, n]) => `${TRUOT[l] ?? l} ${n}`).join(", ") : "không"}</td>
        <td className="so">{b.tuSua}</td><td className="so">{b.soLan}</td><td className="so">{b.phut}</td></tr>))}</tbody>
    </table></div>
    {bai.length > 16 && <p className="rat-nho" style={{ marginTop: 8 }}>Đang hiện 16 bài gần nhất trên {bai.length} bài.</p>}
  </div></section>);
}
