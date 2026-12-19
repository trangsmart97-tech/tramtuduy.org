// Sổ kỹ năng viết (QĐ-095, cô Trang duyệt 13/12/2026). Bàn làm việc → Kỹ năng viết.
// Cô Ngọc chấm 12 kỹ năng mỗi bài (Chưa thấy · Đang tập · Đã vững); cô Nguyên đọc lại 2 bài mỗi tuần, không thấy mức cô Ngọc đã chọn;
// cô Trang duyệt. Điểm năm phần tự cộng trong hàm kv_co_ghi. Không trí tuệ nhân tạo nào đọc hay chấm bài.
// Máy tính: mũi tên lên, xuống chuyển kỹ năng; phím 1, 2, 3 chọn mức. iPad: chạm (nút cao 44px).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { sb } from "../lib/supabase";
import { useNguoiDung } from "../lib/nguoiDung";

type KyNang = { ma: string; kieu: string; thu_tu: number; nhom: string; ten_nhom: string; diem_nhom: number; ten: string; vung: string; tap: string; tot_ban: string; tiep_ban: string };
type Lan = { maCau: string; kieu: Kieu; lacDe: boolean; danY: boolean; tuSoat: boolean; tot: string | null; tiep: string | null; totMa: string | null; tiepMa: string | null; ghiChu: string | null; nguoi: string; luc: string; muc: Record<string, number> };
type Bai = { baiId: string; luotId: string; hoTen: string; tenGoi: string | null; maHs: string; laMau: boolean; batDau: string; nop: string; traLoi: Record<string, string>; anh: Record<string, string[]>;
  diemCu?: boolean; duyetLuc: string | null; duyetBoi: string | null; lan: { cham?: Lan; doc_lai?: Lan } };
type DuLieuDe = { de: { ma: string; tieuDe: string; loai: string; noiDung: { phan?: { phut?: number; muc?: { id?: string; cau?: string }[] }[] } }; cau: { maCau: string; diem: number }[]; bai: Bai[] };
type DeViet = { ma: string; tieuDe: string; mo: string; soNop: number; soCham: number; soDuyet: number };
type Kieu = "y_kien" | "ke_tiep";
type The = "cham" | "doc_lai" | "duyet";

const MUC = ["Chưa thấy", "Đang tập", "Đã vững"];
const MAU = ["var(--tt-chua)", "var(--tt-luyen)", "var(--tt-vung)"];
const so = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");
const gio = (s: string | null) => (s ? new Date(s).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "–");
const hoa = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
async function goi<T>(ham: string, thamSo?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(ham, thamSo);
  if (error) throw new Error(/permission denied/i.test(error.message) ? "Trang này dành cho các cô. Cô đăng nhập bằng thư của mình nhé." : error.message);
  return data as T;
}
// Thứ tự ưu tiên gợi ý câu "Việc bạn làm tiếp": nội dung trước, rồi tổ chức, diễn đạt, sáng tạo.
const UU_TIEN = ["V5", "V4", "V3", "V1", "V2", "V6", "V7", "V8", "V10", "V9", "V11", "V12"];
const UU_TOT = ["V3", "V5", "V4", "V7", "V11", "V6", "V12", "V1", "V2", "V8", "V9", "V10"];

// Cùng công thức với noi_bo.kv_ghi_diem: Đã vững trọn, Đang tập nửa, Chưa thấy 0; mỗi phần tròn 0,5 trên thang 12.
function tinhDiem(ds: KyNang[], muc: Record<string, number>, lacDe: boolean, toiDa: number) {
  const nhom = [...new Set(ds.map((k) => k.nhom))];
  const thang12 = nhom.reduce((s, n) => {
    const ks = ds.filter((k) => k.nhom === n);
    if (lacDe && n === "B") return s;
    if (ks.some((k) => muc[k.ma] === undefined)) return s;
    return s + Math.round((ks[0].diem_nhom * ks.reduce((a, k) => a + muc[k.ma], 0)) / (2 * ks.length) * 2) / 2;
  }, 0);
  return { thang12, theoDe: (thang12 * toiDa) / 12 };
}
// Mỗi tuần (thứ Hai đến Chủ nhật) chọn 2 bài đã chấm chưa đọc lại, chọn cố định theo mã bài để hai lần mở trang ra cùng 2 bài.
function goiYDocLai(bai: Bai[]): Set<string> {
  const d = new Date(); const tuan = Math.floor((d.getTime() / 86400000 + 3) / 7);
  const bam = (s: string) => [...(s + tuan)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return new Set(bai.filter((b) => b.lan.cham && !b.lan.doc_lai && !b.laMau).sort((a, b) => bam(a.baiId) - bam(b.baiId)).slice(0, 2).map((b) => b.baiId));
}

export default function KyNangViet() {
  const { vai } = useNguoiDung();
  const [dsDe, setDsDe] = useState<DeViet[] | null>(null);
  const [maDe, setMaDe] = useState("");
  const [kn, setKn] = useState<KyNang[]>([]);
  const [dl, setDl] = useState<DuLieuDe | null>(null);
  const [the, setThe] = useState<The>("cham");
  const [loi, setLoi] = useState<string | null>(null);
  useEffect(() => { if (vai?.vai === "cham_bai") setThe("doc_lai"); else if (vai?.vai === "giang_day") setThe("duyet"); }, [vai]);
  useEffect(() => {
    goi<DeViet[]>("kv_co_de").then((ds) => { setDsDe(ds); if (ds[0]) setMaDe(ds[0].ma); }).catch((e) => setLoi(e.message));
    sb.from("viet_ky_nang").select("*").order("thu_tu").then(({ data, error }) => { if (error) setLoi(error.message); else setKn(data as KyNang[]); });
  }, []);
  const taiBai = useCallback(() => { if (maDe) goi<DuLieuDe>("kv_co_bai", { p_de: maDe }).then(setDl).catch((e) => setLoi(e.message)); }, [maDe]);
  useEffect(() => { setDl(null); taiBai(); }, [taiBai]);

  if (loi) return <main><div className="khung" style={{ padding: "48px 20px" }}><h1 style={{ fontSize: 28 }}>Kỹ năng viết</h1><p>{loi}</p>
    <p className="nho"><Link to="/dang-nhap">Đăng nhập</Link> · <Link to="/nhan-su">Bàn làm việc của cô</Link></p></div></main>;
  if (!dsDe) return <div className="dang-tai">Đang tải các bài viết…</div>;
  return (
    <main>
      <section className="ho-so-dau"><div className="khung">
        <p className="nho" style={{ margin: 0 }}><Link to="/nhan-su">Bàn làm việc của cô</Link></p>
        <h1 style={{ marginBottom: 4 }}>Kỹ năng viết</h1>
        <p className="nho" style={{ margin: 0 }}>Mỗi bài, cô chọn mức cho 12 kỹ năng. Điểm năm phần tự cộng theo khung barem của trạm; hồ sơ của con hiện bài sau khi cô Trang duyệt.</p>
        {dsDe.length === 0 ? <p style={{ marginTop: 16 }}>Chưa có đề nào có đoạn văn. Khi có bạn nộp bài viết trên web, bài hiện ở đây. Bài viết trên giấy, cô chấm ở trang Chấm phiếu giấy.</p> : (
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
            <label htmlFor="kv-de" className="nho" style={{ fontWeight: 600, color: "var(--chu)" }}>Bài</label>
            <select id="kv-de" className="o-nhap" style={{ width: "auto", minWidth: 260, padding: "8px 12px" }} value={maDe} onChange={(e) => setMaDe(e.target.value)}>
              {dsDe.map((d) => <option key={d.ma} value={d.ma}>{d.tieuDe} · {d.soNop} nộp · {d.soCham} đã chấm · {d.soDuyet} đã duyệt</option>)}
            </select>
          </div>
        )}
        <div className="the-vai" role="tablist">
          {([["cham", "Chấm · cô Ngọc"], ["doc_lai", "Đọc lại · cô Nguyên"], ["duyet", "Duyệt · cô Trang"]] as [The, string][]).map(([m, t]) =>
            <button key={m} role="tab" aria-selected={the === m} className={the === m ? "dang" : ""} onClick={() => setThe(m)}>{t}</button>)}
        </div>
      </div></section>
      <section className="phan"><div className="khung">
        {!dl || kn.length === 0 ? <p className="nho">Đang tải bài…</p>
          : dl.bai.length === 0 ? <p>Chưa bạn nào nộp bài này.</p>
          : the === "duyet" ? <Duyet dl={dl} kn={kn} coQuyen={vai?.vai === "giang_day" || !!vai?.quan_tri} daLuu={taiBai} />
          : <Cham dl={dl} kn={kn} lan={the} daLuu={taiBai} />}
      </div></section>
    </main>
  );
}

function Cham({ dl, kn, lan, daLuu }: { dl: DuLieuDe; kn: KyNang[]; lan: "cham" | "doc_lai"; daLuu: () => void }) {
  const goiY = useMemo(() => goiYDocLai(dl.bai), [dl.bai]);
  const ds = lan === "cham" ? dl.bai : dl.bai.filter((b) => b.lan.cham);
  const xong = (b: Bai) => !!b.lan[lan];
  const [chon, setChon] = useState<string>(() => (ds.find((b) => !xong(b) && (lan === "cham" || goiY.has(b.baiId))) ?? ds[0])?.baiId ?? "");
  const bai = ds.find((b) => b.baiId === chon);
  if (lan === "doc_lai" && ds.length === 0) return <p>Chưa có bài nào cô Ngọc chấm xong để đọc lại.</p>;
  return (
    <div className="kv-man">
      <nav className="kv-ds" aria-label="Danh sách bài">
        {lan === "doc_lai" && <p className="rat-nho" style={{ margin: "0 0 6px" }}>Gợi ý tuần này: 2 bài có dấu ★</p>}
        {ds.map((b) => (
          <button key={b.baiId} type="button" className={"kv-em" + (b.baiId === chon ? " dang" : "")} aria-current={b.baiId === chon} onClick={() => setChon(b.baiId)}>
            <span>{goiY.has(b.baiId) && lan === "doc_lai" ? "★ " : ""}{b.tenGoi || b.hoTen}</span>
            <span className={"kv-tt" + (xong(b) ? " xong" : "")}>{xong(b) ? (lan === "cham" ? "Đã chấm" : "Đã đọc lại") : "Chờ"}</span>
          </button>))}
      </nav>
      {bai && <TheBai key={bai.baiId + lan} bai={bai} dl={dl} kn={kn} lan={lan} daLuu={() => {
        daLuu(); const sau = ds[ds.findIndex((b) => b.baiId === bai.baiId) + 1]; if (sau && lan === "cham") setChon(sau.baiId);
      }} />}
    </div>
  );
}

function TheBai({ bai, dl, kn, lan, daLuu }: { bai: Bai; dl: DuLieuDe; kn: KyNang[]; lan: "cham" | "doc_lai"; daLuu: () => void }) {
  const cu = bai.lan[lan];
  const cau = dl.cau.find((c) => c.maCau === cu?.maCau) ?? dl.cau[0];
  const deCau = dl.de.noiDung.phan?.flatMap((p) => p.muc ?? []).find((m) => m.id === cau?.maCau)?.cau ?? "";
  const [kieu, setKieu] = useState<Kieu>(cu?.kieu ?? bai.lan.cham?.kieu ?? (/kể tiếp|kết thúc/i.test(deCau) ? "ke_tiep" : "y_kien"));
  const [muc, setMuc] = useState<Record<string, number>>(cu?.muc ?? {});
  const [lacDe, setLacDe] = useState(cu?.lacDe ?? false);
  const [danY, setDanY] = useState(cu?.danY ?? false);
  const [tuSoat, setTuSoat] = useState(cu?.tuSoat ?? false);
  const [tot, setTot] = useState<{ ma: string | null; chu: string }>({ ma: cu?.totMa ?? null, chu: cu?.tot ?? "" });
  const [tiep, setTiep] = useState<{ ma: string | null; chu: string }>({ ma: cu?.tiepMa ?? null, chu: cu?.tiep ?? "" });
  const [ghiChu, setGhiChu] = useState(cu?.ghiChu ?? "");
  const [anh, setAnh] = useState<string[]>([]);
  const [tt, setTt] = useState<{ k: "" | "dang" | "xong" | "loi"; chu?: string }>({ k: "" });
  const nutRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const dsKn = useMemo(() => kn.filter((k) => k.kieu === "chung" || k.kieu === kieu).sort((a, b) => a.thu_tu - b.thu_tu), [kn, kieu]);
  const nhom = [...new Set(dsKn.map((k) => k.nhom))];
  const toiDa = cau?.diem ?? 12;
  const diem = tinhDiem(dsKn, muc, lacDe, toiDa);
  const du = dsKn.every((k) => muc[k.ma] !== undefined);
  const traLoi = cau ? bai.traLoi?.[cau.maCau] : "";
  const anhIds = cau ? bai.anh?.[cau.maCau] ?? [] : [];
  const phut = Math.round((new Date(bai.nop).getTime() - new Date(bai.batDau).getTime()) / 60000);
  // Giờ chỉ đo được khi đề chỉ có bài viết; đề nhiều phần (như Đề đầu vào) thì giờ làm là của cả đề.
  const motPhan = (dl.de.noiDung.phan?.length ?? 1) <= 1;
  const phutDe = motPhan ? dl.de.noiDung.phan?.[0]?.phut : undefined;

  // Câu nhận xét gợi sẵn theo mức vừa chọn; cô bấm chọn câu khác hoặc gõ sửa thì giữ lời của cô.
  const totGoiY = UU_TOT.filter((m) => muc[m] === 2);
  const tiepGoiY = [...UU_TIEN.filter((m) => muc[m] === 1), ...UU_TIEN.filter((m) => muc[m] === 0)];
  const cauKn = (m: string, loai: "tot" | "tiep") => { const k = dsKn.find((x) => x.ma === m); return k ? hoa(loai === "tot" ? k.tot_ban : k.tiep_ban) : ""; };
  useEffect(() => {
    if (!du) return;
    setTot((x) => (x.chu && (!x.ma || cauKn(x.ma, "tot") !== x.chu) ? x : totGoiY[0] ? { ma: totGoiY[0], chu: cauKn(totGoiY[0], "tot") } : x));
    setTiep((x) => (x.chu && (!x.ma || cauKn(x.ma, "tiep") !== x.chu) ? x : tiepGoiY[0] ? { ma: tiepGoiY[0], chu: cauKn(tiepGoiY[0], "tiep") } : x));
  }, [JSON.stringify(muc), kieu]); // eslint-disable-line react-hooks/exhaustive-deps

  const datMuc = (ma: string, m: number) => { setMuc((x) => ({ ...x, [ma]: m })); setTt({ k: "" }); };
  const phim = (e: React.KeyboardEvent, i: number) => {
    const k = dsKn[i];
    if (["1", "2", "3"].includes(e.key)) { e.preventDefault(); datMuc(k.ma, +e.key - 1); nutRef.current[k.ma + (+e.key - 1)]?.focus(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const j = i + (e.key === "ArrowDown" ? 1 : -1); const s = dsKn[j];
      if (s) { e.preventDefault(); nutRef.current[s.ma + (muc[s.ma] ?? 1)]?.focus(); }
    }
  };
  const xemAnh = async () => {
    try { setAnh(await Promise.all(anhIds.map((id) => goi<{ loai: string; duLieu: string }>("ld_co_anh", { p_id: id }).then((a) => `data:${a.loai};base64,${a.duLieu}`)))); }
    catch (e) { setTt({ k: "loi", chu: (e as Error).message }); }
  };
  const luu = async () => {
    if (!du) { setTt({ k: "loi", chu: `Cô chọn mức cho đủ 12 kỹ năng (còn ${dsKn.filter((k) => muc[k.ma] === undefined).length}).` }); return; }
    setTt({ k: "dang" });
    try {
      const kq = await goi<{ lech: number }>("kv_co_ghi", { p_bai: bai.baiId, p_lan: lan, p_ma_cau: cau.maCau, p_kieu: kieu,
        p_muc: Object.fromEntries(dsKn.map((k) => [k.ma, muc[k.ma]])), p_lac_de: lacDe, p_dan_y: danY, p_tu_soat: tuSoat,
        p_tot: tot.chu, p_tiep: tiep.chu, p_ghi_chu: ghiChu, p_tot_ma: tot.ma && cauKn(tot.ma, "tot") === tot.chu ? tot.ma : null,
        p_tiep_ma: tiep.ma && cauKn(tiep.ma, "tiep") === tiep.chu ? tiep.ma : null });
      setTt({ k: "xong", chu: lan === "doc_lai" && kq.lech >= 2 ? `Đã lưu. Hai cô lệch ${kq.lech} kỹ năng: cô Nguyên và cô Ngọc thống nhất, rồi cô Nguyên sửa mức ở đây cho đúng mức đã thống nhất.` : "Đã lưu." });
      daLuu();
    } catch (e) { setTt({ k: "loi", chu: (e as Error).message }); }
  };
  const lechVoiCham = lan === "doc_lai" && cu && bai.lan.cham ? dsKn.filter((k) => bai.lan.cham!.muc?.[k.ma] !== cu.muc?.[k.ma]) : [];

  return (
    <div className="kv-hai">
      <div className="kv-bai">
        <p className="rat-nho" style={{ margin: 0 }}>{bai.hoTen} · nộp {gio(bai.nop)} · {motPhan ? `viết trong ${phut} phút` : `làm cả đề trong ${phut} phút`}{phutDe ? ` (đề cho ${phutDe} phút)` : ""}</p>
        {deCau && <p className="nho" style={{ background: "var(--tim-nen)", borderRadius: "var(--bo-nho)", padding: "8px 12px", whiteSpace: "pre-wrap" }}>{deCau}</p>}
        <div className="kv-doan">{traLoi?.trim() ? traLoi : <span className="rat-nho">Bạn không gõ bài vào khung.</span>}</div>
        {anhIds.length > 0 && (anh.length === 0
          ? <button type="button" className="nut phu" onClick={xemAnh} style={{ marginTop: 8 }}>Xem {anhIds.length} ảnh bài viết tay</button>
          : <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>{anh.map((a, i) => <a key={i} href={a} target="_blank" rel="noreferrer"><img src={a} alt={`Ảnh bài viết ${i + 1} của ${bai.hoTen}`} style={{ maxWidth: "100%", maxHeight: 420, borderRadius: 8, border: "1px solid var(--vien)" }} /></a>)}</div>)}
        {lan === "doc_lai" && !cu && <p className="rat-nho" style={{ marginTop: 10 }}>Cô đọc và chọn mức như chấm lần đầu. Mức của cô Ngọc được che cho tới khi cô lưu.</p>}
        {lechVoiCham.length > 0 && <div className="kv-tong" style={{ marginTop: 10 }}><strong>Hai cô chọn khác nhau ở {lechVoiCham.length} kỹ năng</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{lechVoiCham.map((k) => <li key={k.ma} className="nho">{k.ten}: cô Ngọc {MUC[bai.lan.cham!.muc[k.ma]]}, cô Nguyên {MUC[cu!.muc[k.ma]]}</li>)}</ul></div>}
      </div>
      <div className="kv-kn">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="nho" style={{ fontWeight: 600, color: "var(--chu)" }}>Kiểu đề</span>
          {([["y_kien", "Nêu ý kiến"], ["ke_tiep", "Kể tiếp"]] as [Kieu, string][]).map(([m, t]) =>
            <button key={m} type="button" className={"kv-chip" + (kieu === m ? " dang" : "")} aria-pressed={kieu === m} onClick={() => setKieu(m)}>{t}</button>)}
          <label className="kv-chip"><input type="checkbox" checked={lacDe} onChange={(e) => setLacDe(e.target.checked)} /> Lạc đề</label>
        </div>
        {nhom.map((n) => { const ks = dsKn.filter((k) => k.nhom === n); return (
          <div key={n}>
            <div className="kv-nhom"><span>{n}. {ks[0].ten_nhom}</span><span>{so(ks[0].diem_nhom * toiDa / 12)} điểm</span></div>
            {ks.map((k) => { const i = dsKn.indexOf(k); return (
              <div className="kv-dong" key={k.ma}>
                <div><div className="kv-ten">{k.ten}</div><div className="rat-nho">Đã vững khi: {k.vung}</div></div>
                <div className="kv-ba" role="radiogroup" aria-label={k.ten}>
                  {MUC.map((t, m) => <button key={m} type="button" role="radio" aria-checked={muc[k.ma] === m} tabIndex={(muc[k.ma] ?? 1) === m ? 0 : -1}
                    ref={(el) => { nutRef.current[k.ma + m] = el; }} onKeyDown={(e) => phim(e, i)} onClick={() => datMuc(k.ma, m)}
                    style={muc[k.ma] === m ? { background: MAU[m], color: "#fff", fontWeight: 700 } : undefined}>{t}</button>)}
                </div>
              </div>); })}
          </div>); })}
        <div className="kv-nhom"><span>Thói quen làm bài (không tính điểm)</span></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <label className="kv-chip"><input type="checkbox" checked={danY} onChange={(e) => setDanY(e.target.checked)} /> Có dàn ý</label>
          <label className="kv-chip"><input type="checkbox" checked={tuSoat} onChange={(e) => setTuSoat(e.target.checked)} /> Có dấu tự soát, tự sửa</label>
          {motPhan && <span className="kv-chip" aria-label="Kịp giờ">{phutDe ? (phut <= phutDe ? "Kịp giờ" : `Quá giờ ${phut - phutDe} phút`) : `Viết ${phut} phút`}</span>}
        </div>
        <div className="kv-tong">
          <div>Điểm tự cộng: <strong style={{ fontSize: 22, color: "var(--dat)" }}>{so(diem.theoDe)}</strong> trên {so(toiDa)}{toiDa !== 12 && ` (${so(diem.thang12)} trên 12)`}</div>
          {bai.diemCu && <p className="rat-nho" style={{ margin: "4px 0 0" }}>Câu này cô đã chấm điểm ở Luyện đề. Cô Trang duyệt thì mức kỹ năng lên hồ sơ; điểm đã chấm giữ nguyên.</p>}
          <label className="rat-nho" htmlFor="kv-tot" style={{ display: "block", marginTop: 8 }}>Điều bạn làm tốt</label>
          <select className="o-nhap" style={{ padding: "6px 10px" }} aria-label="Chọn câu làm tốt" value={tot.ma ?? ""} onChange={(e) => setTot({ ma: e.target.value || null, chu: e.target.value ? cauKn(e.target.value, "tot") : tot.chu })}>
            <option value="">Cô tự gõ</option>{totGoiY.map((m) => <option key={m} value={m}>{cauKn(m, "tot")}</option>)}
          </select>
          <textarea id="kv-tot" className="o-nhap" rows={2} value={tot.chu} onChange={(e) => setTot({ ma: tot.ma, chu: e.target.value })} style={{ marginTop: 4, padding: "6px 10px" }} />
          <label className="rat-nho" htmlFor="kv-tiep" style={{ display: "block", marginTop: 8 }}>Việc bạn làm tiếp</label>
          <select className="o-nhap" style={{ padding: "6px 10px" }} aria-label="Chọn câu làm tiếp" value={tiep.ma ?? ""} onChange={(e) => setTiep({ ma: e.target.value || null, chu: e.target.value ? cauKn(e.target.value, "tiep") : tiep.chu })}>
            <option value="">Cô tự gõ</option>{tiepGoiY.map((m) => <option key={m} value={m}>{cauKn(m, "tiep")}</option>)}
          </select>
          <textarea id="kv-tiep" className="o-nhap" rows={2} value={tiep.chu} onChange={(e) => setTiep({ ma: tiep.ma, chu: e.target.value })} style={{ marginTop: 4, padding: "6px 10px" }} />
          <label className="rat-nho" htmlFor="kv-ghi-chu" style={{ display: "block", marginTop: 8 }}>Ghi chú giữa các cô (con và ba mẹ không thấy)</label>
          <textarea id="kv-ghi-chu" className="o-nhap" rows={1} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} style={{ padding: "6px 10px" }} />
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
          <button className="nut" type="button" onClick={luu} disabled={tt.k === "dang"}>{tt.k === "dang" ? "Đang lưu…" : lan === "cham" ? "Lưu, sang bạn kế" : "Lưu lần đọc lại"}</button>
          {tt.k === "xong" && <span className="nho" role="status">{tt.chu}</span>}
          {tt.k === "loi" && <span role="alert" style={{ color: "var(--tt-on)", fontSize: 14 }}>{tt.chu}</span>}
          {cu && tt.k === "" && <span className="rat-nho">Đã lưu lúc {gio(cu.luc)}</span>}
        </div>
      </div>
    </div>
  );
}

function Duyet({ dl, kn, coQuyen, daLuu }: { dl: DuLieuDe; kn: KyNang[]; coQuyen: boolean; daLuu: () => void }) {
  const [chon, setChon] = useState<Set<string>>(new Set());
  const [tt, setTt] = useState("");
  const chot = (b: Bai) => b.lan.doc_lai ?? b.lan.cham;
  const choDuyet = dl.bai.filter((b) => chot(b) && !b.duyetLuc);
  const duyet = async (ids: string[], co: boolean) => {
    setTt("Đang lưu…");
    try { const kq = await goi<{ so: number }>("kv_co_duyet", { p_bai: ids, p_co: co }); setTt(co ? `Đã duyệt ${kq.so} bài. Cô Ngọc chép tin gửi ba mẹ được rồi.` : "Đã bỏ duyệt."); setChon(new Set()); daLuu(); }
    catch (e) { setTt((e as Error).message); }
  };
  return (
    <div>
      <p className="nho">Cô đọc lời nhận xét của cả lớp, rồi duyệt. Bài đã duyệt mới có điểm và hiện trên hồ sơ của con. Cô Ngọc hoặc cô Nguyên sửa mức, nhận xét hay lạc đề sau khi duyệt thì bài cần duyệt lại.</p>
      <div className="bang-bao"><table>
        <thead><tr><th>Bạn</th><th>Điểm</th><th>Đã vững</th><th>Nhận xét</th><th>Trạng thái</th></tr></thead>
        <tbody>{dl.bai.map((b) => { const c = chot(b); const ds = kn.filter((k) => k.kieu === "chung" || k.kieu === c?.kieu);
          const lech = b.lan.cham && b.lan.doc_lai ? ds.filter((k) => b.lan.cham!.muc[k.ma] !== b.lan.doc_lai!.muc[k.ma]).length : 0;
          const toi = dl.cau.find((x) => x.maCau === c?.maCau)?.diem ?? 12;
          return (
          <tr key={b.baiId}>
            <td>{coQuyen && c && !b.duyetLuc && <input type="checkbox" aria-label={`Chọn bài của ${b.hoTen}`} checked={chon.has(b.baiId)} onChange={(e) => { const s = new Set(chon); if (e.target.checked) s.add(b.baiId); else s.delete(b.baiId); setChon(s); }} style={{ marginRight: 8 }} />}<strong>{b.tenGoi || b.hoTen}</strong></td>
            <td>{c ? (b.diemCu ? "Giữ điểm đã chấm ở Luyện đề" : `${so(tinhDiem(ds, c.muc, c.lacDe, toi).theoDe)} trên ${so(toi)}`) : "–"}</td>
            <td>{c ? `${ds.filter((k) => c.muc[k.ma] === 2).length} trên 12` : "–"}</td>
            <td className="nho">{c ? <>{c.tot}<br />{c.tiep}</> : "Chưa chấm"}</td>
            <td className="nho">{!c ? "Chờ cô Ngọc" : b.duyetLuc ? <>Đã duyệt {gio(b.duyetLuc)}{coQuyen && <> · <button type="button" className="nut-bang" onClick={() => duyet([b.baiId], false)}>Bỏ duyệt</button></>}</> : lech >= 2 ? `Hai cô lệch ${lech} kỹ năng` : b.lan.doc_lai ? "Đã đọc lại, chờ duyệt" : "Chờ duyệt"}</td>
          </tr>); })}</tbody>
      </table></div>
      {coQuyen && <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
        <button type="button" className="nut" disabled={chon.size === 0} onClick={() => duyet([...chon], true)}>Duyệt {chon.size || ""} bài đã chọn</button>
        <button type="button" className="nut phu" disabled={choDuyet.length === 0} onClick={() => setChon(new Set(choDuyet.map((b) => b.baiId)))}>Chọn cả {choDuyet.length} bài chờ duyệt</button>
        {tt && <span className="nho" role="status">{tt}</span>}
      </div>}
      {!coQuyen && <p className="rat-nho" style={{ marginTop: 10 }}>Chỉ cô Trang bấm duyệt được.</p>}
    </div>
  );
}
