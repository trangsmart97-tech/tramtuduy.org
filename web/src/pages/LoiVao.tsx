// Lối vào ba nhóm (cô Trang duyệt 09/12/2026, Đề xuất 3). Bản mô phỏng: 11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/15 THU KHACH LAN DAU 09-12/mo-phong-loi-vao-ba-nhom/
//  #/may-nay   "Máy này là máy nào": mở từ thư mời (?moi=) hoặc sau khi đăng nhập bằng link.
//  #/da-nho    máy học đã nhớ bạn (Kiên chào, nút Vào phòng học).
//  #/ghep      máy của con quét mã QR ở trang ba mẹ (?ma=, hạn 10 phút, một lần).
//  TrangBaMe   trang của ba mẹ (#/tai-khoan khi là phụ huynh): mã QR, hồ sơ, máy học + Gỡ, mật khẩu tuỳ chọn.
//  GiaDinhLop  Bàn làm việc → Gia đình và thư mời (#/nhan-su/gia-dinh).
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import qrcode from "qrcode-generator";
import { sb } from "../lib/supabase";
import { useNguoiDung } from "../lib/nguoiDung";
import { datLoaiMay, docLoaiMay, docMaHoc, docTen, ghiMaHoc, goiLoiVao } from "../lib/loaiMay";
import "../loi-vao.css";

export const ZALO = "https://zalo.me/0703091449";
const tenCuoi = (hoTen: string) => hoTen.trim().split(/\s+/).pop() || hoTen;

const LOI_MOI: Record<string, string> = {
  da_dung: "Nút trong thư đã được dùng cho máy con học và máy của ba mẹ rồi.",
  da_thay: "Trạm đã gửi ba mẹ một link mới hơn. Ba mẹ dùng link trong thư hoặc tin nhắn mới nhất nhé.",
  het_han: "Nút này đã quá 7 ngày.",
  khong_co: "Link chưa đúng. Ba mẹ mở lại thư của Trạm và bấm nút trong thư.",
};

function HinhMayHoc() {
  return <svg viewBox="0 0 56 56" aria-hidden="true"><rect x="9" y="4" width="38" height="48" rx="5" fill="#F3DDBE" stroke="#2b2045" strokeWidth="2.5" /><circle cx="28" cy="46" r="2" fill="#2b2045" /></svg>;
}
function HinhMayBaMe() {
  return <svg viewBox="0 0 56 56" aria-hidden="true"><rect x="16" y="4" width="24" height="48" rx="5" fill="#eef7f1" stroke="#2b2045" strokeWidth="2.5" /><rect x="24" y="8" width="8" height="2" rx="1" fill="#2b2045" /></svg>;
}

function CanGiup() {
  return <p className="lv-phu">Cần giúp, ba mẹ <a href={ZALO} rel="noopener">nhắn Zalo cô Trang →</a></p>;
}

// ===== Máy này là máy nào =====
export function MayNay() {
  const { sanSang, email, vai, con } = useNguoiDung();
  const loc = useLocation();
  const nav = useNavigate();
  const q = new URLSearchParams(loc.search);
  const moi = /^[0-9a-f]{64}$/.test(q.get("moi") || "") ? q.get("moi")! : "";
  const doi = q.get("doi") === "1";
  const [ten, setTen] = useState("");
  const [tt, setTt] = useState<"dang-tai" | "chon" | "dang-lam" | "loi">("dang-tai");
  const [loi, setLoi] = useState("");
  const [diToi, setDiToi] = useState("");
  const [con2, setCon2] = useState({ hoc: true, bame: true });   // link mời: loại máy nào còn dùng được

  useEffect(() => {
    if (moi) {
      sb.rpc("tk_moi_xem", { p_moi: moi }).then(({ data, error }) => {
        if (error || !data?.ok) { setTt("loi"); setLoi(LOI_MOI[data?.loi] ?? "Chưa mở được link. Ba mẹ thử lại sau ít phút nhé."); }
        else { setTen(data.tenGoi); setCon2({ hoc: data.conHoc !== false, bame: data.conBaMe !== false }); setTt("chon"); }
      });
      return;
    }
    if (!sanSang) return;
    if (!email) { setDiToi("/dang-nhap"); return; }
    if (vai) { datLoaiMay("co"); setDiToi("/tai-khoan"); return; }
    if (con.length === 0) { setDiToi("/tai-khoan"); return; }
    if (docLoaiMay() === "bame" && !doi) { setDiToi("/tai-khoan"); return; }
    setTen(con.length === 1 ? tenCuoi(con[0].ho_ten) : ""); setTt("chon");
  }, [moi, sanSang, email, vai, con, doi]);

  if (diToi) return <Navigate to={diToi} replace />;
  const tenBan = ten ? `bạn ${ten}` : "con";

  const chonHoc = async () => {
    setTt("dang-lam");
    let ma = "", tenGoi = ten;
    if (moi) {
      const { data, error } = await sb.rpc("tk_moi_dung_hoc", { p_moi: moi });
      if (error || !data?.ok) { setTt("loi"); setLoi(LOI_MOI[data?.loi] ?? "Chưa nhận được máy. Ba mẹ thử lại sau ít phút nhé."); return; }
      ma = data.ma; tenGoi = data.tenGoi;
    } else {
      const { data } = await sb.rpc("tk_ma_con");
      const c = Array.isArray(data) ? data.find((x: { ma: string | null }) => x.ma) : null;
      if (!c) { setTt("loi"); setLoi("Trạm chưa tìm thấy mã của con. Ba mẹ nhắn cô Trang giúp nhé."); return; }
      ma = c.ma; tenGoi = c.tenGoi || tenCuoi(c.hoTen);
    }
    ghiMaHoc(ma);
    datLoaiMay("hoc", tenGoi);
    // Máy học không giữ phiên của ba mẹ (con không mở được trang của ba mẹ trên máy này)
    if (email) await sb.auth.signOut({ scope: "local" });
    nav("/da-nho", { replace: true });
  };

  const chonBaMe = async () => {
    setTt("dang-lam");
    if (moi) {
      const r = await goiLoiVao({ viec: "bame", moi });
      if (!r.ok || typeof r.tokenHash !== "string") {
        setTt("loi");
        setLoi(LOI_MOI[r.loi ?? ""] ?? "Chưa vào được. Ba mẹ thử lại sau ít phút, hoặc bấm Đăng nhập và gõ email để nhận link mới.");
        return;
      }
      const { error } = await sb.auth.verifyOtp({ token_hash: r.tokenHash, type: "magiclink" });
      if (error) { setTt("loi"); setLoi("Chưa vào được. Ba mẹ bấm Đăng nhập, gõ email để nhận link mới nhé."); return; }
      datLoaiMay("bame", String(r.tenGoi ?? ten));
    } else {
      datLoaiMay("bame", ten);
    }
    nav("/tai-khoan", { replace: true });
  };

  return (
    <main className="lv"><div className="the">
      {tt === "dang-tai" && <p className="nho">Đang mở…</p>}
      {tt === "loi" && <>
        <h1>Chưa mở được</h1>
        <p className="lv-loi" role="alert">{loi}</p>
        <p className="nho" style={{ marginTop: 12 }}>Ba mẹ vào lại bằng Đăng nhập: gõ email đã báo khi ghi danh, bấm “Gửi link vào email”.</p>
        <Link className="lv-nut" to="/dang-nhap">Đăng nhập</Link>
        <CanGiup />
      </>}
      {(tt === "chon" || tt === "dang-lam") && <>
        <p className="lv-mo">Một câu hỏi, chỉ một lần</p>
        <h1>Chào ba mẹ {tenBan}</h1>
        <p className="nho">Máy ba mẹ đang cầm là máy nào?</p>
        <div className="lv-chon">
          <button type="button" onClick={chonHoc} disabled={tt === "dang-lam" || !con2.hoc}><HinhMayHoc />
            <div><b>Máy con dùng để học</b><span>{con2.hoc ? `iPad hoặc máy tính ${tenBan} làm bài, kể cả máy tính ba mẹ dùng chung. Từ nay mở tramtuduy.org là vào thẳng phòng học.`
              : "Nút trong thư đã mở phòng học trên một máy của con. Máy khác: quét mã ở trang của ba mẹ."}</span></div></button>
          <button type="button" onClick={chonBaMe} disabled={tt === "dang-lam" || !con2.bame}><HinhMayBaMe />
            <div><b>Chỉ để ba mẹ xem</b><span>{con2.bame ? `Điện thoại của ba mẹ, để xem ${tenBan} học thế nào. Không tính vào hai máy học của ${ten ? "bạn" : "con"}.`
              : "Nút trong thư đã dùng cho một máy của ba mẹ. Máy khác: bấm Đăng nhập, gõ email."}</span></div></button>
        </div>
        <p className="lv-phu">{tt === "dang-lam" ? "Đang ghi nhớ máy này…" : "Chọn nhầm cũng không sao: đổi lại được ở trang của ba mẹ."}</p>
      </>}
    </div></main>
  );
}

// ===== Máy học đã nhớ bạn =====
export function DaNho() {
  const ma = docMaHoc();
  const ten = docTen();
  useEffect(() => {
    // iPad: biểu tượng "Thêm vào MH chính" có bộ nhớ riêng với Safari, nên địa chỉ trang mang sẵn mã (trang tự nhớ lại khi mở).
    if (ma) history.replaceState(null, "", `/?ma=${ma}&may=hoc#/da-nho`);
  }, [ma]);
  if (!ma) return <Navigate to="/dang-nhap" replace />;
  return (
    <main className="lv lv--rong" style={{ maxWidth: 620 }}><div className="the">
      <div className="lv-kien"><img src="/trang-chu/hinh/kien-vay-tay.webp" alt="" width="170" height="220" />
        <div><h1 style={{ fontSize: 36 }}>Chào {ten || "bạn"}!</h1>
          <p style={{ fontSize: 19, margin: "6px 0 0" }}>Máy này đã nhớ bạn. Từ nay mở tramtuduy.org là vào thẳng phòng học, không phải gõ gì.</p></div></div>
      <a className="lv-nut lv-nut--vang" href="/phong-hoc/" style={{ fontSize: 19, minHeight: 60 }}>Vào phòng học</a>
      <p className="lv-goi"><b>Dành cho ba mẹ:</b> muốn có biểu tượng Trạm trên màn hình iPad, chạm nút Chia sẻ của Safari rồi chọn “Thêm vào MH chính”.</p>
    </div></main>
  );
}

// ===== Máy của con quét mã QR =====
export function Ghep() {
  const { sanSang, email } = useNguoiDung();
  const loc = useLocation();
  const nav = useNavigate();
  const ma = new URLSearchParams(loc.search).get("ma") || "";
  const [tt, setTt] = useState<"hoi" | "dang-lam" | "loi">("dang-lam");
  const [loi, setLoi] = useState("");
  const daChay = useRef(false);

  const ghep = useCallback(async () => {
    setTt("dang-lam");
    const { data, error } = await sb.rpc("tk_ghep", { p_ma: ma });
    if (error || !data?.ok) {
      setTt("loi");
      setLoi(data?.loi === "het_han" ? "Mã đã quá 10 phút. Ba mẹ bấm “Mã mới” ở trang của ba mẹ rồi quét lại nhé."
        : data?.loi === "da_dung" ? "Mã này đã được quét rồi. Mỗi mã chỉ dùng một lần: ba mẹ bấm “Mã mới” ở trang của ba mẹ."
        : "Mã chưa đúng. Ba mẹ mở trang của ba mẹ và quét lại mã nhé.");
      return;
    }
    ghiMaHoc(data.ma);
    datLoaiMay("hoc", data.tenGoi);
    if (email) await sb.auth.signOut({ scope: "local" });
    nav("/da-nho", { replace: true });
  }, [ma, email, nav]);

  useEffect(() => {
    if (!sanSang || daChay.current) return;
    daChay.current = true;
    // Quét nhầm bằng máy của ba mẹ: hỏi lại trước khi biến máy này thành máy học
    if (email || docLoaiMay() === "bame") setTt("hoi"); else ghep();
  }, [sanSang, email, ghep]);

  return (
    <main className="lv"><div className="the">
      {tt === "dang-lam" && <p className="nho">Đang nhận máy…</p>}
      {tt === "hoi" && <>
        <h1>Đây là máy của ba mẹ?</h1>
        <p className="nho">Mã này để iPad hoặc máy tính của con quét. Quét bằng máy này thì máy sẽ thành máy học của con.</p>
        <button className="lv-nut" type="button" onClick={ghep}>Đây đúng là máy con học</button>
        <Link className="lv-nut lv-nut--vien" to="/tai-khoan">Không, quay về trang của ba mẹ</Link>
      </>}
      {tt === "loi" && <>
        <h1>Chưa nhận được máy</h1>
        <p className="lv-loi" role="alert">{loi}</p>
        <CanGiup />
      </>}
    </div></main>
  );
}

// ===== Trang của ba mẹ =====
type May = { id: string; moTa: string; taoLuc: string; lanCuoi: string };
type ConMay = { id: string; hoTen: string; tenGoi: string; may: May[] };
const ngay = (s: string) => new Date(s).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });

function MaQr({ con, khiXong }: { con: ConMay; khiXong: () => void }) {
  const [ma, setMa] = useState<{ ma: string; het: number } | null>(null);
  const [daQuet, setDaQuet] = useState(false);
  const [daChep, setDaChep] = useState(false);
  const [loi, setLoi] = useState("");
  const moi = useCallback(async () => {
    setDaQuet(false); setDaChep(false); setLoi("");
    const { data, error } = await sb.rpc("tk_tao_ma_ghep", { p_hoc_sinh: con.id });
    if (error || !data?.ma) { setLoi(error?.message ?? "Chưa tạo được mã. Ba mẹ tải lại trang nhé."); return; }
    setMa({ ma: data.ma, het: Date.parse(data.hetHan) });
  }, [con.id]);
  const du = con.may.length >= 2;
  useEffect(() => { if (!du) moi(); }, [moi, du]);
  // Hỏi 4 giây một lần: mã đã quét chưa; hết 10 phút thì tự đổi mã
  useEffect(() => {
    if (!ma || daQuet) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      if (Date.now() > ma.het - 5000) { moi(); return; }
      const { data } = await sb.rpc("tk_ghep_da_dung", { p_ma: ma.ma });
      if (data === true) { setDaQuet(true); khiXong(); }
    }, 4000);
    return () => clearInterval(t);
  }, [ma, daQuet, moi, khiXong]);
  const url = ma ? `${location.origin}/#/ghep?ma=${ma.ma}` : "";
  let svg = "";
  if (url) { const q = qrcode(0, "M"); q.addData(url); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  return (
    <div className="the">
      <p className="lv-mo">Việc còn một lần</p>
      <h2 style={{ margin: "0 0 10px", fontSize: 22 }}>Thêm máy học cho {con.tenGoi}: iPad hoặc máy tính</h2>
      {du && !daQuet ? <div className="lv-hop"><p style={{ margin: 0 }}><b>{con.tenGoi} đã có đủ 2 máy học.</b> Muốn học trên máy khác, ba mẹ bấm “Gỡ” một máy cũ ở bên cạnh rồi quay lại đây.</p></div>
      : daQuet ? <div className="lv-hop"><p style={{ margin: 0 }}><b>Xong!</b> Máy vừa quét đã nhớ {con.tenGoi}. Từ nay mở tramtuduy.org trên máy ấy là vào thẳng phòng học.</p>
        <button className="lv-nut lv-nut--vien" type="button" onClick={moi}>Mã mới cho máy khác</button></div>
      : <>
        <div className="lv-qr">
          <div className="lv-qr-anh" role="img" aria-label={`Mã QR mở phòng học của ${con.tenGoi}`} dangerouslySetInnerHTML={{ __html: svg }} />
          <div>
            <p style={{ margin: "0 0 4px", fontWeight: 700 }}>Trên iPad</p>
            <ol style={{ marginTop: 0 }}><li>Mở <b>Camera</b> trên iPad của {con.tenGoi}.</li><li>Hướng vào mã này, chạm đường link hiện ra.</li><li>Xong. iPad tự nhớ {con.tenGoi} từ đó.</li></ol>
            <p style={{ margin: "10px 0 4px", fontWeight: 700 }}>Trên máy tính</p>
            <ol style={{ marginTop: 0 }}><li>Bấm <b>Chép link</b> dưới đây.</li><li>Gửi link sang máy tính của {con.tenGoi} (qua Zalo hoặc email).</li><li>Mở link trên máy tính ấy. Xong, máy tính tự nhớ {con.tenGoi}.</li></ol>
            <button type="button" className="lv-nut lv-nut--vien lv-nut--nho" disabled={!url} onClick={() => { navigator.clipboard?.writeText(url).then(() => setDaChep(true), () => setDaChep(false)); }}>{daChep ? "Đã chép link" : "Chép link"}</button>
          </div>
        </div>
        {loi ? <p className="lv-loi" role="alert">{loi}</p> : <p className="nho" style={{ marginTop: 12 }}>Mã tự đổi sau 10 phút và chỉ dùng một lần. <button type="button" className="lv-lien" onClick={moi}>Mã mới</button></p>}
        <p className="nho">Ba mẹ đang mở trang này trên chính máy của con? <Link to="/may-nay?doi=1">Chọn “Máy con dùng để học”</Link>.</p>
      </>}
    </div>
  );
}

// #/ho-so-con: nút vàng "Hồ sơ của <tên>" trên máy ba mẹ (cô Trang 09/12: bấm là tới ngay hồ sơ học tập của con,
// không qua trang chào). Một con: đi thẳng hồ sơ. Nhiều con hay chưa có mã: về trang của ba mẹ để chọn.
export function HoSoCon() {
  const { sanSang, email, vai, con } = useNguoiDung();
  const [het, setHet] = useState(false);
  useEffect(() => {
    if (!sanSang || !email || vai || con.length === 0) return;
    sb.rpc("tk_ma_con").then(({ data }) => {
      const ds = Array.isArray(data) ? (data as { id: string; ma: string | null }[]).filter((c) => c.ma) : [];
      if (ds.length === 1 && con.length === 1) location.replace(`/hoc-sinh/ho-so/?man=ba-me&ma=${encodeURIComponent(ds[0].ma!)}`);
      else setHet(true);
    }, () => setHet(true));
  }, [sanSang, email, vai, con.length]);
  if (!sanSang) return <div className="dang-tai">Đang mở hồ sơ của con…</div>;
  if (!email) return <Navigate to="/dang-nhap" replace />;
  if (vai) return <Navigate to="/nhan-su" replace />;
  if (con.length === 0 || het) return <Navigate to="/tai-khoan" replace />;
  return <div className="dang-tai">Đang mở hồ sơ của con…</div>;
}

export function TrangBaMe({ email, MatKhau, daDatMatKhau }: { email: string; MatKhau: React.ComponentType<{ daDat: boolean; email: string }>; daDatMatKhau: boolean }) {
  const { dangXuat } = useNguoiDung();
  const [ds, setDs] = useState<ConMay[] | null>(null);
  const [maCon, setMaCon] = useState<Record<string, string>>({});
  const [moMk, setMoMk] = useState(false);
  const [loiMang, setLoiMang] = useState("");
  // Kho trả lỗi hay mạng chập: không treo ở "Đang mở…", báo và cho thử lại (sửa lỗi 12/12, review #17).
  const nap = useCallback(() => {
    setLoiMang("");
    sb.rpc("tk_may_con").then(({ data, error }) => {
      if (!error && Array.isArray(data)) setDs(data as ConMay[]);
      else setLoiMang("Mạng đang chập chờn nên trạm chưa mở được trang của ba mẹ. Ba mẹ bấm thử lại giúp cô nhé.");
    }, () => setLoiMang("Mạng đang chập chờn nên trạm chưa mở được trang của ba mẹ. Ba mẹ bấm thử lại giúp cô nhé."));
  }, []);
  useEffect(() => {
    nap();
    sb.rpc("tk_ma_con").then(({ data }) => {
      if (Array.isArray(data)) setMaCon(Object.fromEntries(data.filter((c: { ma: string | null }) => c.ma).map((c: { id: string; ma: string }) => [c.id, c.ma])));
    });
    if (!docLoaiMay()) datLoaiMay("bame", "");
  }, [nap]);
  useEffect(() => { if (ds?.length === 1 && docLoaiMay() === "bame" && !docTen()) datLoaiMay("bame", ds[0].tenGoi); }, [ds]);
  const go = async (m: May, ten: string) => {
    if (!confirm(`Gỡ “${m.moTa}” khỏi máy học của ${ten}? Máy ấy sẽ cần ba mẹ quét mã lại mới vào học được.`)) return;
    const { data, error } = await sb.rpc("tk_go_may_con", { p_id: m.id }).then((r) => r, () => ({ data: null, error: true }));
    if (!error && Array.isArray(data)) setDs(data as ConMay[]);
    else alert(`Trạm chưa gỡ được “${m.moTa}” vì mạng đang chập chờn. Ba mẹ bấm Gỡ lại giúp cô nhé.`);
  };
  if (!ds && loiMang) return <main className="lv"><div className="the"><p role="alert">{loiMang}</p><button className="lv-nut" type="button" onClick={nap}>Thử lại</button></div></main>;
  if (!ds) return <div className="dang-tai">Đang mở trang của ba mẹ…</div>;
  const tenChao = ds.map((c) => c.tenGoi).join(" và ");
  return (
    <main className="lv lv--rong">
      <h1>Chào ba mẹ bạn {tenChao}</h1>
      <p className="nho" style={{ marginBottom: 18 }}>Máy này đã nhớ ba mẹ. Lần sau mở tramtuduy.org, bấm nút vàng “Hồ sơ của {ds.length === 1 ? ds[0].tenGoi : "con"}” là tới thẳng hồ sơ học tập của con; muốn ghép máy học hay xem máy nào đang học thì bấm “Trang ba mẹ” trên thanh công cụ.</p>
      {ds.map((c) => (
        <div className="lv-luoi" key={c.id} style={{ marginBottom: 16 }}>
          <MaQr con={c} khiXong={nap} />
          <div className="the">
            <p className="lv-mo">Hồ sơ của {c.tenGoi}</p>
            <p style={{ margin: 0 }}>Đã làm được gì, đang ở đâu, chỗ cần gỡ.</p>
            {maCon[c.id] && <a className="lv-nut lv-nut--vien" href={`/hoc-sinh/ho-so/?man=ba-me&ma=${encodeURIComponent(maCon[c.id])}`}>Xem hồ sơ học tập</a>}
            <p className="nho" style={{ marginTop: 8 }}><Link to={`/ho-so/${c.id}`}>Báo cáo của cô</Link></p>
            <p className="lv-mo" style={{ marginTop: 24 }}>Máy học của {c.tenGoi} · {c.may.length} trên 2</p>
            {c.may.length === 0 && <p className="nho">Chưa có máy học nào. Máy của {c.tenGoi} mở bài lần đầu sẽ hiện ở đây.</p>}
            {c.may.map((m) => (
              <div className="lv-may" key={m.id}><span>{m.moTa}<br /><small>nhớ từ {ngay(m.taoLuc)} · dùng gần nhất {ngay(m.lanCuoi)}</small></span>
                <button className="lv-nut lv-nut--vien lv-nut--nho" type="button" onClick={() => go(m, c.tenGoi)}>Gỡ</button></div>
            ))}
            <p className="nho" style={{ marginTop: 8 }}>Mỗi bạn học trên tối đa 2 máy. Máy của ba mẹ không tính vào số này.</p>
          </div>
        </div>
      ))}
      <div className="the">
        <p className="nho" style={{ margin: 0 }}>Đang đăng nhập bằng {email}.</p>
        {moMk ? <div style={{ marginTop: 12 }}><MatKhau daDat={daDatMatKhau} email={email} /></div>
          : <p className="lv-phu" style={{ marginTop: 6 }}>Muốn vào từ máy khác bằng mật khẩu? <button type="button" className="lv-lien" onClick={() => setMoMk(true)}>{daDatMatKhau ? "Đổi mật khẩu" : "Đặt mật khẩu"}</button> (không bắt buộc).</p>}
        <button className="lv-nut lv-nut--vien lv-nut--nho" type="button" onClick={dangXuat} style={{ marginTop: 8 }}>Đăng xuất</button>
      </div>
    </main>
  );
}

// ===== Bàn làm việc: Gia đình và thư mời =====
type GiaDinh = { hocSinhId: string; maHs: string; hoTen: string; tenGoi: string; email: string; trangThai: string; guiLuc: string | null; soMay: number; nhom?: string };
// Nhóm gia đình (máy chủ tự chọn lời thư theo nhóm, cô Trang 09/12)
const NHOM: Record<string, string> = { da_co_may: "Thư nâng cấp · đã có máy học", chua_co_may: "Thư nâng cấp · chưa có máy học", moi: "Thư mời · chưa có tài khoản" };
const TRANG_THAI: Record<string, [string, string]> = {
  chua_gui: ["Chưa gửi thư mời", "lv-tt--cho"], da_gui: ["Đã gửi thư mời", "lv-tt--cho"], da_mo: ["Đã mở thư, chưa chọn máy", "lv-tt--goi"],
  chua_mo: ["2 ngày chưa mở thư", "lv-tt--goi"], het_han: ["Link đã quá 7 ngày", "lv-tt--goi"], da_vao: ["Đã vào", "lv-tt--ok"],
};
const loiNhanZalo = (ten: string, link: string) =>
  `Chào ba mẹ bạn ${ten}, Trạm Tư Duy gửi ba mẹ link mở phòng học của ${ten}:\n${link}\nBa mẹ mở link trên máy con dùng để học và chọn “Máy con dùng để học”. Muốn xem con học trên điện thoại riêng: mở link trên điện thoại, chọn “Chỉ để ba mẹ xem”. Link dùng được trong 7 ngày. Cần hỗ trợ, ba mẹ nhắn cô Trang nhé.`;

export function GiaDinhLop() {
  const { sanSang, email, vai } = useNguoiDung();
  const [ds, setDs] = useState<GiaDinh[] | null>(null);
  const [ten, setTen] = useState(""), [thu, setThu] = useState("");
  const [bao, setBao] = useState(""), [dang, setDang] = useState("");
  const [chep, setChep] = useState("");
  const nap = useCallback(() => { sb.rpc("tk_co_gia_dinh").then(({ data, error }) => { if (error) setBao(error.message); else setDs(data as GiaDinh[]); }); }, []);
  useEffect(() => { if (vai) nap(); }, [vai, nap]);
  if (!sanSang) return <div className="dang-tai">Đang kiểm tra tài khoản…</div>;
  if (!email) return <Navigate to="/dang-nhap" replace />;
  if (!vai) return <main className="lv"><div className="the"><p>Trang này dành cho các cô.</p></div></main>;
  const laGiaoVu = vai.vai === "giao_vu" || vai.quan_tri;

  const guiMoi = async (g: { hocSinhId: string; email: string; tenGoi: string }, gui: boolean) => {
    setDang(g.hocSinhId + g.email); setBao("");
    const r = await goiLoiVao({ viec: "moi", hocSinhId: g.hocSinhId, email: g.email, gui }, true);
    setDang("");
    if (!r.ok) { setBao(r.loi && r.loi !== "mang" ? r.loi : "Chưa làm được. Cô kiểm lại mạng rồi bấm lại."); return false; }
    if (!gui && typeof r.link === "string") {
      const loi = loiNhanZalo(g.tenGoi, r.link);
      try { await navigator.clipboard.writeText(loi); setBao(`Đã chép lời nhắn cho ba mẹ bạn ${g.tenGoi}. Cô dán vào Zalo là xong. Link trong thư cũ thôi dùng.`); setChep(""); }
      catch { setChep(loi); setBao("Máy chưa cho chép tự động. Cô chọn hết chữ trong ô dưới rồi chép."); }
    } else setBao(`Đã gửi thư mời tới ${g.email}.`);
    nap();
    return true;
  };
  const them = async (e: React.FormEvent) => {
    e.preventDefault(); setBao(""); setDang("them");
    const { data, error } = await sb.rpc("tk_co_them_vao_lop", { p_ten_con: ten, p_email: thu });
    if (error) { setDang(""); setBao(error.message); return; }
    const ok = await guiMoi({ hocSinhId: data.hocSinhId, email: thu.trim().toLowerCase(), tenGoi: data.tenGoi }, true);
    if (ok) { setBao(`Đã thêm bạn ${data.tenGoi} vào lớp và gửi thư mời tới ${thu.trim().toLowerCase()}. Cô không phải gửi gì thêm.`); setTen(""); setThu(""); }
  };
  const chuaGui = (ds ?? []).filter((g) => g.trangThai === "chua_gui");
  const guiHet = async () => {
    if (!confirm(`Cô đã nhắn tin Zalo cho các gia đình chưa?\n\nTrạm sẽ gửi ngay ${chuaGui.length} thư tới (lời thư tự chọn theo nhóm):\n${chuaGui.map((g) => `• ba mẹ bạn ${g.tenGoi}: ${NHOM[g.nhom ?? ""] ?? "thư mời"}`).join("\n")}`)) return;
    let n = 0;
    for (const g of chuaGui) if (await guiMoi(g, true)) n++;
    setBao(`Đã gửi ${n} trên ${chuaGui.length} thư mời.`);
  };

  return (
    <main className="lv lv--rong">
      <p className="nho"><Link to="/nhan-su">← Bàn làm việc</Link></p>
      <h1 style={{ marginTop: 8 }}>Gia đình và thư mời</h1>
      <p className="nho" style={{ marginBottom: 18 }}>Thêm gia đình vào lớp thì Trạm tự gửi thư mời: link riêng, trong 7 ngày, dùng một lần cho máy con học và một lần cho máy ba mẹ. Ba mẹ bấm link, chọn máy, là xong.</p>
      {bao && <p className="lv-hop" role="status" style={{ marginTop: 0 }}>{bao}</p>}
      {chep && <textarea readOnly value={chep} style={{ width: "100%", minHeight: 120, marginBottom: 12, font: "inherit" }} onFocus={(e) => e.currentTarget.select()} />}
      <div className="lv-luoi">
        <form className="the" onSubmit={them} noValidate>
          <p className="lv-mo">Thêm gia đình vào lớp</p>
          <label htmlFor="gd-ten">Họ tên con</label><input id="gd-ten" value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Nguyễn Minh An" />
          <label htmlFor="gd-thu">Email ba mẹ</label><input id="gd-thu" type="email" value={thu} onChange={(e) => setThu(e.target.value)} placeholder="tenban@gmail.com" />
          <button className="lv-nut" type="submit" disabled={!laGiaoVu || dang === "them"}>{dang === "them" ? "Đang thêm…" : "Thêm vào lớp"}</button>
          <p className="lv-goi">{laGiaoVu ? "Trạm tự gửi thư mời tới email này. Cô không phải gửi gì thêm." : "Thêm gia đình dành cho cô Ngọc (giáo vụ) và cô Trang."}</p>
        </form>
        <div className="the">
          <p className="lv-mo">Các gia đình · {ds?.length ?? "…"}</p>
          {laGiaoVu && chuaGui.length > 0 && <button className="lv-nut lv-nut--vang" type="button" onClick={guiHet} disabled={!!dang} style={{ marginTop: 0 }}>Gửi thư cho {chuaGui.length} gia đình chưa nhận</button>}
          <table className="lv-ds"><tbody>
            {(ds ?? []).map((g) => {
              const [nhan, lop] = TRANG_THAI[g.trangThai] ?? [g.trangThai, "lv-tt--cho"];
              const k = g.hocSinhId + g.email;
              return (<tr key={k}><td><b>{g.tenGoi}</b><br /><small className="nho">{g.hoTen}</small></td>
                <td><small>{g.email}</small>{g.soMay > 0 && <><br /><small className="nho">{g.soMay} máy học</small></>}{g.nhom && <><br /><small className="nho">{NHOM[g.nhom]}</small></>}</td>
                <td><span className={`lv-tt ${lop}`}>{nhan}</span>
                  {laGiaoVu && g.trangThai !== "da_vao" && <div className="lv-hang-nut">
                    <button className="lv-nut lv-nut--vien lv-nut--nho" type="button" disabled={!!dang} onClick={() => guiMoi(g, true)}>{dang === k ? "Đang gửi…" : g.trangThai === "chua_gui" ? "Gửi thư mời" : "Gửi lại thư"}</button>
                    {g.trangThai !== "chua_gui" && <button className="lv-nut lv-nut--vien lv-nut--nho" type="button" disabled={!!dang} onClick={() => guiMoi(g, false)}>Chép lời nhắn Zalo</button>}
                  </div>}</td></tr>);
            })}
          </tbody></table>
          <p className="nho" style={{ marginTop: 12 }}>Gia đình nào 2 ngày chưa mở thư, dòng ấy hiện “2 ngày chưa mở thư”. Bấm “Chép lời nhắn Zalo” là có sẵn lời mời kèm link mới để dán vào Zalo.</p>
        </div>
      </div>
    </main>
  );
}
