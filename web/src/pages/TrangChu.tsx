import { useLayoutEffect, useRef } from "react";
import noiDung from "./trang-chu/noi-dung.html?raw";
import cssTrangChu from "./trang-chu/trang-chu.css?raw"; // ?raw: giữ nguyên CSS đã duyệt (bộ rút gọn của Vite làm rơi backdrop-filter)
import { chayTrangChu } from "./trang-chu/trang-chu";

// Trang chủ mới, cô Trang duyệt toàn bộ 04/12/2026.
// Nguồn: 11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/ban-xem-thu (index.html, trang-chu.css, trang-chu.js).
// Giữ nguyên chữ và giao diện: chèn đúng phần thân trang và CSS của bản xem thử.
// Khi đang ở trang chủ, tạm tắt CSS chung của cổng (index.css, scrollcraft.css…) để trang hiện đúng như bản duyệt;
// rời trang chủ thì bật lại. Thanh trên, nền và chân trang cũ của cổng tự ẩn ở trang chủ (Khung.tsx, NenSong.tsx).
export default function TrangChu() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const kieu = document.createElement("style");
    kieu.dataset.trangChu = "";
    kieu.textContent = cssTrangChu;
    const tat = Array.from(document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style'))
      .filter((el) => !(el instanceof HTMLLinkElement && el.href.includes("fonts.googleapis.com")) && !el.disabled);
    tat.forEach((el) => { el.disabled = true; });
    document.head.appendChild(kieu);
    // Thanh công cụ chung (đợt 1B, 05/12): CSS tĩnh dùng chung với Phòng học, gắn sau khi đã tắt CSS của cổng
    const kieuTcc = document.createElement("link");
    kieuTcc.rel = "stylesheet";
    kieuTcc.href = "/thanh-cong-cu/thanh-cong-cu.css";
    document.head.appendChild(kieuTcc);
    const tieuDeCu = document.title;
    document.title = "Trạm Tư Duy · Xây nền trí tuệ, mở tầm nhìn hệ thống";
    const don = ref.current ? chayTrangChu(ref.current) : () => {};
    return () => {
      don();
      kieu.remove();
      kieuTcc.remove();
      tat.forEach((el) => { el.disabled = false; });
      document.title = tieuDeCu;
    };
  }, []);
  return <div className="trang-chu-moi" ref={ref} dangerouslySetInnerHTML={{ __html: noiDung }} />;
}
