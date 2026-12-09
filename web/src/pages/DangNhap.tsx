import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { sb } from "../lib/supabase";
import { useNguoiDung } from "../lib/nguoiDung";

// Đăng nhập bằng email + mật khẩu (cô Trang 08/12/2026). Lần đầu hoặc quên mật khẩu: Trạm gửi thư tới email ấy,
// bấm nút trong thư là vào, rồi tự đặt mật khẩu ở trang Tài khoản. Các cô không phải cấp gì.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DangNhap() {
  const { email } = useNguoiDung();
  const hetHan = /het-han=1/.test(location.hash);
  const [thu, setThu] = useState("");
  const [mk, setMk] = useState("");
  const [tt, setTt] = useState<"nhap" | "dang-gui" | "da-gui-thu" | "loi">(hetHan ? "loi" : "nhap");
  const [loi, setLoi] = useState(hetHan ? "Nút trong thư đã hết hạn hoặc đã dùng. Ba mẹ bấm \"Lần đầu vào, hoặc quên mật khẩu\" để nhận thư mới." : "");
  if (email) return <Navigate to="/tai-khoan" replace />;
  const t = thu.trim().toLowerCase();
  const baoLoi = (c: string) => { setTt("loi"); setLoi(c); };
  const vao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(t)) return baoLoi("Email chưa đúng dạng, ví dụ tenban@gmail.com.");
    if (!mk) return baoLoi("Ba mẹ gõ mật khẩu. Chưa có mật khẩu thì bấm \"Lần đầu vào, hoặc quên mật khẩu\" bên dưới.");
    setTt("dang-gui");
    const { error } = await sb.auth.signInWithPassword({ email: t, password: mk });
    if (error) baoLoi(/invalid/i.test(error.message)
      ? "Email hoặc mật khẩu chưa đúng. Lần đầu vào hoặc quên mật khẩu thì bấm nút bên dưới."
      : `Chưa đăng nhập được: ${error.message}`);
  };
  const guiThu = async () => {
    if (!EMAIL.test(t)) return baoLoi("Ba mẹ gõ email vào ô trên trước, rồi bấm lại nút này.");
    setTt("dang-gui");
    const { error } = await sb.auth.signInWithOtp({ email: t, options: { emailRedirectTo: `${location.origin}/` } });
    if (error) baoLoi(/rate|seconds/i.test(error.message) ? "Trạm vừa gửi thư cho email này. Ba mẹ đợi 1 phút rồi thử lại nhé." : `Chưa gửi được thư: ${error.message}`);
    else setTt("da-gui-thu");
  };
  return (
    <main><div className="khung"><div className="hop-dang-nhap the">
      <h1 style={{ fontSize: 28 }}>Đăng nhập</h1>
      {tt === "da-gui-thu" ? (
        <>
          <p>Trạm đã gửi thư tới <strong>{t}</strong>.</p>
          <ol className="nho" style={{ paddingLeft: 20 }}>
            <li>Mở hộp thư, tìm thư của Trạm Tư Duy (xem cả mục Quảng cáo, Thư rác).</li>
            <li>Bấm nút trong thư. Mở trên máy nào cũng được.</li>
            <li>Trang Tài khoản hiện ra: ba mẹ đặt mật khẩu của riêng mình. Lần sau chỉ cần email và mật khẩu.</li>
          </ol>
          <button className="nut vien" type="button" onClick={() => setTt("nhap")}>Quay lại</button>
        </>
      ) : (
        <form onSubmit={vao} noValidate>
          <label htmlFor="thu" className="nho" style={{ fontWeight: 600, color: "var(--chu)" }}>Email</label>
          <input id="thu" className="o-nhap" type="email" autoComplete="username" value={thu} onChange={(e) => { setThu(e.target.value); if (tt === "loi") setTt("nhap"); }} placeholder="tenban@gmail.com" style={{ margin: "6px 0 12px" }} />
          <label htmlFor="mk" className="nho" style={{ fontWeight: 600, color: "var(--chu)" }}>Mật khẩu</label>
          <input id="mk" className="o-nhap" type="password" autoComplete="current-password" value={mk} onChange={(e) => { setMk(e.target.value); if (tt === "loi") setTt("nhap"); }} style={{ margin: "6px 0 4px" }} />
          {tt === "loi" && <p role="alert" style={{ color: "var(--tt-on)", fontSize: 13, margin: "0 0 8px" }}>{loi}</p>}
          <button className="nut" type="submit" disabled={tt === "dang-gui"} style={{ marginTop: 10 }}>{tt === "dang-gui" ? "Đang vào…" : "Đăng nhập"}</button>
          <p className="nho" style={{ marginTop: 18 }}>Lần đầu vào, hoặc quên mật khẩu? Gõ email ở trên rồi bấm:</p>
          <button className="nut vien" type="button" onClick={guiThu} disabled={tt === "dang-gui"}>Gửi thư để đặt mật khẩu</button>
        </form>
      )}
      <p className="rat-nho" style={{ marginTop: 18 }}>Chưa có tài khoản? <a href="/dang-ky/">Đăng ký tài khoản</a> · Xem <Link to="/ho-so-mau">hồ sơ mẫu</Link>.</p>
    </div></div></main>
  );
}

function MatKhau({ daDat, email }: { daDat: boolean; email: string }) {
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
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/`, shouldCreateUser: false } });
    if (error) { setTt("het-phien"); setLoi(/rate|seconds/i.test(error.message) ? "Trạm vừa gửi thư cho email này. Ba mẹ đợi 1 phút rồi bấm lại nhé." : "Chưa gửi được thư. Ba mẹ thử lại sau ít phút hoặc nhắn cô Trang."); }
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
      {tt === "loi" && <p role="alert" style={{ color: "var(--tt-on)", fontSize: 13, margin: "0 0 8px" }}>{loi}</p>}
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
  const { sanSang, email, vai, con, daDatMatKhau } = useNguoiDung();
  const [maCon, setMaCon] = useState<MaCon[]>([]);
  useEffect(() => {
    if (!email || con.length === 0) return;
    sb.rpc("tk_ma_con").then(({ data }) => { if (Array.isArray(data)) setMaCon(data as MaCon[]); });
  }, [email, con.length]);
  if (!sanSang) return <div className="dang-tai">Đang kiểm tra tài khoản…</div>;
  if (!email) return <Navigate to="/dang-nhap" replace />;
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
      {!vai && con.length === 0 && <div className="the"><p>Thư này chưa được khai báo với trạm. Ba mẹ nhắn cô Ngọc để cô thêm thư vào danh sách lớp.</p><Link to="/ho-so-mau">Xem hồ sơ mẫu</Link></div>}
    </div></main>
  );
}
