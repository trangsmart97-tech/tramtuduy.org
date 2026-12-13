/* Thanh công cụ chung của Trạm Tư Duy (cô Trang chốt 05/12/2026). Đi cùng thanh-cong-cu.css.
   Cách gắn vào một trang bất kỳ (trang chủ, Phòng học, luyende, luyennghe, toan):
     <link rel="stylesheet" href="thanh-cong-cu.css">
     <header class="tcc" data-thanh-cong-cu data-dang-o="phong-hoc"></header>
     <script src="thanh-cong-cu.js"></script>      (đặt ngay sau thẻ header để thanh hiện liền)
   Tuỳ chọn trên thẻ header (bỏ trống thì dùng địa chỉ thật trên tramtuduy.org):
     data-dang-o     trang đang xem: trang-chu | tram | chuong-trinh | tuyen-sinh | phong-hoc | dang-nhap
     data-trang-chu  địa chỉ trang chủ        (mặc định https://tramtuduy.org/)
     data-phong-hoc  địa chỉ Phòng học        (mặc định https://tramtuduy.org/phong-hoc/)
     data-dang-nhap  địa chỉ đăng nhập        (mặc định https://tramtuduy.org/#/dang-nhap)
     data-tuyen-sinh trang khoá đang tuyển     (mặc định https://tramtuduy.org/chinh-phuc-lop-6/)
     data-hinh       thư mục ảnh logo và ong  (mặc định https://tramtuduy.org/trang-chu/hinh/)
   Chương trình: Toán → toan.tramtuduy.org, Chinh phục lớp 6 → trang khoá; Viết, Ngữ pháp tạm nhảy khối trang chủ (chưa có trang con).
   Tuyển sinh → trang khoá Chinh phục lớp 6 (06/12, thay Zalo; nút hẹn Zalo chỉ ở cuối trang khoá).
   LỐI VÀO BA NHÓM (cô Trang duyệt 09/12): nút vàng cuối thanh đổi theo máy (cookie chung ttd-loai, ttd-ten do trang "Máy này là máy nào" ghi):
     máy khách → "Hẹn tư vấn" (Zalo cô Trang) · máy ba mẹ → "Hồ sơ của <tên>" (#/ho-so-con: thẳng tới hồ sơ học tập của con; "Trang ba mẹ" → #/tai-khoan) · máy học → "Vào học, <tên>" (Phòng học)
     · máy của cô → "Bàn làm việc". "Đăng nhập" là một lối đơn, chỉ hiện trên máy khách. Không còn trang Đăng ký.
     Điện thoại: nút vàng đứng trên thanh thay chỗ nút Phòng học.
   PHÒNG HỌC ▾ (bản đề xuất 08/12, chờ cô duyệt): ba ô lớn Bài của bạn · Phòng thi · Hồ sơ học tập, dải dưới: Phòng học của bạn, Luyện nghe, Luyện từ vựng (cô Trang 10/12).
     data-phong      ô đang xem trong Phòng học: bai | thi | ho-so | phong (tô "Bạn đang ở đây"); bỏ trống thì đoán theo tên trang luyende
     data-vai        khach | hoc-sinh (bỏ trống: tự đoán — có mã luyende hoặc phiên đăng nhập Supabase trên máy là học sinh)
     data-phong-thi  địa chỉ Phòng thi (mặc định <luyende>phong-thi.html)
     data-luyende    gốc luyende (mặc định https://luyende.tramtuduy.org/) · data-luyennghe (mặc định https://luyennghe.tramtuduy.org/)
     data-tu-vung    phòng Từ vựng (mặc định <trang chủ>tu-vung/, cùng tên miền nên mã học sinh đi theo cookie ttd-ma)
     data-can-giup   "khong" thì trang học này không có nút "Cần giúp? Nhắn cô Trang"
   NÚT "CẦN GIÚP? NHẮN CÔ TRANG" (phản hồi học sinh buổi hướng dẫn 13/12 16:30: 3/7 em không tìm thấy): nút cố định góc dưới phải,
     tự có ở MỌI trang học (data-dang-o="phong-hoc"): Phòng học, Từ vựng, Hồ sơ, luyende (Bài của bạn, Phòng thi, Hồ sơ, thi), luyennghe.
     Trang không có thanh (Tầng 3): <script src=".../thanh-cong-cu.js" data-chi-can-giup defer></script> + thanh-cong-cu.css, chỉ gắn nút.
     Nút mở Zalo ở thẻ mới (bạn không mất bài đang làm); tự nâng lên trên thanh đáy cố định (.phong-chan, #dieu-huong, [data-tcc-chan]);
     trên iPad, điện thoại thì ẩn khi bạn đang gõ vào ô làm bài. */
(function () {
 // ===== Nút "Cần giúp? Nhắn cô Trang" (S3, 13/12) =====
 function ganCanGiup() {
  if (!document.body || document.querySelector(".tcc-giup")) return function () {};
  var a = document.createElement("a");
  a.className = "tcc-giup";
  a.href = "https://zalo.me/0703091449";
  a.target = "_blank"; a.rel = "noopener";
  a.setAttribute("data-tcc-thang", "");               // đi thẳng Zalo, không hiện lời mời ba mẹ
  a.setAttribute("aria-label", "Cần giúp? Nhắn cô Trang qua Zalo, mở ở thẻ mới");
  a.innerHTML = '<span class="tcc-giup__hinh" aria-hidden="true">?</span><span class="tcc-giup__chu" aria-hidden="true">Cần giúp? <b>Nhắn cô Trang</b></span>';
  document.body.appendChild(a);
  document.documentElement.classList.add("tcc-co-giup");
  // Thanh đáy cố định của trang (nút Nộp bài, Câu tiếp…): nút đứng ngay trên thanh, không che.
  // Nút, ô làm bài của trang cuộn tới dưới nút: nút thu gọn thành vòng tròn "?"; vẫn chạm thì tạm ẩn tới khi cuộn qua.
  var CHAN = ".phong-chan, #dieu-huong, [data-tcc-chan]", cho = false, rongDu = 0;
  var BAM = 'a[href], button, input, textarea, select, summary, label, [role=button], [tabindex]:not([tabindex="-1"])';
  function cham(x1, y1, x2, y2) {
   var diem = [[x1 + 4, y1 + 4], [x2 - 4, y1 + 4], [x1 + 4, y2 - 4], [x2 - 4, y2 - 4], [(x1 + x2) / 2, (y1 + y2) / 2], [(x1 + x2) / 2, y1 + 4], [(x1 + x2) / 2, y2 - 4]];
   for (var i = 0; i < diem.length; i++) {
    var ds = document.elementsFromPoint ? document.elementsFromPoint(diem[i][0], diem[i][1]) : [];
    for (var j = 0; j < ds.length; j++) {
     var e = ds[j];
     if (e === a || a.contains(e) || e === document.body || e === document.documentElement) continue;
     if (e.closest && e.closest(BAM)) return true;
    }
   }
   return false;
  }
  function nang() {
   cho = false;
   var cao = 0, H = window.innerHeight;
   Array.prototype.forEach.call(document.querySelectorAll(CHAN), function (c) {
    var r = c.getBoundingClientRect();
    if (r.height && r.top < H && r.bottom >= H - 4) cao = Math.max(cao, H - r.top);
   });
   cao = Math.round(cao) + "px";
   if (a.style.getPropertyValue("--tcc-giup-nang") !== cao) a.style.setProperty("--tcc-giup-nang", cao);
   var r = a.getBoundingClientRect();
   if (!a.classList.contains("tcc-giup--gon") && !a.classList.contains("tcc-giup--nhuong")) rongDu = r.width;
   var rong = rongDu || r.width, gon = false, nhuong = false;
   if (cham(r.right - rong, r.top, r.right, r.bottom)) {
    gon = true;
    if (cham(r.right - r.height, r.top, r.right, r.bottom)) nhuong = true;
   }
   if (document.activeElement === a) { gon = false; nhuong = false; }   // đang chọn bằng bàn phím: luôn hiện đủ
   a.classList.toggle("tcc-giup--gon", gon);
   a.classList.toggle("tcc-giup--nhuong", nhuong);
  }
  function hen() { if (!cho) { cho = true; requestAnimationFrame(nang); } }
  window.addEventListener("scroll", hen, { passive: true });
  window.addEventListener("resize", hen);
  var mo = window.MutationObserver ? new MutationObserver(function (ds) { for (var i = 0; i < ds.length; i++) if (ds[i].target !== a && !a.contains(ds[i].target)) return hen(); }) : null;
  if (mo) mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
  nang();
  window.addEventListener("load", hen);
  // iPad, điện thoại: bàn phím hiện lên thì nút nổi theo, có thể che ô đang gõ. Ẩn nút khi đang gõ.
  var camUng = window.matchMedia("(hover: none), (pointer: coarse)");
  function laO(e) { return e && e.matches && e.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=''], [contenteditable=true]"); }
  function vao(ev) { if (camUng.matches && laO(ev.target)) a.classList.add("tcc-giup--an"); }
  function ra() { setTimeout(function () { if (!laO(document.activeElement)) a.classList.remove("tcc-giup--an"); }, 120); }
  document.addEventListener("focusin", vao);
  a.addEventListener("focus", hen); a.addEventListener("blur", hen);
  document.addEventListener("focusout", ra);
  return function () {
   window.removeEventListener("scroll", hen); window.removeEventListener("resize", hen);
   document.removeEventListener("focusin", vao); document.removeEventListener("focusout", ra);
   if (mo) mo.disconnect();
   a.remove(); document.documentElement.classList.remove("tcc-co-giup");
  };
 }
 // Trang không có thanh công cụ (Tầng 3): chỉ gắn nút, không chạy phần còn lại.
 var theDau = document.currentScript;
 if (theDau && theDau.hasAttribute("data-chi-can-giup")) {
  if (document.body) ganCanGiup(); else document.addEventListener("DOMContentLoaded", ganCanGiup);
  return;
 }
 // Trang thường: tự dựng khi tải. Trang React (trang chủ thật): gọi window.TramThanhCongCu.dung(theHeader), nhận lại hàm dọn.
 function dung(dau) {
  if (!dau || dau.getAttribute("data-da-dung")) return function () {};
  dau.setAttribute("data-da-dung", "1");
  var don = [];
  function nghe(muc, ten, fn, tuy) { muc.addEventListener(ten, fn, tuy); don.push(function () { muc.removeEventListener(ten, fn, tuy); }); }

  var d = dau.dataset;
  var dangO = d.dangO || "";
  // Bản xem thử trên máy (localhost, *.localhost): mọi nút ở lại bản đang thử, không nhảy sang web thật (cô Trang 09/12).
  var thu = /(^|\.)localhost$/.test(location.hostname) && !d.trangChu ? location.origin + "/" : "";
  var trangChu = d.trangChu || thu || "https://tramtuduy.org/";
  // Ở trang chủ thì nhảy tại chỗ (#toan). Trang khác thì về trang chủ kèm "#/?toi=toan" (trang chủ thật chạy HashRouter, "#toan" sẽ bị hiểu là đường dẫn).
  function toi(ma) { return dangO === "trang-chu" ? "#" + ma : trangChu + "#/?toi=" + ma; }
  var phongHoc = d.phongHoc || (thu ? thu + "phong-hoc/index.html" : "https://tramtuduy.org/phong-hoc/");
  var dangNhap = d.dangNhap || trangChu + "#/dang-nhap";
  var hinh = d.hinh || "https://tramtuduy.org/trang-chu/hinh/";
  var tuyenSinh = d.tuyenSinh || "https://tramtuduy.org/chinh-phuc-lop-6/";
  var ZALO = "https://zalo.me/0703091449";
  var luyende = d.luyende || "https://luyende.tramtuduy.org/";
  var luyennghe = d.luyennghe || "https://luyennghe.tramtuduy.org/";
  var tuVung = d.tuVung || trangChu + "tu-vung/" + (thu ? "index.html" : "");
  var phongThi = d.phongThi || luyende + "phong-thi.html";
  // Phòng trải nghiệm (QĐ-081, 12/12): Thử học tuần 1, Đăng ký đánh giá đầu vào (trang tĩnh trên tramtuduy.org).
  // Hợp tác: cô Trang 12/12 bỏ trang riêng, đối tác nhắn thẳng Zalo cô Trang.
  var duoi = thu ? "index.html" : "";
  var traiNghiem = trangChu + "trai-nghiem/" + duoi, hopTac = ZALO, dangKyDg = trangChu + "dang-ky-danh-gia/" + duoi;
  var hoSo = d.hoSo || trangChu + "hoc-sinh/ho-so/hanh-trinh/" + (thu ? "index.html" : ""); // Hành trình (hướng A, cô Trang 08/12); hồ sơ bản 2 là "Ba mẹ xem"
  // Ô đang ở: lấy data-phong; không có thì đoán theo tên trang luyende (khỏi sửa từng trang của phiên khác)
  function doanPhong() {
   if (d.phong) return d.phong;
   var p = location.pathname;
   if (/(phong-thi|\/thi)\.html$/.test(p)) return "thi";
   if (/ho-so\.html$/.test(p) || /\/hoc-sinh\/ho-so\//.test(p)) return "ho-so";
   if (/tang3\.html$/.test(p) || (/luyende\./.test(location.hostname) && /\/(index\.html)?$/.test(p))) return "bai";
   return dangO === "phong-hoc" ? "phong" : "";
  }
  var oPhong = doanPhong();

  // Máy này là máy nào: chỉ đọc máy này, không gọi máy chủ (thanh phải hiện tức thì).
  // 1. cookie chung ttd-loai (hoc | bame | co) do trang "Máy này là máy nào" ghi; 2. máy cũ chưa chọn: phiên đăng nhập Supabase
  // trên tramtuduy.org ("sb-…-auth-token") là máy ba mẹ, mã học sinh ("luyende-ma", cookie ttd-ma) là máy học; 3. còn lại là khách.
  function docCookie(ten) { var m = document.cookie.match(new RegExp("(?:^|;\\s*)" + ten + "=([^;]*)")); return m ? m[1] : ""; }
  function doanMay() {
   if (d.vai === "khach") return "khach";
   var c = docCookie("ttd-loai");
   if (c === "hoc" || c === "bame" || c === "co") return c;
   try {
    // Máy đã có mã riêng của con (đã bấm "Mở phòng học của con trên máy này") là máy học, kể cả khi ba mẹ cũng đăng nhập ở đây.
    if (/^[a-z0-9]{24,64}$/.test(localStorage.getItem("luyende-ma") || "")) return "hoc";
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || "")) return "bame";
   } catch (loi) { /* trình duyệt chặn lưu */ }
   if (/^[a-z0-9]{24,64}$/.test(docCookie("ttd-ma"))) return "hoc";
   return d.vai === "hoc-sinh" ? "hoc" : "khach";
  }
  var may = doanMay();
  // Ghi lại cookie loại máy và tên gọi MỖI lần mở trang (sửa lỗi 12/12, review #15): Safari chỉ giữ cookie do trang ghi 7 ngày
  // kể từ lần ghi cuối. Hết hạn thì máy ba mẹ có thể bị nhận nhầm thành máy học, máy học thành khách.
  (function () {
   var them = "; path=/; max-age=34560000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + (/(^|\.)tramtuduy\.org$/.test(location.hostname) ? "; domain=.tramtuduy.org" : "");
   var l = docCookie("ttd-loai"), t = docCookie("ttd-ten");
   if (l === "hoc" || l === "bame" || l === "co") document.cookie = "ttd-loai=" + l + them;
   if (t && t.length <= 200) document.cookie = "ttd-ten=" + t + them;
  })();
  var khach = may === "khach";
  window.__tccKhach = khach;   // lời mời Zalo lịch sự chỉ dành cho khách mới
  var tenCon = ""; try { tenCon = decodeURIComponent(docCookie("ttd-ten")); } catch (loi) { /* bỏ qua */ }
  var NUT = may === "hoc" ? { ten: tenCon ? "Vào học, " + tenCon : "Vào học", href: phongHoc }
          : may === "bame" ? { ten: "Hồ sơ của " + (tenCon || "con"), href: trangChu + "#/ho-so-con" }
          : may === "co" ? { ten: "Bàn làm việc", href: trangChu + "#/nhan-su" }
          : { ten: "Hẹn tư vấn", href: ZALO };
  var phongHocMo = khach ? phongHoc + (phongHoc.indexOf("?") < 0 ? "?" : "&") + "mau=1" : phongHoc;   // khách đi thẳng vào Phòng học mẫu

  // Đề có giờ sắp tới (lấy từ khung chương trình v2; trang nào có LICH_KHUNG thì dùng luôn bản đó)
  var DE_GIO = [{ ten: "Đề đầu vào", mo: "2026-12-09T19:45:00+07:00" }];
  var L = window.LICH_KHUNG;
  ((L && L.moc) || [
   { ten: "Mốc 1", mo: "2027-01-09T14:30:00+07:00" }, { ten: "Mốc 2", mo: "2027-01-30T14:30:00+07:00" },
   { ten: "Mốc 3", mo: "2027-03-13T14:30:00+07:00" }, { ten: "Mốc 4", mo: "2027-04-10T14:30:00+07:00" },
   { ten: "Mốc 5", mo: "2027-05-01T14:30:00+07:00" }]).forEach(function (m) { DE_GIO.push({ ten: m.ten, mo: m.mo }); });
  var THU = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
  function hai(n) { return ("0" + n).slice(-2); }
  function deSapToi() {
   var bay = Date.now(), gan = null;
   DE_GIO.forEach(function (x) { var t = new Date(x.mo).getTime(); if (t + 3 * 3600e3 > bay && (!gan || t < gan.t)) gan = { ten: x.ten, t: t }; });
   if (!gan) return "Thi thử chặng 2: tám tuần đề bấm giờ";
   var n = new Date(gan.t);
   return "Sắp tới: " + gan.ten + " · " + THU[n.getDay()] + " " + hai(n.getDate()) + "/" + hai(n.getMonth() + 1) + ", " + hai(n.getHours()) + ":" + hai(n.getMinutes());
  }

  // Ba ô của Phòng học (cô Trang gợi ý 08/12; ba nhóm theo quyết định hồ sơ 07/12). Khách đi vào bản mẫu của từng trang.
  var PHONG = [
   { ma: "bai", ten: "Bài của bạn", hinh: "bai", href: luyende + (khach ? "?xem-mau=1" : ""),
     phu: khach ? "Xem một tuần mẫu: 8 phiếu, Tầng 3 mỗi môn" : "Việc tuần này: phiếu, Tầng 3, Cốt lõi",
     nut: khach ? { ten: "Làm thử Tầng 3", href: luyende + "tang3.html?de=tang3-tuan-1-toan-1&khach=1" } : { ten: "Bắt đầu bài hôm nay", href: luyende + "?hom-nay=1" } },
   { ma: "thi", ten: "Phòng thi", hinh: "thi", href: phongThi, phu: "Đề đầu vào, 5 Mốc, thi thử chặng 2", dong: deSapToi(),
     nut: { ten: "Lịch thi cả khoá", href: phongThi + "#lich-thi" } },   // phản hồi học sinh 13/12: đưa lịch thi lên chỗ dễ thấy
   { ma: "ho-so", ten: "Hồ sơ học tập", hinh: "ho-so", href: hoSo, phu: khach ? "Xem hồ sơ mẫu của bạn An" : "Đã làm được gì, đang ở đâu, chỗ cần gỡ" }
  ];
  function bangPhong() {
   var h = '<div class="tcc__bang tcc__bang--phong" id="tcc-bang-phong-hoc"><div class="tcc__bang-hang tcc__ph">';
   if (khach) h += '<p class="tcc__ph-khach"><span>Bạn đang xem bản mẫu. Học sinh của Trạm đăng nhập để thấy bài của mình.</span>' +
     '<a href="' + e(dangNhap) + '">Đăng nhập</a></p>';
   h += '<ul class="tcc__ph-o3">';
   PHONG.forEach(function (o) {
    var dangDay = oPhong === o.ma;
    h += '<li class="tcc__ph-o' + (dangDay ? " tcc__ph-o--day" : "") + '">' +
      '<a class="tcc__ph-lien" href="' + e(o.href) + '"' + (dangDay ? ' aria-current="page"' : "") + '>' +
      '<img src="' + e(hinh) + 'icon-phong/' + o.hinh + '.webp" alt="" width="56" height="56" loading="lazy">' +
      '<span class="tcc__ph-chu"><span class="tcc__ph-ten">' + e(o.ten) + (khach ? '<em class="tcc__ph-mau">Mẫu</em>' : "") + '</span>' +
      '<span class="tcc__ph-phu">' + e(o.phu) + '</span>' + (o.dong ? '<span class="tcc__ph-dong">' + e(o.dong) + '</span>' : "") +
      (dangDay ? '<span class="tcc__ph-day">Bạn đang ở đây</span>' : "") + '</span></a>' +
      (o.nut ? '<a class="tcc__ph-nut" href="' + e(o.nut.href) + '">' + e(o.nut.ten) + ' <span aria-hidden="true">→</span></a>' : "") + '</li>';
   });
   h += '</ul><div class="tcc__ph-duoi">' +
     '<a class="tcc__ph-nho' + (oPhong === "phong" ? " tcc__ph-nho--day" : "") + '" href="' + e(phongHocMo) + '"' + (oPhong === "phong" ? ' aria-current="page"' : "") + '><img src="' + e(hinh) + 'icon-phong/tram.webp" alt="" width="32" height="32" loading="lazy">' + (khach ? "Phòng học mẫu: một tuần ở Trạm" : "Phòng học của bạn: lịch tuần, mọi phòng") + '</a>' +
     '<a class="tcc__ph-nho" href="' + e(luyennghe) + '"><img src="' + e(hinh) + 'icon-phong/nghe.webp" alt="" width="32" height="32" loading="lazy">Luyện nghe mỗi ngày</a>' +
     '<a class="tcc__ph-nho" href="' + e(tuVung) + '"><img src="' + e(hinh) + 'icon-phong/tu-vung.webp" alt="" width="32" height="32" loading="lazy">Luyện từ vựng mỗi ngày</a>' +
     '</div></div></div>';
   return h;
  }

  // Năm mục cô chốt. Mục có "cot" là mục có ▾.
  var MUC = [
    { ma: "tram", ten: "Trạm Tư Duy", cot: [
      { nhan: "Về Trạm Tư Duy", lien: [
        { ten: "Triết lý giáo dục", href: toi("ve-tram") },
        { ten: "Hoạt động", href: toi("hoat-dong") },
        { ten: "Hợp tác cùng Trạm Tư Duy", phu: "Mời anh chị kết nối với cô Trang qua Zalo 070 3091 449", href: hopTac, doiTac: true } ] } ] },
    { ma: "chuong-trinh", ten: "Chương trình", cot: [
      { nhan: "Bốn chương trình đào tạo nổi bật", lien: [
        { ten: "Toán Tư Duy", href: "https://toan.tramtuduy.org/" },
        { ten: "Kỹ năng Viết và Cảm thụ", href: toi("viet") },
        { ten: "Ngữ pháp tiếng Anh cho kỹ năng Đọc và Viết", href: toi("anh") },
        { ten: "Chinh phục lớp 6 chất lượng cao", href: tuyenSinh } ] },
      { nhan: "Ở Trạm", lien: [
        { ten: "Cách học ở Trạm", href: toi("mot-tuan") } ] } ] },
    { ma: "tuyen-sinh", ten: "Tuyển sinh", cot: [
      { nhan: "Đang tuyển sinh", lien: [
        { ten: "Chinh phục lớp 6 chất lượng cao", phu: "Khoá 2026–2027 · hành trình và cách học", href: tuyenSinh },
        { ten: "Phòng trải nghiệm", phu: "Thử học trọn tuần 1 khoá Chinh phục lớp 6 chất lượng cao, miễn phí, không cần tài khoản", href: traiNghiem },
        { ten: "Đăng ký đánh giá đầu vào", phu: "Cột mốc số 0: hiểu điểm xuất phát của con, đặt lịch cùng cô Trang", href: dangKyDg } ] } ] },
    { ma: "phong-hoc", ten: "Phòng học", href: phongHoc },
    // Lối vào ba nhóm (09/12): Đăng nhập là một lối đơn, chỉ máy khách thấy. Nút vàng cuối thanh đổi theo máy.
    { ma: "dang-nhap-don", ten: khach ? "Đăng nhập" : may === "bame" ? "Trang ba mẹ" : "", href: khach ? dangNhap : trangChu + "#/tai-khoan" },   // ba mẹ: mã QR, máy học của con
    { ma: "dang-ky", ten: NUT.ten, href: NUT.href }
  ];

  // Máy học (09/12): Phòng học đứng đầu danh mục; mở danh mục trên điện thoại thì chỉ Phòng học mở sẵn, hai nhóm cho khách gập lại.
  if (may === "hoc") MUC.sort(function (x, y) { return (y.ma === "phong-hoc") - (x.ma === "phong-hoc"); });

  // ===== Dải "Học thử tuần 1" (Phòng trải nghiệm, QĐ-081, 12/12) =====
  // Chỉ máy khách thấy, ngay dưới thanh, ở sáu chặng của tuần 1. Nói nhẹ rằng bài làm thử không được lưu, chặng này là chặng mấy,
  // chặng kế tiếp; chặng cuối mở hai lối: Đăng ký đánh giá đầu vào, Hợp tác. Ghi dấu chặng đã ghé vào cookie ttd-thu-da
  // (chỉ là dấu đường đi trên máy này, để trang Thử học tuần 1 đánh ✓; không gửi đi đâu).
  var CHANG = [
   { ten: "Phòng học", href: phongHoc + (phongHoc.indexOf("?") < 0 ? "?" : "&") + "mau=1" },
   { ten: "Luyện nghe", href: luyennghe },
   { ten: "Từ vựng", href: tuVung + (tuVung.indexOf("?") < 0 ? "?" : "&") + "khach=1" },
   { ten: "Luyện đề", href: luyende + "?xem-mau=1" },
   { ten: "Tầng 3", href: luyende + "tang3.html?de=tang3-tuan-1-toan-1&khach=1" },
   { ten: "Hồ sơ học tập", href: hoSo }
  ];
  function changNay() {
   var h = location.hostname, p = location.pathname;
   if (/^luyennghe\./.test(h)) return 2;
   if (/^luyende\./.test(h)) return /tang3\.html$/.test(p) ? 5 : 4;
   if (/\/phong-hoc\//.test(p)) return 1;
   if (/\/tu-vung\//.test(p)) return 3;
   if (/\/hoc-sinh\/ho-so\//.test(p)) return 6;
   return 0;
  }
  function daiThu() {
   var k = khach ? changNay() : 0;
   if (!k) return function () {};
   try {
    var cu = (docCookie("ttd-thu-da") || "").split(".").filter(function (x) { return /^[1-6]$/.test(x); });
    if (cu.indexOf(String(k)) < 0) cu.push(String(k));
    document.cookie = "ttd-thu-da=" + cu.sort().join(".") + "; path=/; max-age=2592000; SameSite=Lax" +
      (/(^|\.)tramtuduy\.org$/.test(location.hostname) ? "; Secure; domain=.tramtuduy.org" : "");
   } catch (loi) { /* trình duyệt chặn cookie: bỏ qua */ }
   var ke = CHANG[k], nut = k < 6
     ? '<a class="tcc-thu__ke" href="' + e(ke.href) + '">Chặng ' + (k + 1) + ': ' + e(ke.ten) + ' <span aria-hidden="true">→</span></a>'
     : '<a class="tcc-thu__ke" href="' + e(dangKyDg) + '">Đăng ký đánh giá đầu vào</a><a class="tcc-thu__phu" href="' + e(hopTac) + '" rel="noopener" data-loi-moi="doi-tac">Hợp tác: Zalo cô Trang</a>';
   var dai = document.createElement("aside");
   dai.className = "tcc-thu"; dai.setAttribute("aria-label", "Học thử tuần 1");
   dai.innerHTML = '<div class="tcc-thu__hang">' +
     '<a class="tcc-thu__ban-do" href="' + e(traiNghiem) + '" title="Về Phòng trải nghiệm"><span class="tcc-thu__so">Chặng ' + k + '/6</span><b>' + e(CHANG[k - 1].ten) + '</b></a>' +
     '<p class="tcc-thu__loi">' + (k < 6 ? "Bạn đang học thử tuần 1 khoá Chinh phục lớp 6. Bài làm thử không được lưu, bạn cứ làm thoải mái." : "Chặng cuối rồi! Bạn chọn lối đi tiếp nhé.") + '</p>' +
     '<div class="tcc-thu__nut">' + nut + '</div></div>';
   dau.parentNode.insertBefore(dai, dau.nextSibling);
   return function () { if (dai.parentNode) dai.parentNode.removeChild(dai); };
  }

  function e(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  // Phòng học thành nút có ▾ (giữ dáng nút viền và chú ong). Điện thoại: nút trên thanh mở tấm Phòng học riêng.
  function nutPhong(them) {
    var dt = !!them;
    return '<button type="button" class="' + (dt ? "tcc__phong tcc__phong--dt" : "tcc__ten tcc__phong") + (dangO === "phong-hoc" ? " tcc__phong--dang-o" : "") + '" aria-expanded="false" aria-controls="tcc-bang-phong-hoc">' +
      '<span>Phòng học</span><span class="tcc__mui" aria-hidden="true"></span><img class="tcc__ong" src="' + e(hinh) + 'ong-tram-tu-duy-256.webp" alt="" width="34" height="34" decoding="async"></button>';
  }

  var html = '<nav class="tcc__hang" aria-label="Thanh công cụ chính">' +
    '<a class="tcc__logo" href="' + e(may === "hoc" && dangO !== "trang-chu" ? trangChu + "#/" : trangChu) + '"' + (dangO === "trang-chu" ? ' aria-current="page"' : "") + ' aria-label="Trạm Tư Duy, trang chủ">' +
    '<img src="' + e(hinh) + 'logo-tram-tu-duy-ngang-480.webp" alt="Trạm Tư Duy · Xây nền trí tuệ" width="720" height="295"></a>' +
    '<ul class="tcc__ds" id="tcc-ds">';
  MUC.forEach(function (m) {
    if (m.ma === "dang-ky") { html += '<li class="tcc__muc tcc__muc--dang-ky"><a class="tcc__dang-ky" href="' + e(m.href) + '"' + (khach ? ' rel="noopener"' : "") + '>' + e(m.ten) + '</a></li>'; return; }
    if (m.ma === "dang-nhap-don") { if (m.ten) html += '<li class="tcc__muc' + (dangO === "dang-nhap" ? " tcc__muc--dang-o" : "") + '"><a class="tcc__don" href="' + e(m.href) + '"' + (dangO === "dang-nhap" ? ' aria-current="page"' : "") + '>' + e(m.ten) + '</a></li>'; return; }
    if (!m.cot) { html += '<li class="tcc__muc tcc__muc--phong">' + nutPhong() + bangPhong() + '</li>'; return; }
    html += '<li class="tcc__muc' + (dangO === m.ma ? " tcc__muc--dang-o" : "") + '">' +
      '<button type="button" class="tcc__ten" aria-expanded="false" aria-controls="tcc-bang-' + m.ma + '">' + e(m.ten) + '<span class="tcc__mui" aria-hidden="true"></span></button>' +
      '<div class="tcc__bang" id="tcc-bang-' + m.ma + '"><div class="tcc__bang-hang">';
    m.cot.forEach(function (c) {
      html += '<div class="tcc__cot"><p class="tcc__nhan">' + e(c.nhan) + '</p><ul>';
      c.lien.forEach(function (l) {
        html += '<li><a class="tcc__lien" href="' + e(l.href) + '"' + (l.ngoai ? ' rel="noopener"' : "") + (l.doiTac ? ' data-loi-moi="doi-tac"' : "") + '><span class="tcc__lien-ten">' + e(l.ten) + '</span>' +
          (l.phu ? '<span class="tcc__phu">' + e(l.phu) + '</span>' : "") + '</a></li>';
      });
      html += '</ul></div>';
    });
    html += '</div></div></li>';
  });
  html += '</ul>' + nutPhong(" tcc__phong--dt") + '<a class="tcc__vang-dt" href="' + e(NUT.href) + '">' + e(NUT.ten) + '</a>' +
    '<button type="button" class="tcc__mo" aria-expanded="false" aria-controls="tcc-ds" aria-label="Mở danh mục"><i></i><i></i></button>' +
    '</nav><div class="tcc__nen" aria-hidden="true"></div>';
  dau.innerHTML = html;
  don.push(daiThu());
  // logo .webp nhẹ; nơi nào chưa có tệp .webp thì lùi về logo .png cũ (08/12)
  var anhLogo = dau.querySelector(".tcc__logo img");
  if (anhLogo) anhLogo.addEventListener("error", function lui() { anhLogo.removeEventListener("error", lui); anhLogo.src = hinh + "logo-tram-tu-duy-ngang.png"; });

  var ds = dau.querySelector(".tcc__ds");
  var nutMo = dau.querySelector(".tcc__mo");
  var nen = dau.querySelector(".tcc__nen");
  var cacNut = Array.prototype.slice.call(dau.querySelectorAll(".tcc__ten"));
  var hep = window.matchMedia("(max-width: 767px)");
  var reChuot = window.matchMedia("(hover: hover) and (pointer: fine)");

  function datMo(nut, mo) { nut.setAttribute("aria-expanded", String(mo)); }
  function dongHet(tru) { cacNut.forEach(function (n) { if (n !== tru) datMo(n, false); }); capNhatNen(); }
  function capNhatNen() {
    var coMo = !hep.matches && cacNut.some(function (n) { return n.getAttribute("aria-expanded") === "true"; });
    dau.classList.toggle("tcc--mo", coMo);
  }

  // Danh mục điện thoại (nút ba gạch). Mở ra thì các mục có ▾ đã mở sẵn, để mọi việc xong trong 2 lần chạm; chạm tên mục để gập lại.
  function moDs(mo) {
    nutMo.setAttribute("aria-expanded", String(mo));
    nutMo.setAttribute("aria-label", mo ? "Đóng danh mục" : "Mở danh mục");
    dau.classList.toggle("tcc--mo-ds", mo);
    if (!mo) { dau.classList.remove("tcc--chi-phong"); var pd = dau.querySelector(".tcc__phong--dt"); if (pd) pd.setAttribute("aria-expanded", "false"); }
    document.documentElement.style.overflow = mo ? "hidden" : "";
    cacNut.forEach(function (n) { datMo(n, mo && (may !== "hoc" || n.classList.contains("tcc__phong"))); });
    if (mo && !dau.classList.contains("tcc--chi-phong")) { var dauTien = ds.querySelector(".tcc__ten"); if (dauTien) dauTien.focus({ preventScroll: true }); }
  }
  nutMo.addEventListener("click", function () { dau.classList.remove("tcc--chi-phong"); moDs(nutMo.getAttribute("aria-expanded") !== "true"); });
  // Điện thoại: chạm "Phòng học" trên thanh → tấm chỉ có Phòng học (ba ô lớn), chạm lần nữa thì đóng
  var nutPhongDt = dau.querySelector(".tcc__phong--dt");
  nutPhongDt.addEventListener("click", function () {
    var dangMo = dau.classList.contains("tcc--chi-phong") && dau.classList.contains("tcc--mo-ds");
    dau.classList.toggle("tcc--chi-phong", !dangMo);
    moDs(!dangMo);
    nutPhongDt.setAttribute("aria-expanded", String(!dangMo));
  });

  cacNut.forEach(function (nut) {
    var muc = nut.parentNode;
    var hen = null, moBangChuot = 0;
    nut.addEventListener("click", function () {
      var mo = nut.getAttribute("aria-expanded") !== "true";
      if (!mo && Date.now() - moBangChuot < 400) return;      // vừa rê chuột mở thì cú bấm liền sau không đóng lại
      if (!hep.matches) dongHet(nut);
      datMo(nut, mo); capNhatNen();
    });
    nut.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown" && !hep.matches) {
        ev.preventDefault(); dongHet(nut); datMo(nut, true); capNhatNen();
        var l = muc.querySelector(".tcc__lien, .tcc__ph-lien"); if (l) l.focus();
      }
    });
    // Máy có chuột: rê vào mở, rời ra đóng (iPad và điện thoại dùng chạm)
    muc.addEventListener("mouseenter", function () {
      if (hep.matches || !reChuot.matches) return;
      clearTimeout(hen);
      hen = setTimeout(function () { dongHet(nut); datMo(nut, true); moBangChuot = Date.now(); capNhatNen(); }, 90);
    });
    muc.addEventListener("mouseleave", function () {
      if (hep.matches || !reChuot.matches) return;
      clearTimeout(hen);
      hen = setTimeout(function () { datMo(nut, false); capNhatNen(); }, 160);
    });
    // Tab ra khỏi mục thì bảng đóng
    muc.addEventListener("focusout", function (ev) {
      if (hep.matches) return;
      if (!muc.contains(ev.relatedTarget)) { datMo(nut, false); capNhatNen(); }
    });
    // Mũi tên lên xuống giữa các dòng trong bảng
    muc.addEventListener("keydown", function (ev) {
      if (hep.matches || (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") || ev.target === nut) return;
      var lien = Array.prototype.slice.call(muc.querySelectorAll(".tcc__lien, .tcc__ph-lien, .tcc__ph-nut, .tcc__ph-nho"));
      var i = lien.indexOf(document.activeElement); if (i < 0) return;
      ev.preventDefault();
      if (ev.key === "ArrowUp" && i === 0) nut.focus();
      else lien[Math.min(lien.length - 1, Math.max(0, i + (ev.key === "ArrowDown" ? 1 : -1)))].focus();
    });
  });

  // Esc: đóng bảng đang mở (đưa con trỏ về tên mục) hoặc đóng danh mục điện thoại
  nghe(document, "keydown", function (ev) {
    if (ev.key !== "Escape") return;
    if (dau.classList.contains("tcc--mo-ds")) { moDs(false); nutMo.focus(); return; }
    var dangMo = cacNut.filter(function (n) { return n.getAttribute("aria-expanded") === "true"; })[0];
    if (dangMo) { dongHet(); if (dau.contains(document.activeElement)) dangMo.focus(); }
  });
  // Chạm ra ngoài hoặc vào nền mờ thì đóng
  nghe(document, "click", function (ev) { if (!hep.matches && !dau.querySelector(".tcc__hang").contains(ev.target)) dongHet(); });
  nen.addEventListener("click", function () { dongHet(); });
  // Chọn một dòng thì đóng bảng / danh mục (cần cho liên kết nhảy tại chỗ trên trang chủ)
  dau.addEventListener("click", function (ev) {
    var a = ev.target.closest("a"); if (!a) return;
    if (dau.classList.contains("tcc--mo-ds")) moDs(false); else dongHet();
  });
  nghe(hep, "change", function () { moDs(false); dongHet(); });

  // Viền mảnh dưới thanh khi đã cuộn
  var cho = false;
  function cuon() { cho = false; dau.classList.toggle("tcc--cuon", window.scrollY > 8); }
  nghe(window, "scroll", function () { if (!cho) { cho = true; requestAnimationFrame(cuon); } }, { passive: true });
  cuon();
  // Trang học: nút "Cần giúp? Nhắn cô Trang" cố định (phản hồi học sinh 13/12)
  if (dangO === "phong-hoc" && d.canGiup !== "khong") don.push(ganCanGiup());
  return function () { don.forEach(function (f) { f(); }); document.documentElement.style.overflow = ""; dau.removeAttribute("data-da-dung"); };
 }
 window.TramThanhCongCu = { dung: dung };
 // Mang mã học sinh sang trang con (cô Trang 08/12, sau buổi thử của phụ huynh bạn Minh): mỗi trang con (luyende, luyennghe)
 // nhớ mã riêng trong máy của nó. Máy đã có mã ở tramtuduy.org (nút "Mở phòng học của con" hay Phòng học tự lấy) thì mọi lối
 // sang trang con mang ?ma= theo, bỏ ?xem-mau=1 (bản mẫu bạn An). Lối "làm thử" (khach=1) giữ nguyên.
 if (!window.__tccMangMa) {
  window.__tccMangMa = true;
  // ===== Một học sinh, mọi trang con (cô Trang 08/12, sau buổi thử của phụ huynh bạn Minh) =====
  // Mã của con được nhớ ở ba chỗ, luôn khớp nhau: localStorage "luyende-ma" (tramtuduy.org, luyende), "luyennghe-ma" (luyennghe)
  // và cookie "ttd-ma" ở *.tramtuduy.org (cầu nối giữa các tên miền; may-hoc.js của luyende, luyennghe đọc trước khi trang đọc mã).
  // Ba mẹ đã đăng nhập tramtuduy.org mà máy chưa có mã: tự hỏi tk_ma_con ngay khi mở bất kỳ trang nào có thanh công cụ.
  // window.TramMa(cb): trả mã của con (hoặc "" nếu là khách), các trang Phòng học, Hồ sơ dùng chung.
  var HOP = /^[a-z0-9]{24,64}$/, laMien = /(^|\.)tramtuduy\.org$/.test(location.hostname), choMa = null;
  window.TramGhiMa = function (m) {
   if (!HOP.test(m || "")) return;
   try { localStorage.setItem("luyende-ma", m); if (/^luyennghe\./.test(location.hostname)) localStorage.setItem("luyennghe-ma", m); } catch (e) {}
   // Máy ba mẹ, máy của cô (lối vào ba nhóm 09/12): mã của con chỉ để xem hồ sơ trên tramtuduy.org, không ghi cookie chung,
   // để luyende, luyennghe không tính máy này là máy học.
   if (/(?:^|;\s*)ttd-loai=(bame|co)(?:;|$)/.test(document.cookie)) return;
   if (laMien) document.cookie = "ttd-ma=" + m + "; path=/; max-age=34560000; SameSite=Lax; Secure; domain=.tramtuduy.org";
  };
  var docMa = function () {
   var m = "", q = "";
   try { q = new URLSearchParams(location.search).get("ma") || ""; } catch (e) {}
   if (HOP.test(q)) return q;
   try { m = localStorage.getItem("luyende-ma") || localStorage.getItem("luyennghe-ma") || ""; } catch (e) {}
   if (HOP.test(m)) return m;
   var c = document.cookie.match(/(?:^|;\s*)ttd-ma=([0-9a-z]{24,64})/);
   return c ? c[1] : "";
  };
  var phien = function () {
   try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i) || ""; if (/^sb-pqildzyhzpudfkjinhyx-auth-token$/.test(k)) { var p = JSON.parse(localStorage.getItem(k)); if (p && p.access_token && p.expires_at * 1000 > Date.now() + 30000) return p; } } } catch (e) {}
   return null;
  };
  window.TramMa = function (cb) {
   var m = docMa();
   if (m) { window.TramGhiMa(m); return cb(m); }
   var p = phien();
   if (!p || !window.fetch) return cb("");
   if (!choMa) choMa = fetch("https://pqildzyhzpudfkjinhyx.supabase.co/rest/v1/rpc/tk_ma_con", { method: "POST",
     headers: { "Content-Type": "application/json", apikey: "sb_publishable_A_TxFkSIx-evT5vTUEzp3w_vUIOH3l_", Authorization: "Bearer " + p.access_token }, body: "{}" })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (ds) { var con = (ds || []).filter(function (c) { return c && HOP.test(c.ma || ""); })[0]; if (con) {
       // Máy chưa có mã của con mà ba mẹ đăng nhập: đây là máy ba mẹ (máy học thì đã có mã từ lúc ghép). Đánh dấu bame trước
       // khi nhớ mã, để máy này không bị tính là máy học (lối vào ba nhóm 09/12).
       if (!/(?:^|;\s*)ttd-loai=/.test(document.cookie)) document.cookie = "ttd-loai=bame; path=/; max-age=34560000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + (laMien ? "; domain=.tramtuduy.org" : "");
       window.TramGhiMa(con.ma);
      }
      return con ? con.ma : ""; },
          function () { return ""; });
   choMa.then(function (x) { if (!x) choMa = null; cb(x); });
  };
  window.TramMa(function () {});                              // đồng bộ ngay khi mở trang: ghi cookie cho các trang con
  // Lối sang luyende, luyennghe mang ?ma= theo (bỏ bản mẫu xem-mau). Lối "làm thử" (khach=1) giữ nguyên.
  var mangMa = function (ev) {
   var a = ev.target && ev.target.closest && ev.target.closest("a[href]"), u;
   if (!a) return;
   try { u = new URL(a.href, location.href); } catch (e) { return; }
   if (u.hostname === location.hostname || !/^(luyende|luyennghe)\.tramtuduy\.org$/.test(u.hostname) || u.searchParams.get("khach")) return;
   var gan = function (m) { u.searchParams.delete("xem-mau"); u.searchParams.set("ma", m); a.href = u.toString(); };
   var m = docMa();
   if (m) return gan(m);
   if (!phien() || ev.type !== "click" || ev.ctrlKey || ev.metaKey || ev.shiftKey || a.target === "_blank") return;
   ev.preventDefault();
   window.TramMa(function (x) { if (x) gan(x); location.href = a.href; });
  };
  document.addEventListener("click", mangMa, true);
  document.addEventListener("auxclick", mangMa, true);
 }
 // ===== Lời mời trò chuyện với cô Trang (cô Trang 09/12) =====
 // Khách mới bấm "Hẹn tư vấn" (hay bất kỳ lối Zalo nào của cô) thì chưa mở Zalo ngay: hiện một lời mời lịch sự trước,
 // ba mẹ bấm "Nhắn Zalo cho cô Trang" mới sang Zalo. Ba mẹ, học sinh, cô đã quen nên đi thẳng như cũ.
 if (!window.__tccLoiMoi) {
  window.__tccLoiMoi = true;
  var ZALO_CO = "https://zalo.me/0703091449", hop = null;
  // Hai lời mời: ba mẹ (mặc định) và đối tác (liên kết có data-loi-moi="doi-tac"; lời cô Trang 12/12).
  var LOI = {
   ba_me: { nho: "Trạm Tư Duy · Cô Trang", ten: "Kính mời ba mẹ trò chuyện cùng cô Trang", doan: [
    "Mỗi bạn nhỏ có một điểm xuất phát và một nhịp học riêng. Trước khi chọn lớp, cô Trang mong được lắng nghe ba mẹ kể về con: con đang học thế nào, con thích điều gì và điều gì đang làm con băn khoăn.",
    "Từ đó cô sẽ tư vấn cặn kẽ một lộ trình phù hợp riêng cho con. Buổi trò chuyện hoàn toàn nhẹ nhàng, ba mẹ không cần chuẩn bị gì trước."] },
   doi_tac: { nho: "Trạm Tư Duy · Hợp tác &amp; Đầu tư", ten: "Kính mời anh chị trao đổi cùng cô Trang", doan: [
    "Mỗi sự đồng hành bền vững đều bắt đầu từ sự đồng điệu về tầm nhìn giáo dục. Trước khi đi vào những kế hoạch cụ thể, Trạm Tư Duy mong được lắng nghe góc nhìn của anh chị và chia sẻ rõ hơn về triết lý thực học, lộ trình học liệu cũng như định hướng phát triển của Trạm trong giai đoạn tới.",
    "Từ đó, hai bên có thể cùng tìm ra điểm chạm phù hợp nhất để chung tay kiến tạo giá trị lâu dài cho học sinh Việt Nam."] } };
  var hopCua = {};
  var moLoiMoi = function (loai) {
   loai = loai === "doi_tac" ? "doi_tac" : "ba_me";
   hop = hopCua[loai];
   if (!hop) {
    var L = LOI[loai];
    hop = hopCua[loai] = document.createElement("dialog");
    hop.className = "tcc-moi";
    hop.setAttribute("aria-labelledby", "tcc-moi-ten-" + loai);
    hop.innerHTML =
     '<form method="dialog" class="tcc-moi__khung">' +
     '<button class="tcc-moi__dong" value="dong" aria-label="Đóng">×</button>' +
     '<p class="tcc-moi__nho">' + L.nho + '</p>' +
     '<h2 id="tcc-moi-ten-' + loai + '" class="tcc-moi__ten">' + L.ten + '</h2>' +
     L.doan.map(function (d) { return "<p>" + d + "</p>"; }).join("") +
     '<p class="tcc-moi__kenh">Zalo của cô Trang: <b>070 3091 449</b></p>' +
     '<div class="tcc-moi__nut">' +
     '<a class="tcc-moi__chinh" href="' + ZALO_CO + '" target="_blank" rel="noopener" data-tcc-moi-di>Nhắn Zalo cho cô Trang</a>' +
     '<button class="tcc-moi__phu" value="dong">Để sau</button>' +
     '</div></form>';
    document.body.appendChild(hop);
    var h = hop;
    h.addEventListener("click", function (ev) {
     if (ev.target === h) h.close();                                    // chạm ra ngoài khung thì đóng
     if (ev.target.closest && ev.target.closest("[data-tcc-moi-di]")) setTimeout(function () { h.close(); }, 300);
    });
   }
   if (hop.showModal) hop.showModal(); else location.href = ZALO_CO;      // trình duyệt quá cũ: đi thẳng Zalo
  };
  window.TramLoiMoiZalo = moLoiMoi;
  document.addEventListener("click", function (ev) {
   if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
   var a = ev.target && ev.target.closest && ev.target.closest('a[href^="https://zalo.me/0703091449"]');
   if (!a || a.hasAttribute("data-tcc-moi-di") || a.hasAttribute("data-tcc-thang")) return;
   // Lối đối tác luôn hiện lời mời (cô Trang 12/12: máy của cô bấm thử cũng phải thấy); lối ba mẹ chỉ hiện cho khách mới.
   if (!window.__tccKhach && a.getAttribute("data-loi-moi") !== "doi-tac") return;
   ev.preventDefault();
   moLoiMoi(a.getAttribute("data-loi-moi") === "doi-tac" ? "doi_tac" : "ba_me");
  }, true);
 }
 // Trang React tự gọi dung() (thẻ script có data-thanh-cong-cu-js) để còn dọn khi rời trang
 var the = document.currentScript;
 if (!(the && the.hasAttribute("data-thanh-cong-cu-js"))) dung(document.querySelector("[data-thanh-cong-cu]"));
})();
