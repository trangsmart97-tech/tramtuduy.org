/* Phòng trải nghiệm (QĐ-081, 12/12/2026): phần chạy chung của hai trang /trai-nghiem/, /dang-ky-danh-gia/ (trang /hop-tac/ bỏ theo cô Trang 12/12).
   - Hiện dần khi cuộn tới (nhẹ; tắt khi máy đặt giảm chuyển động).
   - Đánh dấu chặng đã ghé: cookie "ttd-thu-da" (vd "1.2.4") ở *.tramtuduy.org, do thanh công cụ ghi khi khách mở từng chặng.
     Chỉ là dấu đường đi trên máy này; không gửi đi đâu, không phải bài làm.
   - Mẫu đơn: gửi lời ngỏ qua hàm loi_ngo_gui (khách chỉ gửi được, không đọc được bảng). */
(function () {
  "use strict";
  var SUPABASE = "https://pqildzyhzpudfkjinhyx.supabase.co";
  var KHOA = "sb_publishable_A_TxFkSIx-evT5vTUEzp3w_vUIOH3l_"; // khoá công khai, được thiết kế để nằm trong trang web
  var thu = /(^|\.)localhost$/.test(location.hostname) || location.hostname === "127.0.0.1";

  // Bản xem thử trên máy: thư mục tĩnh cần "index.html" ở cuối
  if (thu) Array.prototype.forEach.call(document.querySelectorAll('a[href^="/"]'), function (a) {
    var h = a.getAttribute("href"), m = h.match(/^([^?#]*\/)([?#].*)?$/);
    if (m && m[1] !== "/") a.setAttribute("href", m[1] + "index.html" + (m[2] || ""));
  });

  // Hiện dần
  var cac = document.querySelectorAll(".hien");
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (ds) { ds.forEach(function (d) { if (d.isIntersecting) { d.target.classList.add("da-hien"); io.unobserve(d.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    Array.prototype.forEach.call(cac, function (x) { io.observe(x); });
  } else Array.prototype.forEach.call(cac, function (x) { x.classList.add("da-hien"); });

  // Chặng đã ghé
  var m = document.cookie.match(/(?:^|;\s*)ttd-thu-da=([0-9.]*)/);
  var da = m ? m[1].split(".").filter(Boolean) : [];
  var cd = document.querySelectorAll(".cd[data-chang]");
  if (cd.length) {
    var ke = null;
    Array.prototype.forEach.call(cd, function (o) {
      var so = o.getAttribute("data-chang");
      if (da.indexOf(so) >= 0) {
        o.classList.add("cd--da");
        var h = o.querySelector("h3"); var t = document.createElement("span"); t.className = "cd__da"; t.textContent = "✓ Đã ghé"; h.appendChild(t);
      } else if (!ke) ke = o;
    });
    var soDa = Array.prototype.filter.call(cd, function (o) { return o.classList.contains("cd--da"); }).length;
    var td = document.getElementById("tien-do");
    if (td && soDa) { td.textContent = "Bạn đã ghé " + soDa + " trên 6 chặng." + (soDa === 6 ? " Đi trọn rồi đấy! Hai lối tiếp theo ở cuối trang." : ""); td.hidden = false; }
    var nutDi = document.getElementById("nut-di");
    if (nutDi && soDa && ke) { nutDi.textContent = "Đi tiếp chặng " + ke.getAttribute("data-chang") + " →"; nutDi.href = ke.querySelector("a.nut").href; }
    else if (nutDi && soDa === 6) { nutDi.textContent = "Xem hai lối tiếp theo →"; nutDi.href = "#hai-loi"; }
  }

  // Mẫu đơn lời ngỏ
  var don = document.querySelector("form.don");
  if (!don) return;
  var bao = don.querySelector(".don__bao");
  function noi(chu) { bao.textContent = chu; bao.hidden = false; bao.focus(); }
  don.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = new FormData(don), than = { p_loai: don.getAttribute("data-loai"), p_nguon: don.getAttribute("data-nguon") };
    f.forEach(function (gt, ten) { if (ten.indexOf("p_") === 0) than[ten] = String(gt); });
    than.p_dong_y = !!don.querySelector('[name="p_dong_y"]:checked');
    var nut = don.querySelector('button[type="submit"]'); var chu = nut.textContent;
    nut.disabled = true; nut.textContent = "Đang gửi…"; bao.hidden = true;
    fetch(SUPABASE + "/rest/v1/rpc/loi_ngo_gui", { method: "POST", body: JSON.stringify(than),
      headers: { "Content-Type": "application/json", apikey: KHOA } })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { if (!r.ok) throw new Error(d && d.message ? d.message : ""); return d; }); })
      .then(function () {
        var xong = document.getElementById("don-xong");
        don.hidden = true; xong.hidden = false; xong.focus();
      })
      .catch(function (l) {
        nut.disabled = false; nut.textContent = chu;
        noi(l.message && !/fetch|network/i.test(l.message) ? l.message : "Chưa gửi được vì mạng chập chờn. Anh chị kiểm tra wifi rồi bấm gửi lại nhé.");
      });
  });
})();
