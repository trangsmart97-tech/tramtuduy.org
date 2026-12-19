import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { NguoiDungProvider } from "./lib/nguoiDung";
import { ChanTrang, DauTrang } from "./components/Khung";
import NenSong from "./components/NenSong";
import TrangChu from "./pages/TrangChu";
// Trang chủ nằm trong gói đầu; các trang khác nạp riêng khi mở tới (09/12: trang chủ trên điện thoại nhẹ hơn).
const TrangHoSo = lazy(() => import("./pages/HoSo").then((m) => ({ default: m.TrangHoSo })));
const TrangHoSoMau = lazy(() => import("./pages/HoSo").then((m) => ({ default: m.TrangHoSoMau })));
const BaoCaoTuan = lazy(() => import("./pages/BaoCaoTuan"));
const NhanSuTrang = lazy(() => import("./pages/NhanSu"));
const LuyenDe = lazy(() => import("./pages/LuyenDe"));
const KhayTuVung = lazy(() => import("./pages/TuVung"));
const KyNangViet = lazy(() => import("./pages/KyNangViet"));
const ChamPhieu = lazy(() => import("./pages/ChamPhieu"));
const TrangLoiNgo = lazy(() => import("./pages/LoiNgo"));
const DangNhap = lazy(() => import("./pages/DangNhap").then((m) => ({ default: m.DangNhap })));
const TaiKhoan = lazy(() => import("./pages/DangNhap").then((m) => ({ default: m.TaiKhoan })));
const DaNho = lazy(() => import("./pages/LoiVao").then((m) => ({ default: m.DaNho })));
const GiaDinhLop = lazy(() => import("./pages/LoiVao").then((m) => ({ default: m.GiaDinhLop })));
const Ghep = lazy(() => import("./pages/LoiVao").then((m) => ({ default: m.Ghep })));
const HoSoCon = lazy(() => import("./pages/LoiVao").then((m) => ({ default: m.HoSoCon })));
const MayNay = lazy(() => import("./pages/LoiVao").then((m) => ({ default: m.MayNay })));
const BangTheoDoiTuan = lazy(() => import("./pages/TheoDoiTuan").then((m) => ({ default: m.BangTheoDoiTuan })));
const TrangTuanNay = lazy(() => import("./pages/TheoDoiTuan").then((m) => ({ default: m.TrangTuanNay })));

function CuonLenDau() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <NguoiDungProvider>
      <HashRouter>
        <CuonLenDau />
        <NenSong />
        <DauTrang />
        <Suspense fallback={<div className="dang-tai">Đang tải…</div>}>
        <Routes>
          <Route path="/" element={<TrangChu />} />
          <Route path="/ho-so-mau" element={<TrangHoSoMau />} />
          <Route path="/ho-so/:id" element={<TrangHoSo />} />
          <Route path="/ho-so/:id/bao-cao/:tuan" element={<BaoCaoTuan />} />
          <Route path="/nhan-su" element={<NhanSuTrang />} />
          <Route path="/nhan-su/luyen-de" element={<LuyenDe />} />
          <Route path="/nhan-su/tu-vung" element={<KhayTuVung />} />
          <Route path="/nhan-su/ky-nang-viet" element={<KyNangViet />} />
          <Route path="/nhan-su/cham-phieu" element={<ChamPhieu />} />
          <Route path="/nhan-su/loi-ngo" element={<TrangLoiNgo />} />
          <Route path="/nhan-su/theo-doi-tuan" element={<BangTheoDoiTuan />} />
          <Route path="/tuan" element={<TrangTuanNay />} />
          <Route path="/dang-nhap" element={<DangNhap />} />
          <Route path="/tai-khoan" element={<TaiKhoan />} />
          <Route path="/ho-so-con" element={<HoSoCon />} />
          <Route path="/may-nay" element={<MayNay />} />
          <Route path="/da-nho" element={<DaNho />} />
          <Route path="/ghep" element={<Ghep />} />
          <Route path="/nhan-su/gia-dinh" element={<GiaDinhLop />} />
          <Route path="*" element={<div className="dang-tai">Không tìm thấy trang này.</div>} />
        </Routes>
        </Suspense>
        <ChanTrang />
      </HashRouter>
    </NguoiDungProvider>
  );
}
