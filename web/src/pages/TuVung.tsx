// Khay câu Từ vựng của cô Nguyên (kế hoạch 17 LUYEN TU VUNG mục 8, cô Trang duyệt 10/12/2026).
// Câu các bạn tự viết xếp theo từ; ba nút Đúng rồi / Gần đúng / Chưa đúng; lời nhắn soạn sẵn lấy từ thẻ cách dùng (loiHayGap);
// chấm xong gửi một lần. Câu có chữ cần xem nằm riêng ở đầu khay. Không AI chấm (cô 10/12).
// Dữ liệu đi qua tv_co_khay và tv_co_cham; hai hàm tự kiểm thư đăng nhập trong bảng nhân sự.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { homNayVN, ngayVN, tuanTheoNgay } from "../lib/hoSo";
import { sb } from "../lib/supabase";

type Goc = { cau: string; danhGia: string | null; loiNhan: string | null } | null;
type Cau = { id: string; tuId: string; tuan: number | null; loai: string; de: string | null; cau: string; tuKiem: string[] | null; hoi: string | null;
  canXem: boolean; guiLuc: string; hoTen: string; tenGoi: string | null; maHs: string; goc: Goc };
type DaCham = { id: string; tuId: string; cau: string; hoTen: string; maHs: string; danhGia: string; maLoi: string | null; loiNhan: string | null; cauHay: boolean; chamLuc: string; docLuc?: string | null };
type Khay = { cho: Cau[]; daCham: DaCham[]; vuong: { tuId: string; maLoi: string; soBan: number }[]; tuanNay: { conCho: number; daTraLoi: number } };
type Loi = { ma: string; nhan: string; loi: string; goiY: string; viDu: string };
type Muc = { id: string; tu: string; nghia: string; tuLoai: string; cumTu?: { cum: string; nghia: string; viDu: string }[]; hoTu?: { tu: string; viDu: string }[];
  loiHayGap?: Loi[]; gap?: { cau: string[] } };
type DanhGia = "dung" | "gan" | "chua";
type Nhap = { danhGia: DanhGia; maLoi: string | null; loiNhan: string; viDu: string; cauHay: boolean };

const KHOA_NHAP = "tv-khay-nhap";
const NHAN: Record<DanhGia, string> = { dung: "Đúng rồi", gan: "Gần đúng", chua: "Chưa đúng" };
const TU_KIEM: Record<string, string> = { nghia: "nghĩa như trong bài", cum: "cụm từ như câu ví dụ", chia: "động từ đã chia" };
const bo = (s: string) => (s || "").replace(/\[\[([\s\S]+?)\]\]/g, "$1");
const gio = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "–");

async function goi<T>(ham: string, thamSo?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb.rpc(ham, thamSo);
  if (error) throw new Error(/permission denied|nhân sự|đăng nhập/i.test(error.message) ? "Khay câu Từ vựng dành cho các cô. Cô đăng nhập bằng thư của mình nhé." : error.message);
  return data as T;
}

// Thẻ cách dùng của các từ: đọc tệp tuần đã đăng ở /tu-vung/du-lieu/ (cùng trang web)
function useTheTu() {
  const [muc, setMuc] = useState<Record<string, Muc>>({});
  useEffect(() => {
    let huy = false;
    fetch("/tu-vung/du-lieu/danh-sach.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { tuan: [] }))
      .then((ds: { tuan: number[] }) => Promise.all((ds.tuan || []).map((n) => fetch(`/tu-vung/du-lieu/tuan-${String(n).padStart(2, "0")}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null))))
      .then((tuan) => {
        if (huy) return;
        const m: Record<string, Muc> = {};
        tuan.forEach((t) => (t?.muc || []).forEach((x: Muc) => { m[x.id] = x; }));
        setMuc(m);
      }).catch(() => {});
    return () => { huy = true; };
  }, []);
  return muc;
}

function macDinh(danhGia: DanhGia, m: Muc | undefined, loi?: Loi): Nhap {
  const tu = m?.tu || "từ này";
  if (danhGia === "dung") return { danhGia, maLoi: null, cauHay: false, loiNhan: `Câu của bạn dùng “${tu}” đúng rồi. Cô khen bạn!`, viDu: bo((m?.cumTu || [])[1]?.viDu || (m?.cumTu || [])[0]?.viDu || "") };
  if (loi) return { danhGia, maLoi: loi.ma, cauHay: false, loiNhan: loi.goiY, viDu: loi.viDu };
  return { danhGia, maLoi: null, cauHay: false, loiNhan: danhGia === "gan" ? `Câu gần đúng rồi! Bạn đọc lại câu ví dụ của “${tu}” rồi viết lại nhé.` : `Mình cùng thử lại nhé: bạn mở thẻ từ “${tu}”, đọc câu ví dụ rồi viết lại.`, viDu: bo((m?.gap?.cau || []).find((c) => /\[\[/.test(c)) || "") };
}

function DongCau({ c, m, nhap, datNhap }: { c: Cau; m: Muc | undefined; nhap: Nhap | undefined; datNhap: (n: Nhap | undefined) => void }) {
  const loi = m?.loiHayGap || [];
  return (
    <div style={{ borderTop: "1px solid var(--vien, #eee)", padding: "14px 0" }}>
      <div className="rat-nho" style={{ marginBottom: 4 }}>
        <b>{c.tenGoi || c.hoTen}</b> · {c.maHs} · gửi {gio(c.guiLuc)}{c.loai === "viet-lai" ? " · viết lại sau thư của cô" : c.loai === "dung-cau" ? " · dựng câu từ chữ gợi ý" : ""}
      </div>
      {c.de && <div className="rat-nho" style={{ marginBottom: 4 }}>Đề: {c.de}</div>}
      {c.goc && <div className="rat-nho" style={{ marginBottom: 4 }}>Câu trước: “{c.goc.cau}” · cô nhắn: {c.goc.loiNhan || "–"}</div>}
      <p style={{ fontSize: 18, margin: "4px 0 6px", lineHeight: 1.5 }}>{c.cau}</p>
      {c.hoi && <p className="nho" style={{ margin: "0 0 6px", background: "var(--kem, #fff6df)", padding: "6px 10px", borderRadius: 8 }}>Bạn hỏi cô: “{c.hoi}”</p>}
      {c.tuKiem && c.tuKiem.length > 0 && <div className="rat-nho" style={{ marginBottom: 6 }}>Bạn đã tự kiểm tra: {c.tuKiem.map((k) => TU_KIEM[k] || k).join(" · ")}</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(["dung", "gan", "chua"] as DanhGia[]).map((d) => (
          <button key={d} type="button" className={nhap?.danhGia === d ? "nut" : "nut phu"} aria-pressed={nhap?.danhGia === d}
            style={{ padding: "8px 14px", fontSize: 15 }} onClick={() => datNhap(nhap?.danhGia === d ? undefined : macDinh(d, m))}>{NHAN[d]}</button>
        ))}
      </div>
      {nhap && (
        <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
          {nhap.danhGia !== "dung" && loi.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <span className="rat-nho">Lỗi hay gặp:</span>
              {loi.map((l) => (
                <button key={l.ma} type="button" className={nhap.maLoi === l.ma ? "nut" : "nut phu"} style={{ padding: "0 12px", minHeight: 44, fontSize: 14 }}
                  onClick={() => datNhap(nhap.maLoi === l.ma ? macDinh(nhap.danhGia, m) : macDinh(nhap.danhGia, m, l))} title={l.loi}>{l.nhan}</button>
              ))}
            </div>
          )}
          <label className="rat-nho" htmlFor={`ln-${c.id}`}>Lời nhắn của cô (bạn đọc ở đầu buổi sau)</label>
          <textarea id={`ln-${c.id}`} className="o-nhap" rows={2} maxLength={800} value={nhap.loiNhan} onChange={(e) => datNhap({ ...nhap, loiNhan: e.target.value })} style={{ padding: "8px 10px", resize: "vertical" }} />
          <label className="rat-nho" htmlFor={`vd-${c.id}`}>Câu ví dụ Kiên mách (trong bài bạn vừa học; để trống nếu không cần)</label>
          <input id={`vd-${c.id}`} className="o-nhap" value={nhap.viDu} onChange={(e) => datNhap({ ...nhap, viDu: e.target.value })} style={{ padding: "8px 10px" }} />
          {nhap.danhGia === "dung" && (
            <label className="nho" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={nhap.cauHay} onChange={(e) => datNhap({ ...nhap, cauHay: e.target.checked })} /> Câu hay, đưa lên slide cho cả lớp xem
            </label>
          )}
        </div>
      )}
    </div>
  );
}

// Nút cho các cô: mở trang Từ vựng bằng tài khoản xem trước "Cô Trang (thử)", chọn được ngày (bản chạy thử trước 14/12)
function NutXemTuVung() {
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const mo = async () => {
    setLoi(null); setDang(true);
    const w = window.open("", "_blank");
    try {
      const ma = await goi<string>("ld_co_xem_nhu_hs");
      const dich = `/tu-vung/?ma=${encodeURIComponent(ma)}&ngay=2026-12-14`;
      if (w) { w.opener = null; w.location.href = dich; } else location.href = dich;
    } catch (e) { w?.close(); setLoi((e as Error).message); }
    finally { setDang(false); }
  };
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" className="nut phu" onClick={mo} disabled={dang}>{dang ? "Đang mở…" : "Học thử Từ vựng như học sinh"}</button>
      <span className="rat-nho" style={{ marginLeft: 10 }}>Tài khoản “Cô Trang (thử)”, chọn được ngày học; không vào hồ sơ của bạn nào.</span>
      {loi && <p role="alert" className="nho" style={{ margin: "6px 0 0" }}>{loi}</p>}
    </div>
  );
}

// Bảng từng bạn (cô Trang 19/12/2026): mỗi học sinh thật một hàng, đọc từ tv_co_bang (chỉ đọc).
// Từ của tuần lấy từ mục lục đã đăng: {tu: {mã: [chữ, nghĩa, tuần, nhóm]}}.
type BanTu = { maHs: string; hoTen: string; tenGoi: string | null; tu: string[]; ngayGanNhat: string | null; cauCho: number };
function BangTungBan({ lan }: { lan: number }) {
  const [ban, setBan] = useState<BanTu[] | null>(null);
  const [mucLuc, setMucLuc] = useState<Record<string, [string, string, number, string]> | null>(null);
  const [loi, setLoi] = useState(false);
  useEffect(() => { goi<{ ban: BanTu[] }>("tv_co_bang").then((r) => { setBan(r.ban); setLoi(false); }).catch(() => setLoi(true)); }, [lan]);
  useEffect(() => { fetch("/tu-vung/du-lieu/muc-luc.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((m) => setMucLuc(m.tu)).catch(() => setLoi(true)); }, []);
  const { tuan, tuTuan } = useMemo(() => {
    // Tuần đang học theo lịch; tuần chưa đăng từ thì lấy tuần mới nhất đã đăng trước đó.
    const ds = Object.entries(mucLuc ?? {}), nay = Math.max(1, tuanTheoNgay(homNayVN()));
    const t = Math.max(0, ...ds.map(([, m]) => m[2]).filter((n) => n <= nay));
    return { tuan: t, tuTuan: new Set(ds.filter(([, m]) => m[2] === t).map(([id]) => id)) };
  }, [mucLuc]);
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Từng bạn học tới đâu</h2>{tuan > 0 && <span className="nguon">Tuần {tuan} có {tuTuan.size} từ</span>}</div>
      {loi ? <p>Chưa tải được bảng từng bạn. Cô tải lại trang sau ít phút; khay chấm câu bên dưới vẫn dùng được.</p>
        : !ban || !mucLuc ? <p>Đang tải bảng từng bạn…</p>
        : ban.length === 0 ? <p>Lớp chưa có học sinh nào đang học.</p>
        : <div className="bang-bao"><table>
          <thead><tr>{["Học sinh", "Từ đã học", "Học gần nhất", "Câu chờ chấm"].map((t, i) => <th key={t} className={i === 3 ? "so" : ""} style={{ whiteSpace: "normal" }}>{t}</th>)}</tr></thead>
          <tbody>{ban.map((b) => (
            <tr key={b.maHs}>
              <td><strong>{b.hoTen}</strong></td>
              {b.tu.length === 0 && !b.ngayGanNhat ? <td colSpan={2}>chưa bắt đầu</td>
                : <><td>{b.tu.filter((id) => tuTuan.has(id)).length} trên {tuTuan.size} từ</td><td>{b.ngayGanNhat ? ngayVN(b.ngayGanNhat).slice(0, 5) : "–"}</td></>}
              <td className="so">{b.cauCho}</td>
            </tr>
          ))}</tbody>
        </table></div>}
    </div></section>
  );
}

export default function TuVung() {
  const [lan, setLan] = useState(0); // tăng sau mỗi lần gửi, để bảng từng bạn đếm lại câu chờ
  const [khay, setKhay] = useState<Khay | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [nhap, setNhap] = useState<Record<string, Nhap>>(() => { try { return JSON.parse(localStorage.getItem(KHOA_NHAP) || "{}"); } catch { return {}; } });
  const [dangGui, setDangGui] = useState(false);
  const [tin, setTin] = useState<string | null>(null);
  const [xemDaCham, setXemDaCham] = useState(false);
  const muc = useTheTu();
  const tai = useCallback(() => { goi<Khay>("tv_co_khay").then(setKhay).catch((e) => setLoi(e.message)); }, []);
  useEffect(tai, [tai]);
  useEffect(() => { try { localStorage.setItem(KHOA_NHAP, JSON.stringify(nhap)); } catch { /* bỏ qua */ } }, [nhap]);

  const nhom = useMemo(() => {
    const g = new Map<string, Cau[]>();
    (khay?.cho || []).filter((c) => !c.canXem).forEach((c) => { g.set(c.tuId, [...(g.get(c.tuId) || []), c]); });
    return [...g.entries()];
  }, [khay]);
  const canXem = (khay?.cho || []).filter((c) => c.canXem);
  const conTrong = new Set((khay?.cho || []).map((c) => c.id));
  const daChon = Object.keys(nhap).filter((id) => conTrong.has(id));
  const datNhap = (id: string) => (n: Nhap | undefined) => setNhap((cu) => { const m = { ...cu }; if (n) m[id] = n; else delete m[id]; return m; });

  const gui = async () => {
    if (!daChon.length) return;
    setDangGui(true); setTin(null);
    try {
      const cac = daChon.map((id) => ({ id, danhGia: nhap[id].danhGia, maLoi: nhap[id].maLoi, loiNhan: nhap[id].loiNhan.trim(), viDu: nhap[id].viDu.trim() || null, cauHay: nhap[id].cauHay }));
      const kq = await goi<{ soCau: number }>("tv_co_cham", { p_cac: cac });
      setNhap((cu) => { const m = { ...cu }; daChon.forEach((id) => delete m[id]); return m; });
      setTin(`Đã gửi ${kq.soCau} câu. Các bạn đọc thư của cô ở đầu buổi học sau.`);
      tai(); setLan((n) => n + 1);
    } catch (e) { setTin((e as Error).message); }
    setDangGui(false);
  };

  if (loi) return (
    <main><div className="khung" style={{ padding: "48px 20px" }}>
      <h1 style={{ fontSize: 28 }}>Khay câu Từ vựng</h1>
      <p>{loi}</p>
      <p className="nho"><Link to="/dang-nhap">Đăng nhập</Link> · <Link to="/nhan-su">Bàn làm việc của cô</Link></p>
    </div></main>
  );
  if (!khay) return <div className="dang-tai">Đang mở khay câu…</div>;
  const tenTu = (id: string) => muc[id]?.tu || id;
  const tieuDeTu = (id: string) => {
    const m = muc[id];
    return (
      <div style={{ marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 22 }}>{tenTu(id)} <span className="nho" style={{ fontWeight: 400 }}>{m ? `${m.tuLoai} · ${m.nghia}` : ""}</span></h2>
        {m?.cumTu && m.cumTu.length > 0 && <div className="rat-nho">Cụm hay đi cùng: {m.cumTu.map((c) => c.cum).join(" · ")}</div>}
      </div>
    );
  };
  return (
    <main style={{ paddingBottom: 90 }}>
      <section className="ho-so-dau"><div className="khung">
        <p className="nho" style={{ margin: 0 }}><Link to="/nhan-su">Bàn làm việc của cô</Link></p>
        <h1 style={{ marginBottom: 4 }}>Khay câu Từ vựng</h1>
        <p className="nho" style={{ margin: 0 }}>Câu các bạn tự viết, xếp theo từ. Cô bấm Đúng rồi, Gần đúng hay Chưa đúng; lời nhắn soạn sẵn từ thẻ cách dùng, cô sửa nếu cần, rồi gửi một lần. Chỉ các cô đọc được những câu này.</p>
        <div className="chi-so">
          <div className="o"><div className="ten">Câu chờ cô</div><div className="gt">{khay.cho.length}</div></div>
          <div className="o"><div className="ten">Cần cô xem trước</div><div className="gt">{canXem.length}</div></div>
          <div className="o"><div className="ten">Tuần này đã trả lời</div><div className="gt">{khay.tuanNay.daTraLoi}</div></div>
        </div>
        <NutXemTuVung />
      </div></section>

      <BangTungBan lan={lan} />

      {canXem.length > 0 && (
        <section className="phan"><div className="khung">
          <div className="the" style={{ padding: 18, borderColor: "var(--cat, #D2A06C)" }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Cần cô xem trước</h2>
            <p className="rat-nho" style={{ margin: "4px 0 0" }}>Câu có tên riêng, số, địa chỉ thư hoặc chữ cần cô đọc kỹ trước khi trả lời.</p>
            {canXem.map((c) => <div key={c.id}><div className="rat-nho" style={{ marginTop: 10 }}>Từ: <b>{tenTu(c.tuId)}</b></div><DongCau c={c} m={muc[c.tuId]} nhap={nhap[c.id]} datNhap={datNhap(c.id)} /></div>)}
          </div>
        </div></section>
      )}

      <section className="phan"><div className="khung" style={{ display: "grid", gap: 16 }}>
        {nhom.length === 0 && canXem.length === 0 && <div className="the" style={{ padding: 18 }}><p style={{ margin: 0 }}>Khay đang trống. Ong Vàng sẽ mang câu mới đến khi các bạn gửi.</p></div>}
        {nhom.map(([id, ds]) => (
          <div key={id} className="the" style={{ padding: 18 }}>
            {tieuDeTu(id)}
            <div className="rat-nho">{ds.length} câu{ds.some((c) => c.hoi) ? ` · ${ds.filter((c) => c.hoi).length} câu có câu hỏi` : ""}</div>
            {ds.map((c) => <DongCau key={c.id} c={c} m={muc[c.tuId]} nhap={nhap[c.id]} datNhap={datNhap(c.id)} />)}
          </div>
        ))}

        {khay.vuong.length > 0 && (
          <div className="the" style={{ padding: 18 }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Cả lớp còn vướng (4 tuần gần nhất)</h2>
            <p className="rat-nho" style={{ margin: "4px 0 8px" }}>Lỗi nhiều bạn cùng gặp: cô Trang đưa lên slide buổi học.</p>
            {khay.vuong.map((v) => {
              const l = (muc[v.tuId]?.loiHayGap || []).find((x) => x.ma === v.maLoi);
              return <div key={v.tuId + v.maLoi} className="nho" style={{ padding: "4px 0" }}><b>{tenTu(v.tuId)}</b> · {l ? l.nhan : v.maLoi || "chưa ghi lỗi"} · {v.soBan} bạn</div>;
            })}
          </div>
        )}

        <div className="the" style={{ padding: 18 }}>
          <button type="button" className="nut phu" onClick={() => setXemDaCham(!xemDaCham)}>{xemDaCham ? "Thu gọn" : `Câu đã trả lời trong 14 ngày (${khay.daCham.length})`}</button>
          {xemDaCham && khay.daCham.map((c) => (
            <div key={c.id} style={{ borderTop: "1px solid var(--vien, #eee)", padding: "10px 0" }}>
              <div className="rat-nho"><b>{c.hoTen}</b> · {c.maHs} · {tenTu(c.tuId)} · {NHAN[c.danhGia as DanhGia] || c.danhGia} · {gio(c.chamLuc)}{c.cauHay ? " · câu hay" : ""}{c.docLuc ? " · bạn đã đọc thư" : ""}</div>
              <div>{c.cau}</div>
              {c.loiNhan && <div className="rat-nho">Cô nhắn: {c.loiNhan}</div>}
            </div>
          ))}
        </div>
      </div></section>

      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, background: "var(--nen, #fff)", borderTop: "1px solid var(--vien, #eee)", padding: "12px 20px", zIndex: 20 }}>
        <div className="khung" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="nut" disabled={!daChon.length || dangGui} onClick={gui}>{dangGui ? "Đang gửi…" : daChon.length ? `Gửi ${daChon.length} câu đã chấm` : "Chưa chấm câu nào"}</button>
          <span className="nho" role="status">{tin || (daChon.length ? "Bản chấm được giữ ở trình duyệt này cho tới khi cô gửi." : "")}</span>
        </div>
      </div>
    </main>
  );
}
