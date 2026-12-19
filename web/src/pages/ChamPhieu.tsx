// Chấm phiếu giấy (cô Trang giao 19/12/2026). Bàn làm việc → Chấm phiếu giấy.
// Các cô nhập điểm từng mục của phần tự luận trên phiếu giấy: Toán tự luận, Đọc hiểu và Làm văn Tiếng Việt, Viết Tiếng Anh.
// Điểm chỉ các cô thấy; cô Trang duyệt thì điểm và lời nhận xét mới lên hồ sơ.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { sb } from "../lib/supabase";
import { useNguoiDung } from "../lib/nguoiDung";
import { homNayVN, tuanTheoNgay } from "../lib/hoSo";

type Khung = { ma: string; ten: string; goiY: string; toiDa: number };
type Phieu = { id: string; ngay: string; diem: Record<string, number>; tot: string | null; tiep: string | null; ghiChu: string | null; nguoi: string; luc: string; duyetLuc: string | null };
type Em = { id: string; maHs: string; hoTen: string; tenGoi: string | null; phieu: Phieu | null };
type Bang = { khung: Khung[]; em: Em[]; choDuyet: number };
type Cho = { id: string; hoTen: string; maHs: string; tuan: number; loai: string; phieu: number; ngay: string; tot: string | null; tiep: string | null; ghiChu: string | null; nguoi: string; duyetLuc: string | null; muc: { ten: string; diem: number; toiDa: number }[] };

// Mã, tên, phiếu mở sẵn (bài đọc ở phiếu 1, bài viết đoạn ở phiếu 2).
const LOAI: [string, string, number][] = [["toan", "Toán tự luận", 1], ["doc_hieu", "Đọc hiểu Tiếng Việt", 1], ["viet_van", "Làm văn Tiếng Việt", 2], ["viet_anh", "Viết Tiếng Anh", 1]];
const tenLoai = (m: string) => LOAI.find(([k]) => k === m)?.[1] ?? m;
const so = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");
const ngayVN = (s: string) => s.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
const tong = (d: number[]) => d.reduce((a, b) => a + b, 0);
async function goi<T>(ham: string, thamSo?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(ham, thamSo);
  if (error) throw new Error(/permission denied/i.test(error.message) ? "Trang này dành cho các cô. Cô đăng nhập bằng thư của mình nhé." : error.message);
  return data as T;
}

export default function ChamPhieu() {
  const { vai } = useNguoiDung();
  const laCoTrang = vai?.vai === "giang_day" || !!vai?.quan_tri;
  const [the, setThe] = useState<"cham" | "duyet">("cham");
  const [tuan, setTuan] = useState(() => Math.min(26, Math.max(1, tuanTheoNgay(homNayVN()))));
  const [loai, setLoai] = useState("toan");
  const [phieu, setPhieu] = useState(1);
  const [bang, setBang] = useState<Bang | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const tai = useCallback(() => goi<Bang>("cp_co_bang", { p_tuan: tuan, p_loai: loai, p_phieu: phieu }).then(setBang).catch((e) => setLoi(e.message)), [tuan, loai, phieu]);
  useEffect(() => { let con = true; setBang(null);
    goi<Bang>("cp_co_bang", { p_tuan: tuan, p_loai: loai, p_phieu: phieu }).then((b) => { if (con) setBang(b); }).catch((e) => { if (con) setLoi(e.message); });
    return () => { con = false; }; }, [tuan, loai, phieu]);

  if (loi) return <main><div className="khung" style={{ padding: "48px 20px" }}><h1 style={{ fontSize: 28 }}>Chấm phiếu giấy</h1><p>{loi}</p>
    <p className="nho"><Link to="/dang-nhap">Đăng nhập</Link> · <Link to="/nhan-su">Bàn làm việc của cô</Link></p></div></main>;
  const oChon = { width: "auto", padding: "8px 12px", minHeight: 44 } as const;
  return (
    <main>
      <section className="ho-so-dau"><div className="khung">
        <p className="nho" style={{ margin: 0 }}><Link to="/nhan-su">Bàn làm việc của cô</Link></p>
        <h1 style={{ marginBottom: 4 }}>Chấm phiếu giấy</h1>
        <p className="nho" style={{ margin: 0 }}>Cô chọn phần chấm, tuần và phiếu, rồi nhập điểm từng mục cho mỗi bạn. Điểm lên hồ sơ của con sau khi cô Trang duyệt.</p>
        <div className="the-vai" role="tablist">
          <button role="tab" aria-selected={the === "cham"} className={the === "cham" ? "dang" : ""} onClick={() => { setThe("cham"); tai(); }}>Chấm</button>
          <button role="tab" aria-selected={the === "duyet"} className={the === "duyet" ? "dang" : ""} onClick={() => setThe("duyet")}>Duyệt · cô Trang{bang && bang.choDuyet > 0 ? ` (${bang.choDuyet} chờ)` : ""}</button>
        </div>
        {the === "cham" && <div className="the-vai" role="group" aria-label="Phần chấm" style={{ margin: "16px 0 0" }}>
          {LOAI.map(([k, t, p]) => <button key={k} type="button" aria-pressed={loai === k} className={loai === k ? "dang" : ""} style={{ minHeight: 44 }} onClick={() => { setLoai(k); setPhieu(p); }}>{t}</button>)}
        </div>}
        {the === "cham" && <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
          <label className="nho">Tuần<br /><select className="o-nhap" style={oChon} value={tuan} onChange={(e) => setTuan(+e.target.value)}>
            {Array.from({ length: 26 }, (_, i) => <option key={i} value={i + 1}>Tuần {i + 1}</option>)}</select></label>
          <label className="nho">Phiếu<br /><select className="o-nhap" style={oChon} value={phieu} onChange={(e) => setPhieu(+e.target.value)}>
            {[1, 2].map((n) => <option key={n} value={n}>Phiếu {n}</option>)}</select></label>
        </div>}
      </div></section>
      <section className="phan"><div className="khung">
        {the === "duyet" ? <Duyet coQuyen={laCoTrang} daLuu={tai} />
          : !bang ? <p className="nho">Đang tải danh sách…</p>
          : bang.em.length === 0 ? <p>Chưa có bạn nào đang học.</p>
          : <Cham key={`${tuan}-${loai}-${phieu}`} bang={bang} tuan={tuan} loai={loai} phieu={phieu} daLuu={tai} />}
      </div></section>
    </main>
  );
}

function Cham({ bang, tuan, loai, phieu, daLuu }: { bang: Bang; tuan: number; loai: string; phieu: number; daLuu: () => Promise<void> }) {
  const [chon, setChon] = useState(() => (bang.em.find((e) => !e.phieu) ?? bang.em[0]).id);
  const em = bang.em.find((e) => e.id === chon) ?? bang.em[0];
  const tt = (e: Em) => (!e.phieu ? "Chờ chấm" : e.phieu.duyetLuc ? "Đã duyệt" : "Đã chấm");
  return (
    <div className="kv-man">
      <nav className="kv-ds" aria-label="Danh sách bạn">
        {bang.em.map((e) => (
          <button key={e.id} type="button" className={"kv-em" + (e.id === em.id ? " dang" : "")} aria-current={e.id === em.id} onClick={() => setChon(e.id)}>
            <span>{e.hoTen}</span><span className={"kv-tt" + (e.phieu ? " xong" : "")}>{tt(e)}</span>
          </button>))}
      </nav>
      <TheEm key={em.id + (em.phieu?.luc ?? "")} em={em} khung={bang.khung} tuan={tuan} loai={loai} phieu={phieu} daLuu={async () => {
        const sau = bang.em.slice(bang.em.indexOf(em) + 1).find((e) => !e.phieu);
        await daLuu(); if (sau && !em.phieu) setChon(sau.id);
      }} />
    </div>
  );
}

function TheEm({ em, khung, tuan, loai, phieu, daLuu }: { em: Em; khung: Khung[]; tuan: number; loai: string; phieu: number; daLuu: () => Promise<void> }) {
  const cu = em.phieu;
  const [ngay, setNgay] = useState(cu?.ngay ?? homNayVN());
  const [diem, setDiem] = useState<Record<string, string>>(() => Object.fromEntries(khung.map((k) => [k.ma, cu ? so(cu.diem[k.ma]) : ""])));
  const [tot, setTot] = useState(cu?.tot ?? ""); const [tiep, setTiep] = useState(cu?.tiep ?? ""); const [ghiChu, setGhiChu] = useState(cu?.ghiChu ?? "");
  const [bao, setBao] = useState<string | null>(null); const [dang, setDang] = useState(false);
  const doc = (s: string) => (s.trim() === "" ? NaN : Number(s.trim().replace(",", ".")));
  const hong = (k: Khung) => { const d = doc(diem[k.ma]); return Number.isNaN(d) || d < 0 || d > k.toiDa || d * 4 !== Math.trunc(d * 4); };
  const daDien = khung.filter((k) => !hong(k));
  const luu = async () => {
    const thieu = khung.filter(hong);
    if (thieu.length) { setBao(`Cô xem lại điểm mục: ${thieu.map((k) => `${k.ten} (từ 0 đến ${so(k.toiDa)}, bước 0,25)`).join("; ")}.`); return; }
    setDang(true); setBao(null);
    try {
      await goi("cp_co_ghi", { p_hs: em.id, p_tuan: tuan, p_loai: loai, p_phieu: phieu, p_ngay: ngay, p_diem: Object.fromEntries(khung.map((k) => [k.ma, doc(diem[k.ma])])), p_tot: tot, p_tiep: tiep, p_ghi_chu: ghiChu });
      await daLuu();
    } catch (e) { setBao((e as Error).message); } finally { setDang(false); }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); luu(); }}>
      <h2 style={{ marginTop: 0, marginBottom: 4 }}>{em.hoTen}</h2>
      <p className="nho" style={{ marginTop: 0 }}>{tenLoai(loai)} · tuần {tuan}, phiếu {phieu}{cu ? ` · ${cu.nguoi} chấm ${ngayVN(cu.luc)}` : ""}{cu?.duyetLuc ? " · đã duyệt, đang hiện trên hồ sơ" : ""}</p>
      {cu?.duyetLuc && <p className="bang-bao">Nếu cô sửa điểm hay lời nhận xét, bài này rời hồ sơ và chờ cô Trang duyệt lại.</p>}
      <label className="nho">Ngày bạn làm bài<br /><input type="date" className="o-nhap" style={{ width: "auto", minHeight: 44 }} value={ngay} max={homNayVN()} onChange={(e) => setNgay(e.target.value)} required /></label>
      <div style={{ margin: "12px 0" }}>
        {khung.map((k) => (
          <div key={k.ma} className="kv-dong" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", padding: "8px 0" }}>
            <label htmlFor={"cp-" + k.ma}><b>{k.ten}</b><br /><span className="nho">{k.goiY}</span></label>
            <span style={{ whiteSpace: "nowrap" }}><input id={"cp-" + k.ma} className="o-nhap" inputMode="decimal" autoComplete="off" style={{ width: 72, minHeight: 44, textAlign: "center", display: "inline-block" }}
              value={diem[k.ma]} onChange={(e) => setDiem({ ...diem, [k.ma]: e.target.value })} /> trên {so(k.toiDa)}</span>
          </div>))}
        <p style={{ textAlign: "right", fontWeight: 600 }}>Tổng {so(tong(daDien.map((k) => doc(diem[k.ma]))))} trên {so(tong(khung.map((k) => k.toiDa)))}{daDien.length < khung.length ? ` · còn ${khung.length - daDien.length} mục` : ""}</p>
      </div>
      <label className="nho">Con làm tốt điều gì (ba mẹ và con đọc)<textarea className="o-nhap" rows={2} maxLength={400} value={tot} onChange={(e) => setTot(e.target.value)} /></label>
      <label className="nho">Con làm tiếp việc gì (ba mẹ và con đọc)<textarea className="o-nhap" rows={2} maxLength={400} value={tiep} onChange={(e) => setTiep(e.target.value)} /></label>
      <label className="nho">Ghi chú của các cô (chỉ các cô đọc)<textarea className="o-nhap" rows={2} maxLength={400} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} /></label>
      {bao && <p className="bang-bao" role="alert">{bao}</p>}
      <button className="nut" style={{ marginTop: 12 }} disabled={dang}>{dang ? "Đang lưu…" : cu ? "Lưu lại" : "Lưu điểm"}</button>
    </form>
  );
}

function Duyet({ coQuyen, daLuu }: { coQuyen: boolean; daLuu: () => Promise<void> }) {
  const [ds, setDs] = useState<Cho[] | null>(null); const [loi, setLoi] = useState<string | null>(null); const [dang, setDang] = useState(false);
  const tai = useCallback(() => goi<Cho[]>("cp_co_cho").then(setDs).catch((e) => setLoi(e.message)), []);
  useEffect(() => { tai(); }, [tai]);
  const duyet = async (id: string[], co: boolean) => {
    setDang(true); setLoi(null);
    try { await goi("cp_co_duyet", { p_id: id, p_co: co }); } catch (e) { setLoi((e as Error).message); }
    await Promise.all([tai(), daLuu()]); setDang(false);
  };
  if (!ds) return <p className="nho">{loi ?? "Đang tải…"}</p>;
  const cho = ds.filter((c) => !c.duyetLuc), xong = ds.filter((c) => c.duyetLuc);
  const the = (c: Cho) => (
    <article key={c.id} style={{ borderTop: "1px solid var(--vien)", padding: "14px 0" }}>
      <p style={{ margin: 0 }}><b>{c.hoTen}</b> · {tenLoai(c.loai)}, tuần {c.tuan}, phiếu {c.phieu} · <b>{so(tong(c.muc.map((m) => m.diem)))} trên {so(tong(c.muc.map((m) => m.toiDa)))}</b></p>
      <p className="nho" style={{ margin: "4px 0" }}>{c.muc.map((m) => `${m.ten} ${so(m.diem)}/${so(m.toiDa)}`).join(" · ")} · {c.nguoi} chấm, bài làm {ngayVN(c.ngay)}</p>
      {c.tot && <p style={{ margin: "4px 0" }}>Con làm tốt: {c.tot}</p>}
      {c.tiep && <p style={{ margin: "4px 0" }}>Con làm tiếp: {c.tiep}</p>}
      {c.ghiChu && <p className="nho" style={{ margin: "4px 0" }}>Ghi chú của các cô: {c.ghiChu}</p>}
      {coQuyen && <button type="button" className={c.duyetLuc ? "nut phu" : "nut"} disabled={dang} onClick={() => duyet([c.id], !c.duyetLuc)}>{c.duyetLuc ? "Bỏ duyệt" : "Duyệt"}</button>}
    </article>);
  return (<>
    {loi && <p className="bang-bao" role="alert">{loi}</p>}
    <h2 style={{ marginTop: 0 }}>Chờ duyệt</h2>
    {cho.length === 0 ? <p>Không còn phiếu nào chờ duyệt.</p> : <>
      {coQuyen ? cho.length > 1 && <button type="button" className="nut phu" disabled={dang} onClick={() => duyet(cho.map((c) => c.id), true)}>Duyệt cả {cho.length} phiếu</button>
        : <p className="nho">Cô Trang là người duyệt. Các cô xem được danh sách ở đây.</p>}
      {cho.map(the)}</>}
    {xong.length > 0 && <><h2>Đã duyệt trong 14 ngày qua</h2>{xong.map(the)}</>}
  </>);
}
