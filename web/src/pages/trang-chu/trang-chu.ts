// Trang chủ Trạm Tư Duy (bản cô duyệt 04/12/2026), chuyển từ ban-xem-thu/trang-chu.js.
// Giữ nguyên hành vi; thêm phần dọn dẹp khi rời trang chủ (React gỡ trang).
// Chuyển động nhẹ; tắt khi máy đặt giảm chuyển động.
export function chayTrangChu(goc: HTMLElement): () => void {
  const don: Array<() => void> = [];
  const nghe = (muc: EventTarget, ten: string, fn: (e: Event) => void, tuy?: AddEventListenerOptions) => {
    muc.addEventListener(ten, fn, tuy);
    don.push(() => muc.removeEventListener(ten, fn, tuy));
  };
  const giam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("co-js");
  don.push(() => document.documentElement.classList.remove("co-js"));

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

  // Thanh trên có viền mảnh khi đã cuộn
  const dau = goc.querySelector<HTMLElement>("#dau")!;
  // Chú ong bay dọc con đường sáu trạm; vệt vàng nối theo sau
  const duong = goc.querySelector<HTMLElement>("#duong")!;
  const ong = goc.querySelector<HTMLElement>("#ong-duong")!;
  const day = goc.querySelector<HTMLElement>("#duong-day")!;
  let cho = false;
  // Từng trạm: chữ mở theo đầu chú ong (mũi ong ở khoảng y + 34)
  const tram = Array.from(duong.querySelectorAll<HTMLElement>(".tram"));
  function moChu(dauOng: number) {
    tram.forEach((t) => {
      const dinh = t.offsetTop;
      t.classList.toggle("da-toi", dauOng >= dinh + 22);
      t.classList.toggle("da-qua", dauOng >= dinh + t.offsetHeight + 48);
      Array.from(t.children as HTMLCollectionOf<HTMLElement>).forEach((c) => {
        c.style.setProperty("--lo", Math.max(0, dauOng - dinh - c.offsetTop + 48) + "px");
      });
    });
  }
  function capNhat() {
    cho = false;
    dau.classList.toggle("cuon", window.scrollY > 8);
    const h = duong.getBoundingClientRect();
    const mat = window.innerHeight * 0.55;
    const tile = Math.min(1, Math.max(0, (mat - h.top) / h.height));
    const y = tile * (h.height - 40);
    if (!giam) ong.style.top = y + "px";
    day.style.height = (giam ? h.height : y) + "px";
    moChu(giam ? Infinity : y + 34);
  }
  nghe(window, "scroll", () => { if (!cho) { cho = true; requestAnimationFrame(capNhat); } }, { passive: true });
  nghe(window, "resize", capNhat);
  capNhat();
  if (giam) ong.style.display = "none";

  // Nút ba gạch (iPad dọc, điện thoại): mở danh mục toàn màn hình; chạm tên mục có bảng con thì mở bảng con
  const menu = goc.querySelector<HTMLElement>("#menu")!;
  const nut = goc.querySelector<HTMLElement>("#nut-menu")!;
  const hep = window.matchMedia("(max-width: 833px)");
  function dongMenu() { nut.setAttribute("aria-expanded", "false"); menu.classList.remove("mo-ra"); document.body.style.overflow = ""; }
  nghe(nut, "click", () => {
    const mo = nut.getAttribute("aria-expanded") !== "true";
    nut.setAttribute("aria-expanded", String(mo));
    menu.classList.toggle("mo-ra", mo);
    document.body.style.overflow = mo ? "hidden" : "";
  });
  nghe(menu, "click", (e) => {
    const a = (e.target as HTMLElement).closest("a"); if (!a) return;
    const muc = a.closest(".muc");
    if (hep.matches && a.classList.contains("muc__ten") && muc?.querySelector(".bang")) {
      e.preventDefault(); muc.classList.toggle("mo-con"); return;
    }
    dongMenu(); (document.activeElement as HTMLElement | null)?.blur();
  });
  nghe(hep, "change", () => { if (!hep.matches) dongMenu(); });
  don.push(() => { document.body.style.overflow = ""; });
  // Esc đóng bảng đang mở
  nghe(document, "keydown", (e) => { if ((e as KeyboardEvent).key === "Escape" && menu.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); });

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

  // Trang con chưa lên mạng (trang đích luyện thi lớp 6, chính sách bảo mật): tạm trỏ Zalo / ẩn,
  // tự trở lại đúng đường dẫn khi trang đó đã có.
  const ZALO = "https://zalo.me/0703091449";
  let huy = false;
  don.push(() => { huy = true; });
  const kiem = (duongDan: string, khiThieu: (a: HTMLAnchorElement) => void) => {
    const ds = Array.from(goc.querySelectorAll<HTMLAnchorElement>(`a[href^="${duongDan}"]`));
    if (!ds.length) return;
    fetch(duongDan, { method: "HEAD", cache: "no-store" })
      .then((r) => { if (!huy && !r.ok) ds.forEach(khiThieu); })
      .catch(() => {});
  };
  kiem("/luyen-thi-lop-6/", (a) => { a.href = ZALO; a.rel = "noopener"; });
  kiem("/chinh-sach-bao-mat/", (a) => { a.remove(); });

  return () => { don.forEach((f) => f()); };
}
