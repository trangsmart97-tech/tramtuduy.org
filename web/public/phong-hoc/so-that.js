/* Phòng học đọc số thật của từng bạn (08/12/2026, sau buổi thử của phụ huynh bạn Minh).
   - Máy có mã học sinh (localStorage "luyende-ma", hay ?ma=<mã> lần đầu; nút "Mở phòng học của con" ở trang Tài khoản ghi mã này):
     chế độ học sinh: tên thật (ld_ho_so), việc hôm nay (ld_hom_nay), con đường tuần chỉ tích ngày đã có bài thật.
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
        '<div><h1 id="may-la-chao">Chào bạn!</h1><p>Trạm chưa nhận ra máy này. Bạn nhờ ba mẹ mở <b>trang của ba mẹ</b>, rồi dùng máy này quét mã ở đó. Chỉ một lần thôi.</p></div></div>' +
        '<a class="nut nut--vien" href="?mau=1">Trong lúc chờ: xem phòng học mẫu</a>' +
        '<p class="may-la__phu">Ba mẹ: <a href="/#/dang-nhap">Đăng nhập</a> · Gia đình mới: <a href="https://zalo.me/0703091449" rel="noopener">Hẹn tư vấn với cô Trang</a></p></div>';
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

  var nay = new Date(), homNay = new Date(nay.getFullYear(), nay.getMonth(), nay.getDate());
  var truocTuan1 = homNay < TUAN_1;
  var soTuan = truocTuan1 ? 0 : Math.floor((homNay - TUAN_1) / 864e5 / 7) + 1;
  var dd = function (d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); };
  var iso = function (d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

  $(".ga__ngay").textContent = THU[nay.getDay()] + ", " + dd(nay) + (truocTuan1 ? " · Tuần 1 bắt đầu thứ Hai 14/12" : " · Tuần " + soTuan);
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
  if (the[1]) { $("h3", the[1]).textContent = "Luyện nghe · bài nghe đang mở"; }
  if (the[2]) { $("h3", the[2]).textContent = "Từ vựng · 6 từ mới mỗi ngày"; }
  function datThe1(tieuDe, dong, toi, nut, href, vien) {
    var t = the[0]; if (!t) return;
    $("h3", t).textContent = tieuDe;
    var p = $$("p", t); p[0].textContent = dong; p[1].textContent = toi;
    var a = $(".nut", t); a.textContent = nut; a.href = href;
    a.classList.toggle("nut--chinh", !vien); a.classList.toggle("nut--vien", !!vien);
    t.setAttribute("data-loi", vien ? "{ten} ơi, ghé đây trước nhé, Kiên chờ bạn!" : "{ten} ơi, phiếu hôm nay đang chờ. Bấm Bắt đầu nào!");
  }
  if (truocTuan1) {
    datThe1("Tuần 1 mở thứ Hai 14/12", "Phiếu đầu tiên mở đúng giờ buổi học. Từ giờ tới hôm ấy, bạn xem trước tuần 1 và làm thử phiếu mình thích nhé.",
      "Xem 8 phiếu của tuần 1", "Xem tuần 1", "#mot-tuan", true);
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

  var s = document.createElement("script");
  s.src = LD + "cau-hinh.js";
  s.onerror = function () { loi("Phòng học chưa kết nối được. Bạn tải lại trang giúp cô nhé."); };
  s.onload = function () {
    var ch = window.CAU_HINH;
    if (!ch || !window.fetch) { loi("Phòng học chưa kết nối được. Bạn tải lại trang giúp cô nhé."); return; }
    Promise.all([goi("ld_ho_so", ch), truocTuan1 ? Promise.resolve(null) : goi("ld_hom_nay", ch).catch(function () { return null; })])
      .then(function (kq) {
        var hs = kq[0] || {}, hn = kq[1], ten = hs.ten || "", bai = hs.baiTuan || [];
        // Ngày đã có bài thật trong tuần này: tích xanh
        var coBai = {}; bai.forEach(function (b) { if (b && b.ngay) coBai[String(b.ngay).slice(0, 10)] = true; });
        var soNgay = 0;
        $$("li", duong).forEach(function (li) { if (coBai[li.getAttribute("data-ngay")] && !li.classList.contains("hom-nay")) { li.classList.add("da-di"); soNgay++; } else if (coBai[li.getAttribute("data-ngay")]) soNgay++; });
        if (truocTuan1) {
          $(".ga__nhin-lai").textContent = ngayDv ? "Tối nay 19:45 có Đề đầu vào. Bạn làm thật bình tĩnh, Kiên ở ngay bên cạnh!" : "Thứ Hai 14/12 tuần 1 bắt đầu. Kiên hẹn bạn ở buổi học đầu tiên nhé!";
        } else {
          $(".ga__nhin-lai").textContent = bai.length
            ? "Bảy ngày qua bạn đã làm " + bai.length + " phiếu. Mình đi tiếp nào!"
            : "Tuần " + soTuan + " đang chờ bạn. Mình bắt đầu từ việc đầu tiên dưới đây nhé!";
          var de = hn && hn.de, m = de && /^tang3-tuan-(\d+)-(.+)-(\d+)$/.exec(de);
          if (m) {
            datThe1((MON[m[2]] || "Phiếu") + " · Tầng 3, phiếu " + m[3] + " tuần " + m[1], "Khoảng 25 phút · phiếu đang mở cho buổi học",
              "Mở phiếu trong Bài của bạn", "Bắt đầu", LD + "?hom-nay=1");
            var hinh = $("img", the[0]); if (hinh) hinh.src = "hinh/icon-tranh/" + (m[2] === "toan" ? "toan" : "luyen-de") + ".webp";
          } else {
            datThe1("Bài của bạn", "Phiếu của buổi tới sẽ mở đúng giờ học. Trong lúc chờ, bạn làm lại phiếu cũ để tiến bộ hơn lần đầu nhé.",
              "Xem thực đơn tuần", "Mở Bài của bạn", LD, true);
            var hinh2 = $("img", the[0]); if (hinh2) hinh2.src = "hinh/icon-tranh/luyen-de.webp";
          }
        }
        xong(ten);
      }, function (e) {
        loi(e && /Đường dẫn chưa đúng/.test(e.message || "")
          ? "Máy này chưa nhận đúng mã của bạn. Ba mẹ mở lại từ trang Tài khoản giúp bạn nhé."
          : "Mạng đang chập chờn. Bạn tải lại trang giúp cô nhé.");
      });
  };
  document.head.appendChild(s);
  }
})();
