// Ô theo dõi tuần và bài tự kiểm CỐT LÕI (QĐ-063, QĐ-067, cô Trang chốt 04/12/2026).
// Tối Chủ nhật, bạn học sinh (qua mã riêng, trang #/tuan?ma=…) hoặc ba mẹ (đăng nhập, trên hồ sơ) điền ba ô trong khoảng 30 giây.
// Số đã điền chỉ các cô xem (bảng #/nhan-su/theo-doi-tuan). Trang không tự làm gì với học sinh (QĐ-064).
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { sb } from "../lib/supabase";

type TuKiem = { ma: string; tieuDe: string; dong: number; daNop: boolean };
type TrangThai = { ten?: string; tuanNgay: string; moTu: string; daDienLuc: number | null; tuKiem: TuKiem[] };

const GIO_NGU = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5];
const PHUT_HOC = [0, 15, 30, 45, 60, 75, 90, 120, 150, 180, 240];
const NANG_LUONG = [
  { gt: 1, chu: "Rất mệt" }, { gt: 2, chu: "Hơi đuối" }, { gt: 3, chu: "Bình thường" }, { gt: 4, chu: "Khoẻ" }, { gt: 5, chu: "Rất khoẻ" },
];
const DIA_CHI_THI = "https://luyende.tramtuduy.org/thi.html";
const KHOA_MA = "cong-ma";
export const tenGio = (g: number) => `${Math.floor(g)} giờ${g % 1 ? " 30" : ""}`;
const ngay = (s: string) => s.split("-").reverse().slice(0, 2).join("/");
const loiGon = (m: string) => (/permission denied/i.test(m) ? "Trang này dành cho các cô. Cô đăng nhập bằng thư của mình nhé." : m);

async function goi<T>(ham: string, thamSo: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(ham, thamSo);
  if (error) throw new Error(loiGon(error.message));
  return data as T;
}

// Ba ô điền. cheDo "hs": bạn học sinh qua mã riêng; "ph": ba mẹ đã đăng nhập, cho một con.
export function OTheoDoiTuan({ cheDo, ma, hocSinhId, trangThai, sauKhiGhi }: {
  cheDo: "hs" | "ph"; ma?: string; hocSinhId?: string; trangThai: TrangThai; sauKhiGhi: () => void;
}) {
  const [gioNgu, setGioNgu] = useState<number | "">("");
  const [phutHoc, setPhutHoc] = useState<number | "">("");
  const [nangLuong, setNangLuong] = useState<number | null>(null);
  const [dang, setDang] = useState(false);
  const [tin, setTin] = useState<string | null>(null);
  const chuaMo = trangThai.tuanNgay < "2026-12-20";
  const du = gioNgu !== "" && phutHoc !== "" && nangLuong !== null;
  const gui = async () => {
    if (!du) return;
    setDang(true); setTin(null);
    try {
      if (cheDo === "hs") await goi("tn_ghi", { p_ma: ma, p_gio_ngu: gioNgu, p_phut_hoc: phutHoc, p_nang_luong: nangLuong });
      else await goi("tn_ph_ghi", { p_hoc_sinh: hocSinhId, p_gio_ngu: gioNgu, p_phut_hoc: phutHoc, p_nang_luong: nangLuong });
      setTin("Đã ghi. Cảm ơn bạn!"); setGioNgu(""); setPhutHoc(""); setNangLuong(null); sauKhiGhi();
    } catch (e) { setTin((e as Error).message); }
    setDang(false);
  };
  if (chuaMo) return <p className="nho" style={{ margin: 0 }}>Ô theo dõi tuần mở từ thứ Bảy 19/12/2026. Từ đó, mỗi tối Chủ nhật {cheDo === "hs" ? "bạn" : "ba mẹ hoặc bạn"} điền ba ô, mất khoảng 30 giây.</p>;
  const nhan = { fontWeight: 600, color: "var(--chu)", display: "block", marginBottom: 6 } as const;
  return (
    <div>
      <p className="nho" style={{ marginTop: 0 }}>
        Tuần kết thúc Chủ nhật {ngay(trangThai.tuanNgay)}. Ba ô, khoảng 30 giây. Chỉ các cô xem số này, để biết chương trình có vừa sức với các bạn không.
        {trangThai.daDienLuc ? ` Tuần này đã điền lúc ${new Date(trangThai.daDienLuc).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}; điền lại thì bản mới thay bản cũ.` : ""}
      </p>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div>
          <label htmlFor="tn-gio-ngu" style={nhan}>1. Tuần này, mỗi đêm bạn ngủ trung bình mấy giờ?</label>
          <select id="tn-gio-ngu" className="o-nhap" value={gioNgu} onChange={(e) => setGioNgu(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Chọn số giờ</option>
            {GIO_NGU.map((g) => <option key={g} value={g}>{g === 6 ? "6 giờ hoặc ít hơn" : g === 11.5 ? "11 giờ 30 hoặc hơn" : tenGio(g)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tn-phut-hoc" style={nhan}>2. Mỗi ngày bạn học ở nhà thật sự khoảng bao nhiêu phút?</label>
          <select id="tn-phut-hoc" className="o-nhap" value={phutHoc} onChange={(e) => setPhutHoc(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Chọn số phút</option>
            {PHUT_HOC.map((p) => <option key={p} value={p}>{p === 0 ? "Gần như không học ở nhà" : p === 240 ? "4 giờ hoặc hơn" : p >= 60 ? `${Math.floor(p / 60)} giờ${p % 60 ? " " + (p % 60) + " phút" : ""}` : `${p} phút`}</option>)}
          </select>
        </div>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: "16px 0 0" }}>
        <legend style={nhan}>3. Tuần này bạn thấy năng lượng của mình thế nào?</legend>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {NANG_LUONG.map((n) => (
            <button key={n.gt} type="button" className={`nut ${nangLuong === n.gt ? "" : "phu"}`} aria-pressed={nangLuong === n.gt} onClick={() => setNangLuong(n.gt)}>
              {n.gt} · {n.chu}
            </button>
          ))}
        </div>
      </fieldset>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
        <button type="button" className="nut" disabled={!du || dang} onClick={gui}>{dang ? "Đang ghi…" : "Ghi ô theo dõi tuần"}</button>
        {tin && <span className="nho" role="status">{tin}</span>}
      </div>
    </div>
  );
}

// Trang của bạn học sinh: #/tuan?ma=<mã riêng>. Trang nhớ mã trên máy này như luyende, luyennghe.
export function TrangTuanNay() {
  const [q] = useSearchParams();
  const [ma] = useState(() => {
    const m = q.get("ma") || "";
    try { if (/^[a-z0-9]{24,64}$/.test(m)) { localStorage.setItem(KHOA_MA, m); return m; } return localStorage.getItem(KHOA_MA) || ""; } catch { return m; }
  });
  const [tt, setTt] = useState<TrangThai | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const tai = () => goi<TrangThai>("tn_vao", { p_ma: ma }).then(setTt).catch((e) => setLoi(e.message));
  useEffect(() => { if (/^[a-z0-9]{24,64}$/.test(ma)) tai(); else setLoi("Trạm chưa nhận ra bạn trên máy này. Bạn đăng nhập bằng tài khoản của bạn ở tramtuduy.org, rồi mở lại trang này nhé."); }, [ma]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main><section className="phan"><div className="khung" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: 28, marginBottom: 4 }}>Tuần này của bạn</h1>
      {loi && <p>{loi}{!/^[a-z0-9]{24,64}$/.test(ma) && <> <a href="#/dang-nhap">Đăng nhập</a></>}</p>}
      {!loi && !tt && <p className="nho">Đang mở…</p>}
      {tt && <>
        <p className="nho" style={{ marginTop: 0 }}>Chào bạn {tt.ten}.</p>
        <div className="the" style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 20 }}>Ô theo dõi tuần</h2>
          <OTheoDoiTuan cheDo="hs" ma={ma} trangThai={tt} sauKhiGhi={tai} />
        </div>
        <div className="the" style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: 20 }}>Bài tự kiểm CỐT LÕI</h2>
          {tt.tuKiem.length === 0
            ? <p className="nho" style={{ margin: 0 }}>Chưa có bài tự kiểm nào đang mở. Bài của mỗi tuần mở từ thứ Sáu.</p>
            : tt.tuKiem.map((b) => (
              <p key={b.ma} style={{ margin: "6px 0" }}>
                <a href={`${DIA_CHI_THI}?de=${encodeURIComponent(b.ma)}&ma=${encodeURIComponent(ma)}`}>{b.tieuDe}</a>
                <span className="rat-nho"> · {b.daNop ? "bạn đã làm, bấm để xem lại đáp án" : `không bấm giờ, mở đến ${new Date(b.dong).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}`}</span>
              </p>
            ))}
        </div>
      </>}
    </div></section></main>
  );
}

// Khối trên hồ sơ cho ba mẹ đã đăng nhập.
export function KhoiTheoDoiPhuHuynh({ hocSinhId }: { hocSinhId: string }) {
  const [tt, setTt] = useState<TrangThai | null>(null);
  const tai = () => goi<TrangThai>("tn_ph_vao", { p_hoc_sinh: hocSinhId }).then(setTt).catch(() => setTt(null));
  useEffect(() => { tai(); }, [hocSinhId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!tt) return null;
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Ô theo dõi tuần</h2><span className="nguon">Tối Chủ nhật, ba mẹ hoặc bạn điền · chỉ các cô xem</span></div>
      <div className="the"><OTheoDoiTuan cheDo="ph" hocSinhId={hocSinhId} trangThai={tt} sauKhiGhi={tai} /></div>
    </div></section>
  );
}

// ===== Bảng cho cô =====
type DongTuan = { tuanNgay: string; gioNgu: number; phutHoc: number; nangLuong: number; nguoi: string };
type DongHs = { id: string; maHs: string; hoTen: string; tuan: DongTuan[]; nangLuongThap: boolean; nguIt: boolean };
type Bang = { tuan: string[]; lop: { ma: string; ten: string; hocSinh: DongHs[] }[] };

export function BangTheoDoiTuan() {
  const [bang, setBang] = useState<Bang | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [soTuan, setSoTuan] = useState(6);
  const [chiDanhDau, setChiDanhDau] = useState(false);
  useEffect(() => { setBang(null); goi<Bang>("tn_co_bang", { p_so_tuan: soTuan }).then(setBang).catch((e) => setLoi(e.message)); }, [soTuan]);
  const o = (d?: DongTuan) => d
    ? <><span style={{ color: d.gioNgu < 8.5 ? "var(--tt-on)" : undefined, fontWeight: d.gioNgu < 8.5 ? 600 : undefined }}>{tenGio(d.gioNgu).replace(" giờ", "g").replace(" 30", "30")}</span> · {d.phutHoc}′ · <span style={{ color: d.nangLuong <= 2 ? "var(--tt-on)" : undefined, fontWeight: d.nangLuong <= 2 ? 600 : undefined }}>NL {d.nangLuong}</span>{d.nguoi === "phu_huynh" ? <span className="rat-nho"> (PH)</span> : null}</>
    : <span className="rat-nho">chưa điền</span>;
  return (
    <main>
      <section className="ho-so-dau"><div className="khung">
        <p className="nho" style={{ margin: 0 }}><Link to="/nhan-su">Bàn làm việc của cô</Link></p>
        <h1 style={{ marginBottom: 4 }}>Theo dõi tuần</h1>
        <p className="nho" style={{ margin: 0 }}>Giờ ngủ trung bình mỗi đêm · phút học ở nhà trung bình mỗi ngày · năng lượng 1–5. Đánh dấu ⚑ khi năng lượng ≤ 2 hai tuần liền, hoặc lần điền gần nhất ngủ dưới 8 giờ 30. Trang không tự làm gì với học sinh; cô quyết.</p>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
          <label className="nho">Số tuần <select className="o-nhap" style={{ width: "auto", padding: "6px 10px", fontSize: 16, minHeight: 44 }} value={soTuan} onChange={(e) => setSoTuan(Number(e.target.value))}>{[4, 6, 8, 12, 18].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="nho"><input type="checkbox" checked={chiDanhDau} onChange={(e) => setChiDanhDau(e.target.checked)} /> Chỉ hiện bạn có dấu ⚑</label>
        </div>
      </div></section>
      <section className="phan"><div className="khung">
        {loi && <p>{loi} <Link to="/dang-nhap">Đăng nhập</Link></p>}
        {!loi && !bang && <p className="nho">Đang tải…</p>}
        {bang && bang.lop.length === 0 && <p>Chưa có học sinh nào đang học.</p>}
        {bang && bang.lop.map((l) => {
          const ds = l.hocSinh.filter((h) => !chiDanhDau || h.nangLuongThap || h.nguIt);
          const dien = l.hocSinh.filter((h) => h.tuan.some((t) => t.tuanNgay === bang.tuan[0])).length;
          return (
            <div key={l.ma} style={{ marginBottom: 32 }}>
              <div className="tieu"><h2>{l.ten}</h2><span className="nguon">{l.hocSinh.length} bạn · tuần đến {ngay(bang.tuan[0])}: {dien} bạn đã điền · {l.hocSinh.filter((h) => h.nangLuongThap || h.nguIt).length} bạn có dấu ⚑</span></div>
              <div className="bang-bao"><table>
                <thead><tr><th>Học sinh</th><th>Dấu</th>{bang.tuan.map((t) => <th key={t}>Đến {ngay(t)}</th>)}</tr></thead>
                <tbody>{ds.map((h) => (
                  <tr key={h.id}>
                    <td><Link to={`/ho-so/${h.id}`}>{h.hoTen}</Link><div className="rat-nho">{h.maHs}</div></td>
                    <td className="nho" style={{ color: "var(--tt-on)", fontWeight: 600 }}>{[h.nangLuongThap && "⚑ năng lượng ≤ 2 hai tuần liền", h.nguIt && "⚑ ngủ dưới 8 giờ 30"].filter(Boolean).map((x) => <div key={String(x)}>{x}</div>)}</td>
                    {bang.tuan.map((t) => <td key={t} className="nho" style={{ whiteSpace: "nowrap" }}>{o(h.tuan.find((x) => x.tuanNgay === t))}</td>)}
                  </tr>
                ))}</tbody>
              </table></div>
            </div>
          );
        })}
      </div></section>
    </main>
  );
}
