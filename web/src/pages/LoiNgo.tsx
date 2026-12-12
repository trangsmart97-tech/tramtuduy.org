// Bàn làm việc: lời ngỏ khách gửi từ Phòng trải nghiệm (QĐ-081, 12/12/2026).
// "Đăng ký đánh giá đầu vào" (tramtuduy.org/dang-ky-danh-gia/); "Hợp tác" còn trong bảng cho lời ngỏ cũ (trang /hop-tac/ bỏ 12/12, đối tác nhắn Zalo cô Trang).
// Cô Trang 12/12: hẹn tư vấn và hợp tác do cô Trang làm việc trực tiếp trước, xong mới chuyển cô Ngọc (giáo vụ học tập).
// Mọi cô xem (loi_ngo_co_ds); cô Trang (quản trị) hoặc cô Ngọc (giáo vụ) đổi trạng thái (loi_ngo_co_sua). Khách không đọc được bảng này.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { sb } from "../lib/supabase";

type LoiNgo = { id: string; loai: "danh_gia" | "hop_tac"; hoTen: string; vai: string | null; huong: string | null; toChuc: string | null;
  dienThoai: string; email: string | null; tenCon: string | null; lopTruong: string | null; loiNhan: string | null; nguon: string | null;
  taoLuc: string; trangThai: string; ghiChu: string | null; xuLyBoi: string | null; xuLyLuc: string | null };

const LOAI: Record<string, string> = { danh_gia: "Đánh giá đầu vào", hop_tac: "Hợp tác" };
const VAI: Record<string, string> = { nha_dau_tu: "Nhà đầu tư", trung_tam: "Trung tâm giáo dục", phu_huynh: "Phụ huynh", khac: "Khác" };
const HUONG: Record<string, string> = { gop_von: "Góp vốn mở rộng", mo_hinh: "Dùng mô hình cho trung tâm", chua_ro: "Chưa rõ, muốn trò chuyện" };
// Cùng bốn trạng thái trong cơ sở dữ liệu, gọi theo thứ tự việc của cô Trang 12/12.
const TRANG_THAI: Record<string, string> = { moi: "Mới, chờ cô Trang", da_lien_he: "Cô Trang đã hẹn tư vấn", xong: "Đã chuyển cô Ngọc", huy: "Huỷ" };
const gio = (s: string) => new Date(s).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
const soDep = (z: string) => z.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");

export default function TrangLoiNgo() {
  const [ds, setDs] = useState<LoiNgo[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [tin, setTin] = useState("");
  const [loc, setLoc] = useState<"tat_ca" | "danh_gia" | "hop_tac">("tat_ca");
  const tai = useCallback(() => {
    sb.rpc("loi_ngo_co_ds").then(({ data, error }) => {
      if (error) setLoi(/permission denied/i.test(error.message) ? "Trang này dành cho các cô. Cô đăng nhập bằng thư của mình nhé." : error.message);
      else setDs(data as LoiNgo[]);
    });
  }, []);
  useEffect(() => { tai(); }, [tai]);

  async function doi(x: LoiNgo, trangThai: string) {
    const { error } = await sb.rpc("loi_ngo_co_sua", { p_id: x.id, p_trang_thai: trangThai, p_ghi_chu: x.ghiChu });
    setTin(error ? (/permission denied/i.test(error.message) ? "Chỉ cô Trang hoặc cô Ngọc (giáo vụ) đổi được trạng thái." : error.message) : `Đã ghi: ${x.hoTen} · ${TRANG_THAI[trangThai]}.`);
    if (!error) tai();
  }

  if (loi) return <main><div className="khung"><p className="dang-tai">{loi}</p></div></main>;
  if (!ds) return <div className="dang-tai">Đang tải lời ngỏ…</div>;
  const hien = ds.filter((x) => loc === "tat_ca" || x.loai === loc);
  const moi = ds.filter((x) => x.trangThai === "moi").length;
  const soLan: Record<string, number> = {};
  ds.forEach((x) => { soLan[x.dienThoai] = (soLan[x.dienThoai] ?? 0) + 1; });
  return (
    <main>
      <section className="ho-so-dau"><div className="khung">
        <p className="nho" style={{ margin: 0 }}><Link to="/nhan-su">← Bàn làm việc của cô</Link></p>
        <h1 style={{ margin: "6px 0 4px" }}>Lời ngỏ từ khách</h1>
        <p className="nho" style={{ margin: 0 }}>Ba mẹ đăng ký đánh giá đầu vào. Cô Trang liên hệ và hẹn tư vấn trước, xong mới chuyển cô Ngọc (giáo vụ học tập). {moi} lời ngỏ mới chờ cô Trang.</p>
        <div className="the-vai" role="tablist">
          {(["tat_ca", "danh_gia", "hop_tac"] as const).map((k) => (
            <button key={k} role="tab" aria-selected={loc === k} className={loc === k ? "dang" : ""} onClick={() => setLoc(k)}>
              {k === "tat_ca" ? `Tất cả (${ds.length})` : `${LOAI[k]} (${ds.filter((x) => x.loai === k).length})`}
            </button>))}
        </div>
      </div></section>
      <div className="khung">
        {tin && <p className="nho" role="status">{tin}</p>}
        {!hien.length && <p className="nho">Chưa có lời ngỏ nào.</p>}
        {hien.map((x) => (
          <div className="the" key={x.id} style={{ marginTop: 14 }}>
            <p className="nho" style={{ margin: 0 }}>{LOAI[x.loai]} · {gio(x.taoLuc)} · <b>{TRANG_THAI[x.trangThai]}</b>{x.xuLyBoi && x.xuLyLuc ? ` (${x.xuLyBoi}, ${gio(x.xuLyLuc)})` : ""}</p>
            <h3 style={{ margin: "6px 0" }}>{x.hoTen}{x.toChuc ? ` · ${x.toChuc}` : ""}</h3>
            <p style={{ margin: "4px 0" }}><a href={`https://zalo.me/${x.dienThoai}`} rel="noopener">{soDep(x.dienThoai)}</a>{x.email ? <> · <a href={`mailto:${x.email}`}>{x.email}</a></> : null}{(soLan[x.dienThoai] ?? 0) > 1 ? <span className="nho"> · số này gửi {soLan[x.dienThoai]} lời ngỏ, cô đọc cả các lời ngỏ cùng số</span> : null}</p>
            {x.loai === "hop_tac" && <p style={{ margin: "4px 0" }}>{VAI[x.vai ?? ""] ?? ""} · {HUONG[x.huong ?? ""] ?? ""}</p>}
            {x.loai === "danh_gia" && <p style={{ margin: "4px 0" }}>Con: {x.tenCon}{x.lopTruong ? ` · ${x.lopTruong}` : ""}</p>}
            {x.loiNhan && <p style={{ margin: "8px 0", whiteSpace: "pre-wrap" }}>“{x.loiNhan}”</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {Object.keys(TRANG_THAI).filter((t) => t !== x.trangThai).map((t) => (
                <button key={t} className="nut phu" onClick={() => doi(x, t)}>Đánh dấu: {TRANG_THAI[t]}</button>))}
            </div>
          </div>))}
      </div>
    </main>
  );
}
