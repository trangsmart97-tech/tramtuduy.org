/* Phòng học đọc số thật của từng bạn (08/12/2026, sau buổi thử của phụ huynh bạn Minh).
   - Máy có mã học sinh (localStorage "luyende-ma", hay ?ma=<mã> lần đầu; nút "Mở phòng học của con" ở trang Tài khoản ghi mã này):
     chế độ học sinh: tên thật (ld_ho_so), việc hôm nay và lịch tuần bài thật (ld_danh_sach, 09/12), con đường tuần chỉ tích ngày đã có bài thật.
     Trước thứ Hai 14/12 (tuần 1): lời hẹn của Kiên, không số liệu.
   - Không có mã, hay ?mau=1: giữ nguyên bản mẫu bạn An cho khách.
   Không %, không đỏ, xưng "bạn". Không gửi dữ liệu học sinh đi đâu ngoài kho Supabase của Trạm.
   hoc-ong.js (ong bay, tổ mật) chạy SAU khi tên đã điền, để ong gọi đúng tên bạn. */
(function () {
  "use strict";
  var KHOA = "luyende-ma", HOP = /^[a-z0-9]{24,64}$/, LD = "https://luyende.tramtuduy.org/";
  var TUAN_1 = new Date(2026, 11, 14);                      // thứ Hai 14/12/2026, tuần 1 (khung v2)
  var THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  var MON = { "toan": "Toán", "tieng-anh": "Tiếng Anh", "tieng-viet": "Tiếng Việt", "khoa-hoc": "Khoa học", "lich-su": "Lịch sử", "dia-ly": "Địa lý" };
  var $ = function (s, g) { return (g || document).querySelector(s); };
  var $$ = function (s, g) { return [].slice.call((g || document).querySelectorAll(s)); };

  function chayOng() { var s = document.createElement("script"); s.src = "hoc-ong.js"; document.body.appendChild(s); }

  var Q = new URLSearchParams(location.search), ma = Q.get("ma") || "";
  try { if (HOP.test(ma)) localStorage.setItem(KHOA, ma); else ma = localStorage.getItem(KHOA) || ""; } catch (e) { /* chặn lưu: dùng mã trên đường dẫn */ }
  if (!HOP.test(ma)) { var bk = document.cookie.match(/(?:^|;\s*)ttd-ma=([0-9a-z]{24,64})/); if (bk) { ma = bk[1]; try { localStorage.setItem(KHOA, ma); } catch (e) {} } }   // cookie chung *.tramtuduy.org
  if (Q.get("ma")) { Q.delete("ma"); history.replaceState(null, "", location.pathname + (Q.toString() ? "?" + Q : "") + location.hash); }
  var html = document.documentElement;
  function khachXem() { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", chayOng); else chayOng(); }
  if (Q.get("mau")) { khachXem(); return; }
  if (HOP.test(ma)) { hocSinh(); return; }

  // Chưa có mã mà ba mẹ đã đăng nhập tramtuduy.org trên máy này (cô 08/12): tự lấy mã của con (tk_ma_con), khỏi bấm nút ở Tài khoản.
  var coPhien = false;
  try { for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || "")) coPhien = true; } catch (e) {}
  if (!coPhien) { mayLa(); return; }
  html.classList.add("hs-cho");                              // giấu dải khách và lời chào trong lúc hỏi mã, không loé "An"
  // Hỏi mã qua thanh công cụ chung (window.TramMa: chỉ ĐỌC phiên, không làm mới phiên).
  // Bản 08/12 nạp thư viện Supabase riêng ở đây; thư viện ấy tự làm mới phiên song song với trang Tài khoản và có thể làm mất phiên
  // của ba mẹ (lỗi "Auth session missing!" 09/12), nên đã bỏ.
  function veKhach() { html.classList.remove("hs-cho"); khachXem(); }
  if (!window.TramMa) { veKhach(); return; }
  window.TramMa(function (m) {
    if (!HOP.test(m || "")) { veKhach(); return; }
    ma = m; html.classList.remove("hs-cho"); hocSinh();
  });
  return;

  // Lối vào ba nhóm (cô Trang duyệt 09/12): máy chưa được nhận (không mã, không phiên ba mẹ) và không xin bản mẫu (?mau=1)
  // thì thấy Kiên "Trạm chưa nhận ra máy này", kèm lối xem phòng học mẫu. Khách đi từ thanh công cụ vào thẳng ?mau=1.
  function mayLa() {
    var ve = function () {
      var m = document.getElementById("noi-dung"); if (!m) { khachXem(); return; }
      var s = document.createElement("section"); s.className = "may-la"; s.setAttribute("aria-labelledby", "may-la-chao");
      s.innerHTML = '<div class="may-la__the"><div class="may-la__kien"><img src="hinh/kien-moi-700.webp" alt="" width="170" height="348">' +
        '<div><h1 id="may-la-chao">Chào bạn!</h1><p>Trạm chưa nhận ra bạn trên máy này. Bạn đăng nhập bằng tài khoản của bạn ở tramtuduy.org, rồi mở lại trang này nhé.</p></div></div>' +
        '<a class="nut nut--chinh" href="/#/dang-nhap">Đăng nhập</a>' +
        '<p class="may-la__phu">Hoặc ba mẹ cho máy này quét mã ở trang ba mẹ.</p>' +
        '<a class="nut nut--vien" href="?mau=1">Trong lúc chờ: xem phòng học mẫu</a>' +
        '<p class="may-la__phu">Gia đình mới: <a href="https://zalo.me/0703091449" rel="noopener">Hẹn tư vấn với cô Trang</a></p></div>';
      m.insertBefore(s, m.firstChild);
      html.classList.add("may-la-mo");
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ve); else ve();
  }

  function hocSinh() {
  if (window.TramGhiMa) window.TramGhiMa(ma);              // cookie chung cho luyende, luyennghe (thanh-cong-cu.js)
  // ===== Chế độ học sinh: dọn mọi chỗ minh hoạ NGAY (trước khi vẽ), rồi mới hỏi kho =====
  html.classList.add("hs-that", "hs-dang-tai");
  var khach = $(".khach"); if (khach) khach.hidden = true;
  var ghi = $(".hoc-chan__ghi"); if (ghi) ghi.hidden = true;
  $$("[data-ten-hoc-sinh]").forEach(function (e) { e.textContent = ""; });
  // Tổ mật đo bằng việc học thật (luật giọt mật 05/12). Chưa có phút học thật thì mọi ô còn trống, không mật giả.
  $$(".viec__muc, .phong__luoi a").forEach(function (e) { e.setAttribute("data-phut", "0"); e.removeAttribute("data-diem"); });

  // Lịch tuần "Một tuần, 8 phiếu": máy học thấy bài thật (có lưu), giấu bản làm thử tới khi kho trả lời (cô duyệt 09/12).
  html.classList.add("mot-tuan-cho"); window.MotTuanCho = true;
  var dan = $(".mot-tuan__dan"); if (dan) dan.textContent = "Mỗi buổi học có một phiếu in trên giấy: bạn học trên lớp, phần ở nhà làm trên giấy. Trên web bạn làm Tầng 3 của phiếu, mở đúng giờ buổi học; lần đầu bạn làm được ghi vào hồ sơ, làm xong có dấu ✓ và làm lại bao nhiêu lần cũng được.";
  var giai = $(".mot-tuan__giai"); if (giai) giai.textContent = "Phiếu viền vàng là đang mở; phiếu có ổ khoá mở đúng giờ buổi học của nó.";
  var vaoT1 = $(".mot-tuan__dau .nut"); if (vaoT1) { vaoT1.textContent = "Mở Bài của bạn →"; vaoT1.href = LD; }

  // Một cách đếm tuần cho mọi trang (tuan-hoc.js, theo khung v2, có nghỉ Tết). Thiếu tệp thì đếm 7 ngày từ 14/12.
  var nay = new Date(), homNay = new Date(nay.getFullYear(), nay.getMonth(), nay.getDate());
  var TT = window.TramTuan ? window.TramTuan() : null;
  var truocTuan1 = TT ? TT.tuan === 0 : homNay < TUAN_1;
  var soTuan = TT ? TT.tuan : truocTuan1 ? 0 : Math.floor((homNay - TUAN_1) / 864e5 / 7) + 1;
  var h2t = $("#mot-tuan-tieu-de"); if (h2t) h2t.textContent = "Tuần " + Math.min(18, Math.max(1, soTuan)) + ", 8 phiếu";
  var dd = function (d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); };
  var iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

  $(".ga__ngay").textContent = THU[nay.getDay()] + ", " + dd(nay) + " · " + (TT ? TT.nhan : truocTuan1 ? "Tuần 1 bắt đầu thứ Hai 14/12" : "Tuần " + soTuan);
  $(".ga__nhin-lai").textContent = "";

  // Con đường tuần: tuần chứa hôm nay (T2 → CN). Chỉ đánh dấu hôm nay; ngày đã có bài thật thì tích sau khi kho trả lời.
  var thu0 = (nay.getDay() + 6) % 7, dauTuan = new Date(homNay); dauTuan.setDate(homNay.getDate() - thu0);
  var duong = $(".duong-tuan");
  duong.setAttribute("data-chua-so", "");                    // hoc-ong.js: không tự gán "bỏ dở" cho ngày chưa có số
  var ongNho = $(".ong-nho", duong), toNho = $(".to-nho", duong);
  $$("li", duong).forEach(function (li, i) {
    li.className = i === 6 ? "ngay-to" : "";
    li.removeAttribute("aria-current");
    var d = new Date(dauTuan); d.setDate(dauTuan.getDate() + i); li.setAttribute("data-ngay", iso(d));
    if (i === thu0) {
      li.classList.add("hom-nay"); li.setAttribute("aria-current", "date");
      if (ongNho) li.insertBefore(ongNho, li.firstChild);
    }
  });
  if (toNho && thu0 === 6) toNho.remove();                   // Chủ nhật: ong đứng chỗ tổ nhỏ
  var anDi = $(".an-di"); if (anDi) anDi.textContent = "Hôm nay " + THU[nay.getDay()].toLowerCase() + ".";

  // Việc hôm nay: thẻ 1 chờ kho; thẻ 2, 3 bỏ chữ "tuần 3, bài 2" minh hoạ.
  var the = $$(".viec__muc");
  if (the[1]) { $("h3", the[1]).textContent = "Luyện nghe · bài nghe đang mở"; var an = $(".nut", the[1]); if (an) an.href = "https://luyennghe.tramtuduy.org/?vao=cho&ma=" + encodeURIComponent(ma); }  // vào thẳng bài đang chờ
  // Từ vựng mở 14/12/2026 (QĐ-075): trước tuần 1 chỉ có bài mẫu, chưa tính vào tổ
  if (the[2]) { $("h3", the[2]).textContent = "Từ vựng · 5 từ mới mỗi ngày"; var nTv = $(".nut", the[2]); if (nTv) nTv.href = "/tu-vung/?ma=" + encodeURIComponent(ma); if (truocTuan1) the[2].setAttribute("data-chua-mat", ""); }
  var pTv = $$(".phong__luoi a")[2]; if (pTv && truocTuan1) pTv.setAttribute("data-chua-mat", "");
  function datThe1(tieuDe, dong, toi, nut, href, vien, han) {
    var t = the[0]; if (!t) return;
    $("h3", t).textContent = tieuDe;
    var p = $$("p", t); p[0].textContent = dong; p[1].textContent = toi; p[1].classList.toggle("viec__han", !!han);
    var a = $(".nut", t); a.textContent = nut; a.href = href;
    a.classList.toggle("nut--chinh", !vien); a.classList.toggle("nut--vien", !!vien); a.classList.toggle("nut--to", !vien);
    t.setAttribute("data-loi", vien ? "{ten} ơi, ghé đây trước nhé, Kiên chờ bạn!" : "{ten} ơi, phiếu hôm nay đang chờ. Bấm Bắt đầu nào!");
  }
  if (truocTuan1) {
    datThe1("Tuần 1 mở thứ Hai 14/12", "Phiếu học in trên giấy, học trên lớp. Tầng 3 của phiếu đầu tiên mở đúng giờ buổi học thứ Hai.",
      "Xem lịch 8 buổi của tuần 1", "Xem tuần 1", "#mot-tuan", true);
    var h0 = the[0] && $("img", the[0]); if (h0) h0.src = "hinh/icon-tranh/luyen-de.webp";
  }
  // Ngày Đề đầu vào (thứ Tư 09/12, 19:45): thẻ đầu tiên đổi thành lối vào phòng thi, có đếm ngược (cô Trang 09/12).
  var DV_MO = new Date("2026-12-09T19:45:00+07:00").getTime(), DV_HET = new Date("2026-12-09T22:45:00+07:00").getTime();
  var ngayDv = Date.now() > DV_MO - 18 * 3600e3 && Date.now() < DV_HET;
  function loiDv() {
    var con = DV_MO - Date.now();
    if (con <= 0) return "Phòng thi đang mở. Bạn vào ngay nhé!";
    var g = Math.floor(con / 3600e3), p = Math.ceil((con % 3600e3) / 60000);
    if (p === 60) { g++; p = 0; }
    return "Phòng thi mở lúc 19:45, còn " + (g ? g + " giờ" : "") + (g && p ? " " : "") + (p || !g ? p + " phút" : "") + ".";
  }
  if (ngayDv) {
    datThe1("Đề đầu vào · tối nay 19:45",
      "Đo điểm xuất phát của bạn, không tính thắng thua. Chuẩn bị giấy nháp, bút chì và tai nghe cho phần nghe nhé.",
      loiDv(), Date.now() >= DV_MO ? "Vào phòng thi ngay" : "Vào phòng thi", LD + "phong-thi.html", false);
    var hDv = the[0] && $("img", the[0]); if (hDv) hDv.src = "hinh/icon-tranh/luyen-de.webp";
    if (the[0]) the[0].setAttribute("data-loi", "{ten} ơi, tối nay 19:45 Kiên chờ bạn ở phòng thi nhé!");
    var demDv = setInterval(function () {
      if (Date.now() > DV_HET) { clearInterval(demDv); return; }
      var p1 = the[0] && $$("p", the[0])[1]; if (p1) p1.textContent = loiDv();
      var a1 = the[0] && $(".nut", the[0]); if (a1 && Date.now() >= DV_MO) a1.textContent = "Vào phòng thi ngay";
    }, 20000);
  }

  // ===== Phiếu Tầng 3 của bạn (ld_danh_sach, cùng luật với Bài của bạn): mở theo giờ buổi học, đã làm, đang làm dở =====
  var BUOI = {}; ((window.LICH_KHUNG || {}).buoi || []).forEach(function (b) { BUOI[b.ma] = b; });
  function lienKet(m) { return LD + "tang3.html?de=" + encodeURIComponent(m) + "&ma=" + encodeURIComponent(ma); }
  function han(mo) { return window.TramHan ? window.TramHan(mo).chu : ""; }
  function phieuCua(d) {
    var ds = [], nayMs = (d && d.nay) || Date.now(), xt = !!(d && d.xemTruoc);
    ((d && d.tuan) || []).forEach(function (t) { (t.phieu || []).forEach(function (p) {
      var b = BUOI[p.ma] || {}, mo = p.moPhieu || (b.mo ? Date.parse(b.mo) : t.mo), dong = p.lopDong || (b.dong ? Date.parse(b.dong) : 0);
      ds.push({ ma: p.ma, tuan: t.tuan, mon: b.mon || "", so: b.so || "", mo: mo, soLan: p.soLan || 0, dangLam: !!p.dangLam,
        daMo: xt || (t.daMo !== false && nayMs >= mo) || p.soLan > 0 || !!p.dangLam,
        trongGio: !p.soLan && !!dong && nayMs >= mo && nayMs < dong });
    }); });
    return ds;
  }
  function veTuan(P) {
    var map = {}; P.forEach(function (p) { map[p.ma] = p; });
    var cho = function () {
      if (!window.MotTuan) return false;
      window.MotTuan.ve(Math.min(18, Math.max(1, soTuan)), function (m) {
        var p = map[m], b = BUOI[m] || {}, mo = p ? p.mo : Date.parse(b.mo);
        var tt = !p ? "khoa" : p.soLan > 0 ? "xong" : p.dangLam ? "dang" : p.daMo ? "mo" : "khoa";
        return { tt: tt, href: lienKet(m), han: han(mo) };
      });
      html.classList.remove("mot-tuan-cho");
      return true;
    };
    if (!cho()) document.addEventListener("DOMContentLoaded", cho);
  }
  // "Việc hôm nay" thẻ 1: phiếu của buổi đang học, hoặc phiếu đang mở gần nhất chưa làm, kèm hạn; không có thì phiếu kế tiếp.
  function theHomNay(P) {
    var chua = P.filter(function (p) { return p.daMo && !p.soLan; }).sort(function (a, b) {
      return (b.trongGio ? 1 : 0) - (a.trongGio ? 1 : 0) || (b.dangLam ? 1 : 0) - (a.dangLam ? 1 : 0) || b.mo - a.mo; });
    var g = chua[0], hinh = the[0] && $("img", the[0]);
    if (g) {
      datThe1((g.mon || "Phiếu") + " · Tầng 3, phiếu " + g.so + " tuần " + g.tuan,
        g.trongGio ? "Đang trong giờ học · làm Tầng 3 cùng cả lớp" : g.dangLam ? "Tầng 3 đã lưu đúng chỗ bạn dừng" : "Lần đầu làm Tầng 3 được ghi vào hồ sơ của bạn",
        "Mở tới " + han(g.mo) + (chua.length > 1 ? " · còn " + (chua.length - 1) + " phiếu đang mở khác" : ""),
        g.dangLam ? "Làm tiếp Tầng 3" : "Làm Tầng 3 hôm nay", lienKet(g.ma), false, true);
      if (hinh) hinh.src = "hinh/icon-tranh/" + (g.mon === "Toán" ? "toan" : "luyen-de") + ".webp";
      return;
    }
    var k = P.filter(function (p) { return !p.daMo; }).sort(function (a, b) { return a.mo - b.mo; })[0];
    if (!k) {
      var bk = ((window.LICH_KHUNG || {}).buoi || []).filter(function (b) { return Date.parse(b.mo) > Date.now(); })[0];
      if (bk) k = { mon: bk.mon, so: bk.so, tuan: bk.tuan, mo: Date.parse(bk.mo) };
    }
    if (k) {
      var m = new Date(k.mo), g2 = ("0" + m.getHours()).slice(-2) + ":" + ("0" + m.getMinutes()).slice(-2);
      datThe1("Tầng 3 kế tiếp · " + k.mon + " phiếu " + k.so + " tuần " + k.tuan,
        P.some(function (p) { return p.soLan > 0; }) ? "Bạn đã làm hết Tầng 3 đang mở. Trong lúc chờ, làm lại Tầng 3 của một phiếu cũ để chắc hơn nhé." : "Tầng 3 mở đúng giờ buổi học, bạn làm cùng cả lớp.",
        "Mở " + THU[m.getDay()].toLowerCase() + " " + dd(m) + " lúc " + g2, "Xem tuần này", "#mot-tuan", true);
      if (hinh) hinh.src = "hinh/icon-tranh/luyen-de.webp";
    }
  }

  // Tổ ong tri thức bằng số thật (cô 09/12, LUẬT GIỌT MẬT 05/12): ô nào học thật trong 7 ngày qua, đạt từ 70 trên 100 trở lên, thì có mật.
  // Phiếu hôm nay: có phiếu đạt làm hôm nay. Phòng Luyện đề: có phiếu đạt trong 7 ngày. Phòng Toán: có phiếu Toán đạt.
  // Luyện nghe (thẻ và phòng): tuần này có bài nghe đạt (ln_doi_tai). Phòng sắp mở chưa tính.
  function ngayMay(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function datMat(bai, nghe, tvHs) {
    var dat = function (b) { return !b.tong || b.dung / b.tong >= 0.7; };
    var tu = ngayMay(new Date(Date.now() - 6 * 864e5)), hom = ngayMay(new Date());
    var phieu = (bai || []).filter(function (b) { var n = String((b && b.ngay) || "").slice(0, 10); return b && n >= tu && !/nghe/i.test(b.mon || "") && dat(b); });
    var t = nghe && (nghe.lichSu || []).filter(function (x) { return x.tuan === nghe.tuanNay; })[0];
    var coNghe = !!(t && t.soBai > 0 && dat(t));
    var phong = $$(".phong__luoi a");
    var co = [[the[0], phieu.some(function (b) { return String(b.ngay).slice(0, 10) === hom; })], [the[1], coNghe],
      [phong[0], phieu.length > 0], [phong[1], coNghe], [phong[3], phieu.some(function (b) { return /toán/i.test(b.mon || ""); })]];
    // Từ vựng: ngày đã học trọn bài, lấy từ kho (tv_ho_so.ngayHoc, cô duyệt 14/12 câu 4): học trên iPad thì máy tính cũng thấy mật.
    // Cộng thêm ngày trang /tu-vung/ ghi trên trình duyệt này (tv-ngay-xong-<mã>): kho chưa trả lời, hoặc buổi vừa xong chưa kịp gửi.
    var tv = []; try { tv = JSON.parse(localStorage.getItem("tv-ngay-xong-" + ma) || "[]"); } catch (e) { /* bỏ qua */ }
    if (!Array.isArray(tv)) tv = [];
    if (tvHs && Array.isArray(tvHs.ngayHoc)) tvHs.ngayHoc.forEach(function (n) { n = String(n).slice(0, 10); if (tv.indexOf(n) < 0) tv.push(n); });
    co.push([the[2], tv.indexOf(hom) >= 0], [phong[2], tv.some(function (n) { return n >= tu; })]);
    co.forEach(function (x) { if (x[0] && x[1]) x[0].setAttribute("data-phut", x[0].getAttribute("data-phut-can") || "1"); });
  }

  function xong(ten) {
    if (ten) $$("[data-ten-hoc-sinh]").forEach(function (e) { e.textContent = ten; });
    else {                                                    // chưa có tên: "Chào bạn!", không "Chào bạn bạn!"
      $("#ga-chao").textContent = "Chào bạn!";
      var h2 = $("#to-mat-tieu-de"); if (h2) h2.textContent = "Tổ ong tri thức của bạn";
    }
    // Lối sang Bài của bạn mang theo mã (như nút "Mở phòng học của con"), để luyende biết đúng bạn. "Vào tuần 1" bản mẫu giữ nguyên.
    $$('a[href^="' + LD + '"]').forEach(function (a) {
      if (/xem-mau|khach=1/.test(a.href)) return;
      var u = new URL(a.href); u.searchParams.set("ma", ma); a.href = u.toString();
    });
    html.classList.remove("hs-dang-tai");
    chayOng();
  }
  function goi(ham, ch) {
    return fetch(ch.supabase + "/rest/v1/rpc/" + ham, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ch.khoaCongKhai, Authorization: "Bearer " + ch.khoaCongKhai },
      body: JSON.stringify({ p_ma: ma })
    }).then(function (r) {
      return r.json().then(function (d) { if (!r.ok) { var e = new Error((d && d.message) || "kho"); e.ma = r.status; throw e; } return d; });
    });
  }
  function loi(chu) { $(".ga__nhin-lai").textContent = chu; xong(""); }
  // Sửa lỗi 12/12 (review #19): trạm chưa trả bài thì KHÔNG để thẻ mẫu ("Toán · Tầng 3, phiếu 1 tuần 3") hay 8 phiếu khoá,
  // mà nói thật là chưa tải được, bài đã làm vẫn còn, kèm nút Tải lại. saiMa: mã trên máy không đúng (cần ba mẹ mở lại).
  function baoChuaTai(saiMa) {
    if (saiMa) datThe1("Kiên chưa nhận ra bạn trên máy này", "Bạn đăng nhập bằng tài khoản của bạn ở tramtuduy.org, rồi mở lại trang này nhé.",
      "Bài bạn đã làm vẫn còn nguyên.", "Đăng nhập", "/#/dang-nhap", false);
    else datThe1("Kiên chưa mở được phiếu của bạn", "Đường truyền đang chập chờn một chút. Bài bạn đã làm vẫn còn nguyên.",
      "Bạn bấm Tải lại sau vài giây nhé.", "Tải lại", location.pathname, false);
    var a = the[0] && $(".nut", the[0]), h = the[0] && $("img", the[0]);
    if (a && !saiMa) a.onclick = function (e) { e.preventDefault(); location.reload(); };
    if (h) h.src = "hinh/icon-tranh/luyen-de.webp";
    if (the[0]) the[0].removeAttribute("data-loi");
    var lich = $("#lt-mau");
    if (lich) { lich.innerHTML = ""; var p = document.createElement("p"); p.className = "mot-tuan__chua-tai";
      p.textContent = saiMa ? "Lịch phiếu của bạn hiện ra khi ba mẹ mở lại phòng học trên máy này." : "Kiên chưa mở được lịch phiếu tuần này. Bạn bấm Tải lại ở thẻ đầu tiên nhé.";
      lich.appendChild(p); }
    html.classList.remove("mot-tuan-cho");
  }

  var s = document.createElement("script");
  s.src = LD + "cau-hinh.js";
  s.onerror = function () { loi("Phòng học chưa kết nối được. Bạn tải lại trang giúp cô nhé."); };
  s.onload = function () {
    var ch = window.CAU_HINH;
    if (!ch || !window.fetch) { loi("Phòng học chưa kết nối được. Bạn tải lại trang giúp cô nhé."); return; }
    Promise.all([goi("ld_ho_so", ch), goi("ld_danh_sach", ch).catch(function () { return null; }), goi("ln_doi_tai", ch).catch(function () { return null; }),
      goi("tv_ho_so", ch).catch(function () { return null; })])
      .then(function (kq) {
        var hs = kq[0] || {}, ds = kq[1], ten = hs.ten || "", bai = hs.baiTuan || [];
        // Ngày đã có bài thật trong tuần này: tích xanh. Trước tuần 1 không tích ngày nào (bài làm trước khai giảng không tính vào tuần).
        var coBai = {}; if (!truocTuan1) bai.forEach(function (b) { if (b && b.ngay) coBai[String(b.ngay).slice(0, 10)] = true; });
        $$("li", duong).forEach(function (li) { if (coBai[li.getAttribute("data-ngay")] && !li.classList.contains("hom-nay")) li.classList.add("da-di"); });
        var P = phieuCua(ds);
        if (ds) veTuan(P);
        if (truocTuan1) {
          $(".ga__nhin-lai").textContent = ngayDv ? "Tối nay 19:45 có Đề đầu vào. Bạn làm thật bình tĩnh, Kiên ở ngay bên cạnh!" : "Thứ Hai 14/12 tuần 1 bắt đầu. Kiên hẹn bạn ở buổi học đầu tiên nhé!";
        } else {
          $(".ga__nhin-lai").textContent = bai.length
            ? "Bảy ngày qua bạn đã làm " + bai.length + " phiếu. Mình đi tiếp nào!"
            : "Tuần " + soTuan + " đang chờ bạn. Mình bắt đầu từ việc đầu tiên dưới đây nhé!";
        }
        if (!ds) baoChuaTai(false); else if (!ngayDv) theHomNay(P);
        datMat(bai, kq[2], kq[3]);
        xong(ten);
      }, function (e) {
        baoChuaTai(!!(e && /Đường dẫn chưa đúng/.test(e.message || "")));
        loi(e && /Đường dẫn chưa đúng/.test(e.message || "")
          ? "Máy này chưa nhận đúng mã của bạn. Ba mẹ mở lại từ trang Tài khoản giúp bạn nhé."
          : "Mạng đang chập chờn. Bạn tải lại trang giúp cô nhé.");
      });
  };
  document.head.appendChild(s);
  }
})();
