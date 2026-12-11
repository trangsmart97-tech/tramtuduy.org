// Máy học (cô Trang chốt 08/12/2026): mỗi bạn học trên tối đa 2 máy (iPad, máy tính).
// Tệp này giống hệt ở luyende và luyennghe. Nạp NGAY SAU cau-hinh.js, trước mọi lời gọi máy chủ.
// - Mã máy: sinh một lần, nhớ ở cookie chung *.tramtuduy.org (luyende và luyennghe thấy cùng một mã) và localStorage.
// - Dấu máy: băm loại máy, màn hình, múi giờ; máy chủ dùng để nhận ra cùng một máy khi cookie bị trình duyệt xoá.
// - Chỉ LÀM BÀI mới tính máy (cô Trang 11/12, mẹ một bạn mở web trên điện thoại để xem bị màn chờ): lời gọi làm bài
//   (bắt đầu, lưu, nộp, gửi câu…) có p_ma thì trước lời gọi đầu tiên trang hỏi ld_may_vao và gửi kèm tiêu đề x-may-hoc.
//   Lời gọi xem (danh sách, kết quả, hồ sơ, việc hôm nay, Phòng học) không hỏi máy, không gửi tiêu đề: ba mẹ xem trên máy nào cũng được.
// - Máy thứ 3 bắt đầu làm bài: trang hiện màn chờ nhẹ nhàng, có lối "Ba mẹ chỉ xem kết quả học của con?" sang hồ sơ.
// - Máy chủ chưa có ld_may_vao (trang cũ) thì đi tiếp như trước.
(function () {
  "use strict";
  if (window.MAY_HOC) return;
  var TEN = "ttd-may", MAU = /^[A-Za-z0-9]{16,64}$/;

  // Mã học sinh chung cho mọi trang con (cô Trang 08/12, phụ huynh bạn Minh báo luyennghe vẫn "Chào bạn!"):
  // mỗi trang con nhớ mã trong máy của riêng nó; cookie "ttd-ma" ở *.tramtuduy.org nối chúng lại.
  // ?ma= hay mã đã nhớ → ghi cookie; trang chưa có mã mà cookie có → nhớ mã ấy trước khi trang đọc (tệp này nạp trước mã của trang).
  (function () {
    var HOP = /^[0-9a-z]{24,64}$/, mienMa = /(^|\.)tramtuduy\.org$/.test(location.hostname) ? "; domain=.tramtuduy.org" : "";
    var tuUrl = new URLSearchParams(location.search).get("ma") || "", nho = "", bk = "";
    try { nho = localStorage.getItem("luyende-ma") || localStorage.getItem("luyennghe-ma") || ""; } catch (e) {}
    var m = document.cookie.match(/(?:^|;\s*)ttd-ma=([0-9a-z]{24,64})/); bk = m ? m[1] : "";
    var ma = HOP.test(tuUrl) ? tuUrl : HOP.test(nho) ? nho : bk;
    if (!HOP.test(ma)) return;
    if (!HOP.test(nho) && !HOP.test(tuUrl)) try { localStorage.setItem("luyende-ma", ma); localStorage.setItem("luyennghe-ma", ma); } catch (e) {}
    if (laMayXem()) return;   // máy ba mẹ, máy của cô: không ghi mã của con vào cookie chung
    // Ghi lại MỖI lần mở trang (sửa lỗi 12/12, review #15): Safari chỉ giữ cookie do trang ghi 7 ngày kể từ lần ghi cuối.
    document.cookie = "ttd-ma=" + ma + "; path=/; max-age=34560000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + mienMa;
  })();

  // Máy xem: trang "Máy này là máy nào" hay lối ba mẹ đã đánh dấu ttd-loai = bame (ba mẹ) / co (các cô).
  function laMayXem() { return /(?:^|;\s*)ttd-loai=(bame|co)(?:;|$)/.test(document.cookie); }
  // Lời gọi làm bài (luyende thi.html, tang3.html; luyennghe nghe.html; tramtuduy.org/tu-vung/). Các lời gọi khác là xem.
  var LAM_BAI = /\/rpc\/(ld_bat_dau|ld_luu|ld_nop|ld_khoa|ld_tai_anh|ld_xoa_anh|ld_t3_bat_dau|ld_t3_luu|ld_t3_nop|ld_t3_ly_do|ln_nop|ln_ghi_loi|ln_tu_sua|tv_ghi|tv_gui_cau)(\?|$)/;
  var maCon = "";

  function docCookie() { var m = document.cookie.match(/(?:^|;\s*)ttd-may=([A-Za-z0-9]{16,64})/); return m ? m[1] : ""; }
  function docKho() { try { return localStorage.getItem(TEN) || ""; } catch (e) { return ""; } }
  function moi() {
    var a = new Uint8Array(16), s = "";
    try { crypto.getRandomValues(a); } catch (e) { for (var j = 0; j < 16; j++) a[j] = Math.floor(Math.random() * 256); }
    for (var i = 0; i < 16; i++) s += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return s;
  }
  var id = docCookie(); if (!MAU.test(id)) id = docKho(); if (!MAU.test(id)) id = moi();
  try { localStorage.setItem(TEN, id); } catch (e) { /* máy chặn lưu */ }
  var mien = /(^|\.)tramtuduy\.org$/.test(location.hostname) ? "; domain=.tramtuduy.org" : "";
  document.cookie = TEN + "=" + id + "; path=/; max-age=34560000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + mien;

  var n = navigator, ua = n.userAgent || "", cham = n.maxTouchPoints || 0, w = screen.width || 0, h = screen.height || 0, tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* không sao */ }

  var loai = /iPad/.test(ua) || (/Macintosh/.test(ua) && cham > 1) ? "iPad"
    : /iPhone/.test(ua) ? "iPhone"
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Điện thoại Android" : "Máy tính bảng Android")
    : /CrOS/.test(ua) ? "Chromebook"
    : /Macintosh/.test(ua) ? "Máy tính Mac"
    : /Windows/.test(ua) ? "Máy tính Windows"
    : /Linux/.test(ua) ? "Máy tính Linux" : "Máy khác";
  var duyet = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  var moTa = loai + (duyet ? " · " + duyet : "");
  // Dấu máy chỉ gồm những gì của CHÍNH CÁI MÁY, không đổi theo trình duyệt (sửa lỗi 12/12, review #14): một iPad mở trong Zalo
  // rồi Safari, Chrome rồi Safari, hay máy tính đổi mức phóng to vẫn là một máy. Bỏ chuỗi trình duyệt, platform, ngôn ngữ,
  // devicePixelRatio (đổi khi phóng to). Hai máy cùng đời, cùng màn hình của một bạn có thể bị nhận là một: chấp nhận, vì thà
  // tính thiếu một máy còn hơn chặn nhầm bạn đang học. Máy đã ghi dấu cũ vẫn được nhận nhờ mã máy, máy chủ cập nhật dấu mới.
  var chuoi = ["v2", loai, cham > 1 ? "cham" : "chuot", Math.min(w, h) + "x" + Math.max(w, h), tz].join("|");
  function bam(s, k) { var x = k >>> 0; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return ("0000000" + x.toString(16)).slice(-8); }
  var dau = bam(chuoi, 2166136261) + bam(chuoi, 3166136261);
  var the = id + "~" + dau;

  var goc = window.fetch.bind(window), cho = {};
  // Sửa lỗi 12/12 (review #4): mạng chập hay máy chủ bận (429, 5xx) lúc cả lớp cùng bấm bắt đầu thì hỏi lại 2 lần (0,8 s, 2 s);
  // vẫn hỏng thì KHÔNG nhớ lần hỏng, lời gọi làm bài sau sẽ hỏi lại, để máy không bị báo nhầm "tối đa 2 máy".
  function hoiMay(ma, coSo, khoa, lan) {
    return goc(coSo + "/rest/v1/rpc/ld_may_vao", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: khoa, "x-may-hoc": the },
      body: JSON.stringify({ p_ma: ma, p_may: id, p_dau: dau, p_mo_ta: moTa })
    }).then(function (r) {
      if (r.ok) return r.json().catch(function () { return { hong: true }; });
      // Chỉ 429, 5xx (và mất mạng, ở dưới) là hỏng tạm thời, hỏi lại. 4xx khác (404 máy chủ cũ, 400 "Đường dẫn chưa đúng") đi tiếp như trước.
      return r.status === 429 || r.status >= 500 ? { hong: true } : null;
    }, function () { return { hong: true }; }).then(function (kq) {
      if (kq && kq.hong && lan < 2) return new Promise(function (x) { setTimeout(x, lan ? 2000 : 800); }).then(function () { return hoiMay(ma, coSo, khoa, lan + 1); });
      return kq;
    });
  }
  function vao(ma, coSo, khoa) {
    if (!cho[ma]) cho[ma] = hoiMay(ma, coSo, khoa, 0).then(function (kq) {
      if (kq && kq.hong) { delete cho[ma]; return; }
      if (kq && kq.ok === false) { manCho(kq); return new Promise(function () {}); }   // dừng trang ở màn chờ
    });
    return cho[ma];
  }

  window.fetch = function (url, opt) {
    var u = typeof url === "string" ? url : (url && url.url) || "";
    var i = u.indexOf("/rest/v1/rpc/");
    if (i < 0 || !LAM_BAI.test(u) || !opt || typeof opt.body !== "string") return goc(url, opt);   // xem: không đếm máy
    var ma = ""; try { ma = JSON.parse(opt.body).p_ma || ""; } catch (e) { /* không phải JSON */ }
    if (!ma) return goc(url, opt);   // khách làm thử: không mã, không đếm máy
    maCon = ma;
    var dau2 = new Headers(opt.headers || {}); dau2.set("x-may-hoc", the);
    var opt2 = {}; for (var k in opt) opt2[k] = opt[k]; opt2.headers = dau2;
    return vao(ma, u.slice(0, i), dau2.get("apikey") || "").then(function () { return goc(url, opt2); });
  };

  function ngay(s) { var d = new Date(s); if (isNaN(d)) return ""; var p = function (x) { return (x < 10 ? "0" : "") + x; }; return p(d.getDate()) + "/" + p(d.getMonth() + 1); }
  function thoat(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function manCho(kq) {
    var hoSo = "https://tramtuduy.org/hoc-sinh/ho-so/" + (/^[0-9a-z]{24,64}$/.test(maCon) ? "?ma=" + maCon : "");
    var ds = (kq.cacMay || []).map(function (m) { return "<li>" + thoat(m.moTa) + " <span>· dùng gần nhất " + ngay(m.lanCuoi) + "</span></li>"; }).join("");
    var ve = function () {
      document.title = "Máy này đang chờ · Trạm Tư Duy";
      document.body.innerHTML =
        '<main id="may-cho" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:#f7f3ea;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Arial,sans-serif;color:#1f2a44">' +
        '<div style="max-width:520px;width:100%;background:#fff;border-radius:18px;padding:32px 28px;box-shadow:0 6px 28px rgba(31,42,68,.08);line-height:1.6">' +
        '<p style="margin:0 0 6px;font-size:15px;color:#5a6478">Trạm Tư Duy</p>' +
        '<h1 style="margin:0 0 14px;font-size:28px;line-height:1.25">Máy này đang chờ</h1>' +
        '<p style="margin:0 0 14px;font-size:19px">' + thoat(kq.thongBao || "Mỗi bạn học trên tối đa 2 máy. Ba mẹ nhắn cô Ngọc để gỡ máy cũ nhé.") + '</p>' +
        (ds ? '<p style="margin:0 0 6px;font-size:17px">Phòng học của bạn đang mở trên:</p><ul style="margin:0 0 16px;padding-left:22px;font-size:17px">' + ds + '</ul>' : '') +
        '<p style="margin:0 0 22px;font-size:17px;color:#3c4760">Cô gỡ xong, bạn bấm nút dưới đây là vào học được trên máy này.</p>' +
        '<button type="button" onclick="location.reload()" style="font:inherit;font-size:18px;font-weight:600;background:#2f4a8a;color:#fff;border:0;border-radius:12px;padding:14px 22px;min-height:48px;cursor:pointer">Tải lại trang</button>' +
        '<div style="margin:26px 0 0;padding:16px 18px;background:#fff6d6;border-radius:12px;font-size:17px">' +
        '<p style="margin:0 0 6px;font-weight:600">Ba mẹ chỉ xem kết quả học của con?</p>' +
        '<a id="may-cho-ba-me" href="' + thoat(hoSo) + '" style="color:#2f4a8a;font-weight:600;font-size:18px">Bấm vào đây</a>' +
        '<span style="color:#3c4760"> để mở trang ba mẹ. Xem kết quả không tính vào 2 máy học.</span></div>' +
        '</div></main>';
      var a = document.getElementById("may-cho-ba-me");
      if (a) a.addEventListener("click", function () {   // ba mẹ tự nhận: đánh dấu máy xem để lần sau không hỏi máy
        document.cookie = "ttd-loai=bame; path=/; max-age=34560000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + mien;
      });
      window.scrollTo(0, 0);
    };
    if (document.body) ve(); else document.addEventListener("DOMContentLoaded", ve);
  }

  // Hỏi máy ngay khi mở trang (trang nghe bài chỉ gọi máy chủ lúc nộp: không để bạn làm xong mới biết máy đang chờ).
  // Chỉ trang nghe bài (luyennghe nghe.html) hỏi sớm, vì trang chỉ gọi máy chủ lúc nộp; máy xem thì không hỏi.
  function hoiNgay() {
    var ch = window.CAU_HINH; if (!ch || !ch.supabase || laMayXem()) return;
    if (!(/^luyennghe\./.test(location.hostname) && /\/nghe\.html$/.test(location.pathname))) return;
    var ma = new URLSearchParams(location.search).get("ma") || "";
    if (!/^[0-9a-z]{24,64}$/.test(ma)) try { ma = localStorage.getItem("luyende-ma") || localStorage.getItem("luyennghe-ma") || ""; } catch (e) { ma = ""; }
    if (/^[0-9a-z]{24,64}$/.test(ma)) { maCon = ma; vao(ma, ch.supabase, ch.khoaCongKhai || ""); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hoiNgay); else hoiNgay();

  window.MAY_HOC = { id: id, dau: dau, moTa: moTa, the: the };
})();
