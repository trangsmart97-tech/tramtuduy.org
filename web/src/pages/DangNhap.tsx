import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { sb } from "../lib/supabase";
import { useNguoiDung } from "../lib/nguoiDung";

import { TrangBaMe, ZALO } from "./LoiVao";
import { goiLoiVao } from "../lib/loaiMay";
import "../loi-vao.css";

// Đăng nhập (lối vào ba nhóm, cô Trang duyệt 09/12/2026): chỉ email + "Gửi link vào email". Màn trả lời giống hệt nhau
// dù email có trong lớp hay không (edge function loi-vao tự quyết gửi hay không, email lạ không tạo tài khoản).
// Mật khẩu là tuỳ chọn: ai đã đặt mật khẩu vẫn đăng nhập được bằng link phụ.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DangNhap() {
  const { email } = useNguoiDung();
  const hetHan = /het-han=1/.test(location.hash);
  const [thu, setThu] = useState("");
  const [mk, setMk] = useState("");
  const [coMk, setCoMk] = useState(false);
  const [tt, setTt] = useState<"nhap" | "dang-gui" | "da-gui" | "loi">(hetHan ? "loi" : "nhap");
  const [loi, setLoi] = useState(hetHan ? "Link trong thư đã hết hạn hoặc đã dùng. Ba mẹ gõ email để nhận link mới." : "");
  if (email) return <Navigate to="/may-nay" replace />;
  const t = thu.trim().toLowerCase();
  const baoLoi = (c: string) => { setTt("loi"); setLoi(c); };
  const guiLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(t)) return baoLoi("Email chưa đúng dạng, ví dụ tenban@gmail.com.");
    setTt("dang-gui");
    const r = await goiLoiVao({ viec: "gui-link", email: t });
    if (r.ok) setTt("da-gui"); else baoLoi("Chưa gửi được. Ba mẹ kiểm lại mạng rồi bấm lại nhé.");
  };
  const vaoMk = async () => {
    if (!EMAIL.test(t)) return baoLoi("Email chưa đúng dạng, ví dụ tenban@gmail.com.");
    if (!mk) return baoLoi("Ba mẹ gõ mật khẩu đã đặt.");
    setTt("dang-gui");
    const { error } = await sb.auth.signInWithPassword({ email: t, password: mk });
    if (error) baoLoi(/invalid/i.test(error.message) ? "Email hoặc mật khẩu chưa đúng. Ba mẹ có thể bấm “Gửi link vào email” thay cho mật khẩu." : "Chưa đăng nhập được. Ba mẹ thử lại sau ít phút nhé.");
  };
  return (
    <main className="lv"><div className="the">
      {tt === "da-gui" ? (
        <>
          <h1>Mời ba mẹ mở email</h1>
          <div className="lv-hop"><p style={{ margin: 0 }}>Nếu email này có trong lớp, Trạm vừa gửi link tới đó. Bấm nút trong thư là vào thẳng phòng học của con.</p></div>
          <p className="lv-phu">Không thấy thư sau 5 phút? Xem mục Thư rác, hoặc <a href={ZALO} rel="noopener">nhắn Zalo cô Trang →</a></p>
          <button className="lv-nut lv-nut--vien" type="button" onClick={() => setTt("nhap")}>Quay lại</button>
        </>
      ) : (
        <form onSubmit={guiLink} noValidate>
          <h1>Đăng nhập</h1>
          <p className="nho">Dành cho gia đình đã ghi danh và đội ngũ Trạm.</p>
          <label htmlFor="thu">Email ba mẹ đã báo khi ghi danh</label>
          <input id="thu" type="email" autoComplete="username" inputMode="email" value={thu} onChange={(e) => { setThu(e.target.value); if (tt === "loi") setTt("nhap"); }} placeholder="tenban@gmail.com" />
          {tt === "loi" && <p className="lv-loi" role="alert">{loi}</p>}
          <button className="lv-nut" type="submit" disabled={tt === "dang-gui"}>{tt === "dang-gui" && !coMk ? "Đang gửi…" : "Gửi link vào email"}</button>
          <p className="lv-goi">Không cần mật khẩu. Trạm gửi link vào email, ba mẹ bấm là vào. Máy ấy tự nhớ từ đó.</p>
          {!coMk ? <p className="lv-phu" style={{ marginTop: 8 }}><button type="button" className="lv-lien" onClick={() => setCoMk(true)}>Đã đặt mật khẩu? Đăng nhập bằng mật khẩu</button></p>
            : <div>
              <label htmlFor="mk">Mật khẩu</label>
              <input id="mk" type="password" autoComplete="current-password" value={mk} onChange={(e) => { setMk(e.target.value); if (tt === "loi") setTt("nhap"); }} />
              <button className="lv-nut lv-nut--vien" type="button" onClick={vaoMk} disabled={tt === "dang-gui"}>{tt === "dang-gui" ? "Đang vào…" : "Đăng nhập"}</button>
            </div>}
        </form>
      )}
      <p className="lv-phu" style={{ borderTop: "1px solid #e4e0ea", paddingTop: 12, marginTop: 22 }}>Chưa ghi danh? <a href={ZALO} rel="noopener">Hẹn tư vấn với cô Trang →</a></p>
    </div></main>
  );
}

export function MatKhau({ daDat, email }: { daDat: boolean; email: string }) {
  const [m1, setM1] = useState(""), [m2, setM2] = useState("");
  const [tt, setTt] = useState<"nhap" | "dang-luu" | "xong" | "loi" | "het-phien" | "da-gui">("nhap");
  const [loi, setLoi] = useState("");
  const [mo, setMo] = useState(!daDat);
  const luu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (m1.length < 8) { setTt("loi"); setLoi("Mật khẩu cần ít nhất 8 ký tự."); return; }
    if (m1 !== m2) { setTt("loi"); setLoi("Hai ô mật khẩu chưa giống nhau."); return; }
    setTt("dang-luu");
    // Phiên đã hết trên máy này (hết hạn, hay bị đăng xuất ở thẻ khác): báo bằng lời dễ hiểu và cho gửi lại thư đăng nhập (cô Trang 09/12).
    const { data: ph } = await sb.auth.getSession();
    if (!ph.session) { setTt("het-phien"); return; }
    const { error } = await sb.auth.updateUser({ password: m1, data: { da_dat_mat_khau: true } });
    if (error && /session|refresh token|jwt/i.test(error.message)) { setTt("het-phien"); return; }
    if (error) { setTt("loi"); setLoi(/same|different/i.test(error.message) ? "Mật khẩu mới trùng mật khẩu cũ. Ba mẹ chọn mật khẩu khác." : `Chưa lưu được: ${error.message}`); }
    else { setTt("xong"); setM1(""); setM2(""); }
  };
  const guiLai = async () => {
    const r = await goiLoiVao({ viec: "gui-link", email });
    if (!r.ok) { setTt("het-phien"); setLoi("Chưa gửi được thư. Ba mẹ thử lại sau ít phút hoặc nhắn cô Trang."); }
    else setTt("da-gui");
  };
  if (tt === "het-phien" || tt === "da-gui") return (
    <div className="the" style={{ marginBottom: 16 }}>
      <h3>Phiên đăng nhập trên máy này đã hết</h3>
      {tt === "da-gui"
        ? <p className="nho">Trạm đã gửi thư tới {email}. Ba mẹ mở thư <b>trên chính máy này</b>, bấm nút trong thư, trang Tài khoản sẽ mở lại để đặt mật khẩu.</p>
        : <><p className="nho">Để giữ an toàn, mỗi lần vào chỉ dùng được trong một thời gian. Ba mẹ bấm nút dưới, Trạm gửi thư đăng nhập lại tới {email}.</p>
          {loi && <p role="alert" className="nho" style={{ margin: "0 0 8px" }}>{loi}</p>}
          <button className="nut" type="button" onClick={guiLai}>Gửi thư đăng nhập lại</button></>}
    </div>
  );
  if (tt === "xong") return <div className="the" style={{ marginBottom: 16 }}><h3>Đã lưu mật khẩu</h3><p className="nho">Lần sau ba mẹ đăng nhập bằng email và mật khẩu vừa đặt.</p></div>;
  if (!mo) return <p className="nho" style={{ marginBottom: 16 }}><button className="nut vien" type="button" onClick={() => setMo(true)}>Đổi mật khẩu</button></p>;
  return (
    <form className="the" style={{ marginBottom: 16 }} onSubmit={luu} noValidate>
      <h3>{daDat ? "Đổi mật khẩu" : "Đặt mật khẩu của ba mẹ"}</h3>
      {!daDat && <p className="nho">Đặt một lần. Lần sau ba mẹ đăng nhập bằng email và mật khẩu này, không cần chờ thư.</p>}
      <label htmlFor="mk1" className="nho" style={{ fontWeight: 600 }}>Mật khẩu mới (ít nhất 8 ký tự)</label>
      <input id="mk1" className="o-nhap" type="password" autoComplete="new-password" value={m1} onChange={(e) => setM1(e.target.value)} style={{ margin: "6px 0 12px" }} />
      <label htmlFor="mk2" className="nho" style={{ fontWeight: 600 }}>Gõ lại mật khẩu</label>
      <input id="mk2" className="o-nhap" type="password" autoComplete="new-password" value={m2} onChange={(e) => setM2(e.target.value)} style={{ margin: "6px 0 4px" }} />
      {tt === "loi" && <p role="alert" style={{ color: "var(--tt-on)", fontSize: 15, margin: "0 0 8px" }}>{loi}</p>}
      <button className="nut" type="submit" disabled={tt === "dang-luu"} style={{ marginTop: 10 }}>{tt === "dang-luu" ? "Đang lưu…" : "Lưu mật khẩu"}</button>
    </form>
  );
}

// Mã riêng của từng con (tk_ma_con, migration 20261210000002). Mở phòng học bằng mã này thì mọi bài
// Tầng 3, thi thử, Mốc, luyện nghe đều ghi vào đúng hồ sơ của con; máy nhớ mã ở "luyende-ma".
type MaCon = { id: string; hoTen: string; tenGoi: string | null; ma: string | null };
const LUYENDE = "https://luyende.tramtuduy.org/";

function moPhongHoc(ma: string) {
  try { localStorage.setItem("luyende-ma", ma); } catch { /* trình duyệt chặn bộ nhớ: vẫn mở bằng đường dẫn */ }
  location.href = `${LUYENDE}?ma=${encodeURIComponent(ma)}`;
}

export function TaiKhoan() {
  const { sanSang, email, vai, con, daDatMatKhau, loiDoc } = useNguoiDung();
  const [maCon, setMaCon] = useState<MaCon[]>([]);
  useEffect(() => {
    if (!email || con.length === 0) return;
    sb.rpc("tk_ma_con").then(({ data }) => { if (Array.isArray(data)) setMaCon(data as MaCon[]); });
  }, [email, con.length]);
  if (!sanSang) return <div className="dang-tai">Đang kiểm tra tài khoản…</div>;
  if (!email) return <Navigate to="/dang-nhap" replace />;
  if (!vai && con.length > 0) return <TrangBaMe email={email} MatKhau={MatKhau} daDatMatKhau={daDatMatKhau} />;
  return (
    <main><div className="khung" style={{ padding: "40px 20px 60px" }}>
      <h1 style={{ fontSize: 30 }}>Xin chào</h1>
      <p className="nho">Đang đăng nhập bằng {email}.</p>
      <MatKhau daDat={daDatMatKhau} email={email} />
      {vai && (<div className="the" style={{ marginBottom: 16 }}><h3>{vai.ho_ten}</h3><p className="nho">{vai.mo_ta_vai}{vai.quan_tri ? " · Quản trị toàn quyền" : ""}</p><Link className="nut" to="/nhan-su">Mở bàn làm việc</Link></div>)}
      {con.length > 0 && (<div className="the"><h3>Con của ba mẹ</h3>{con.map((c) => {
        const m = maCon.find((x) => x.id === c.id)?.ma;
        return (<div key={c.id} style={{ marginBottom: 14 }}>
          <p style={{ margin: "0 0 8px", fontWeight: 600 }}>{c.ho_ten}</p>
          {m && <button className="nut" type="button" onClick={() => moPhongHoc(m)}>Mở phòng học của con trên máy này</button>}
          <p className="nho" style={{ margin: "8px 0 0" }}>{m && <a href={`/hoc-sinh/ho-so/?ma=${encodeURIComponent(m)}`}>Hồ sơ học tập</a>}{m && " · "}<Link to={`/ho-so/${c.id}`}>Báo cáo của cô</Link></p>
        </div>);
      })}<p className="rat-nho">Bấm "Mở phòng học" một lần trên iPad hoặc máy tính con hay học. Từ đó mọi bài con làm đều ghi vào hồ sơ của con.</p></div>)}
      {loiDoc && !vai && con.length === 0 && <div className="the"><p>Mạng đang chập chờn nên trạm chưa đọc được danh sách lớp. Ba mẹ bấm tải lại giúp cô nhé.</p><button className="nut" type="button" onClick={() => location.reload()}>Tải lại trang</button></div>}
      {!loiDoc && !vai && con.length === 0 && <div className="the"><p>Thư này chưa được khai báo với trạm. Ba mẹ nhắn cô Ngọc để cô thêm thư vào danh sách lớp.</p><Link to="/ho-so-mau">Xem hồ sơ mẫu</Link></div>}
    </div></main>
  );
}
