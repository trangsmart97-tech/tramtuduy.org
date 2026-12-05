// Trang chủ Trạm Tư Duy, chuyển từ ban-xem-thu/trang-chu.js (đợt 1B, cô duyệt 05/12/2026).
// Giữ nguyên hành vi; thêm phần dọn dẹp khi rời trang chủ (React gỡ trang).
// Chuyển động nhẹ; tắt khi máy đặt giảm chuyển động.
// Thanh công cụ chung: /thanh-cong-cu/thanh-cong-cu.js (tệp tĩnh, Phòng học dùng chung), dựng vào <header data-thanh-cong-cu>.

type ThanhCongCu = { dung: (dau: HTMLElement) => () => void };
declare global { interface Window { TramThanhCongCu?: ThanhCongCu } }

function napThanhCongCu(xong: (tcc: ThanhCongCu) => void) {
  if (window.TramThanhCongCu) { xong(window.TramThanhCongCu); return; }
  let the = document.querySelector<HTMLScriptElement>("script[data-thanh-cong-cu-js]");
  if (!the) {
    the = document.createElement("script");
    the.src = "/thanh-cong-cu/thanh-cong-cu.js";
    the.dataset.thanhCongCuJs = "";
    document.head.appendChild(the);
  }
  the.addEventListener("load", () => { if (window.TramThanhCongCu) xong(window.TramThanhCongCu); }, { once: true });
}

export function chayTrangChu(goc: HTMLElement): () => void {
  const don: Array<() => void> = [];
  let conChay = true;
  don.push(() => { conChay = false; });
  const nghe = (muc: EventTarget, ten: string, fn: (e: Event) => void, tuy?: AddEventListenerOptions) => {
    muc.addEventListener(ten, fn, tuy);
    don.push(() => muc.removeEventListener(ten, fn, tuy));
  };
  const giam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("co-js");
  don.push(() => document.documentElement.classList.remove("co-js"));

  // Thanh công cụ năm mục (cô chốt 05/12)
  const dauTcc = goc.querySelector<HTMLElement>("[data-thanh-cong-cu]");
  if (dauTcc) napThanhCongCu((tcc) => { if (conChay) don.push(tcc.dung(dauTcc)); });

  // Hiện dần từng khối khi cuộn tới
  const khoi = goc.querySelectorAll(".hien");
  if (giam || !("IntersectionObserver" in window)) {
    khoi.forEach((k) => k.classList.add("da-hien"));
  } else {
    const nhin = new IntersectionObserver((ds) => {
      ds.forEach((d) => { if (d.isIntersecting) { d.target.classList.add("da-hien"); nhin.unobserve(d.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    khoi.forEach((k) => nhin.observe(k));
    don.push(() => nhin.disconnect());
  }

  // Mục Hoạt động (cô 05/12): chú ong nhảy lần lượt, đậu lên tên từng trạm theo tay cuộn.
  // Ong đậu tới tên nào thì chữ trạm đó mới hiện; tên ong đang đậu sáng màu mật; vệt mật nối theo ong.
  const duong = goc.querySelector<HTMLElement>("#duong")!;
  const ong = goc.querySelector<HTMLElement>("#ong-duong")!;
  const day = goc.querySelector<HTMLElement>("#duong-day")!;
  const tram = Array.from(duong.querySelectorAll<HTMLElement>(".tram"));
  type Diem = { x: number; y: number; k?: number };
  let CO = 40, cho = false, chay = false, dang: Diem | null = null, dich: Diem = { x: 0, y: 0, k: -1 }, huong = 1, truoc = 0, dangDau = -1;
  function diemTen(t: HTMLElement): Diem {                 // góc trên, cuối chữ của tên trạm, tính trong khung .duong
    const r = document.createRange();
    r.selectNodeContents(t.querySelector("h3")!);
    const c = r.getBoundingClientRect(), d = duong.getBoundingClientRect();
    return { x: c.right - d.left - CO * 0.35, y: c.top - d.top - CO * 0.72 };
  }
  function chon() {                                        // tên trạm cuối cùng đã lên tới 60% màn hình
    const mat = window.innerHeight * 0.6; let k = -1;
    tram.forEach((t, i) => { if (t.querySelector("h3")!.getBoundingClientRect().top < mat) k = i; });
    return k;
  }
  function capNhat() {
    cho = false;
    if (!conChay) return;
    CO = ong.offsetWidth || 40;
    const k = chon();
    dich = k < 0 ? { x: duong.querySelector<HTMLElement>(".duong__vet")!.offsetLeft - CO / 2, y: -CO * 0.6 } : diemTen(tram[k]);
    dich.k = k;
    if (!dang) dang = { x: dich.x, y: dich.y };
    if (giam) {                                            // giảm chuyển động: không có ong, đường mật đầy, mọi trạm đã sáng
      day.style.height = "100%";
      tram.forEach((t) => t.classList.add("da-ghe"));
      return;
    }
    if (!chay) { chay = true; truoc = 0; requestAnimationFrame(bay); }
  }
  function bay(bayLuc: number) {
    if (!conChay || !dang) { chay = false; return; }
    const dt = truoc ? Math.min(64, bayLuc - truoc) : 16.7; truoc = bayLuc;
    const dx = dich.x - dang.x, dy = dich.y - dang.y;
    const mem = 1 - Math.pow(1 - 0.09, dt / 16.7);
    dang.x += dx * mem; dang.y += dy * mem;
    if (Math.abs(dx) > 1.5) huong = dx > 0 ? 1 : -1;
    const xa = Math.hypot(dx, dy), vong = Math.min(26, xa * 0.18);   // bay xa thì cong lên thành một cú nhảy
    ong.style.transform = "translate(" + dang.x.toFixed(1) + "px," + (dang.y - vong).toFixed(1) + "px) scaleX(" + (-huong) + ")";
    day.style.height = Math.max(0, dang.y + CO) + "px";
    const dau = xa < 10 ? (dich.k ?? -1) : -1;             // đã đậu sát tên trạm
    if (dau !== dangDau) {
      tram.forEach((t, i) => {
        t.classList.toggle("ong-dau", i === dau);
        if (i <= dau) t.classList.add("da-ghe");
        if ((dich.k ?? -1) >= 0 && i > (dich.k ?? -1)) t.classList.remove("da-ghe");
      });
      dangDau = dau;
    }
    if (xa > 0.4) requestAnimationFrame(bay); else chay = false;
  }
  ong.classList.add("ong--nhay");
  if (giam) ong.style.display = "none";
  nghe(window, "scroll", () => { if (!cho) { cho = true; requestAnimationFrame(capNhat); } }, { passive: true });
  nghe(window, "resize", () => { dang = null; capNhat(); });
  nghe(window, "load", capNhat);
  capNhat();

  // Trang chạy trong HashRouter: liên kết neo cùng trang (#hoat-dong…) cuộn tới khối, không đổi đường dẫn.
  nghe(goc, "click", (e) => {
    const a = (e.target as HTMLElement).closest("a"); if (!a || e.defaultPrevented) return;
    const h = a.getAttribute("href") || "";
    if (!h.startsWith("#") || h.startsWith("#/")) return;
    e.preventDefault();
    if (h === "#dau") { window.scrollTo({ top: 0, behavior: giam ? "auto" : "smooth" }); return; }
    const dich = goc.querySelector<HTMLElement>(h);
    if (!dich) return;
    dich.scrollIntoView({ behavior: giam ? "auto" : "smooth", block: "start" });
    if (h === "#noi-dung") { dich.setAttribute("tabindex", "-1"); dich.focus({ preventScroll: true }); }
  });

  // Từ trang khác (Phòng học…) bấm "Toán Tư Duy" thì tới "#/?toi=toan": cuộn tới khối đó rồi trả đường dẫn về "#/".
  // Cũng chạy khi đang ở sẵn trang chủ mà địa chỉ đổi sang "#/?toi=…" (React không gỡ trang, nên nghe hashchange).
  function toiKhoi() {
    const toi = /^#\/\?toi=([a-z-]+)$/.exec(location.hash);
    const khoiToi = toi ? goc.querySelector<HTMLElement>("#" + toi[1]) : null;
    if (!khoiToi) return;
    history.replaceState(history.state, "", location.pathname + location.search + "#/");
    requestAnimationFrame(() => requestAnimationFrame(() => khoiToi.scrollIntoView({ block: "start" })));
  }
  toiKhoi();
  nghe(window, "hashchange", toiKhoi);

  // Trang con chưa lên mạng (trang Tuyển sinh chinh phục lớp 6, chính sách bảo mật đang chờ cô duyệt):
  // tạm trỏ Zalo / ẩn. Khi phiên Trang đích đẩy hai trang này lên, xoá đường dẫn tương ứng khỏi CHUA_LEN.
  // (Không dò bằng fetch vì trang 404 để lại lỗi trong console.)
  const ZALO = "https://zalo.me/0703091449";
  const CHUA_LEN = ["/chinh-phuc-lop-6/", "https://tramtuduy.org/chinh-phuc-lop-6/", "/luyen-thi-lop-6/", "/chinh-sach-bao-mat/"];
  CHUA_LEN.forEach((duongDan) => {
    goc.querySelectorAll<HTMLAnchorElement>(`a[href^="${duongDan}"]`).forEach((a) => {
      if (duongDan === "/chinh-sach-bao-mat/") a.remove();
      else { a.href = ZALO; a.rel = "noopener"; }
    });
  });

  return () => { don.forEach((f) => f()); };
}
