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

  // Bụi sao: những đốm sáng nhỏ trôi chậm sau nền đêm; lớp xa trôi chậm hơn lớp gần khi cuộn. Giảm chuyển động: vẽ một lần, đứng yên.
  // Hai lớp: nền đêm cả trang (cố định) và khối mở đầu nền sáng (cô Trang 12/12: giữ nền ban đầu, chỉ thêm đốm sáng: vàng mật, tím nhạt).
  function buiSao(cv, sang, manHinh) {
    if (!cv || !cv.getContext) return;
    var g = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, sao = [], dung = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var mau1 = sang ? "210,160,108" : "240,206,150", mau2 = sang ? "120,96,170" : "226,220,255";
    function tao() {
      var r = sang && !manHinh ? cv.parentNode.getBoundingClientRect() : { width: innerWidth, height: innerHeight };
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(sang ? 45 : 150, W * H / (sang ? 10000 : 9000))); sao = [];
      for (var i = 0; i < n; i++) {
        var sau = Math.random();
        sao.push({ x: Math.random() * W, y: Math.random() * H, r: (sang ? 1 : .35) + sau * (sang ? 2.2 : 1.25), a: (sang ? .45 : .18) + sau * (sang ? .45 : .55), sau: sau,
          vx: (Math.random() - .5) * .06, vy: -(.03 + sau * .12), pha: Math.random() * 6.28, nhip: .004 + Math.random() * .012,
          vang: Math.random() < (sang ? .6 : .22) });
      }
    }
    var cuonTruoc = scrollY;
    function ve() {
      g.clearRect(0, 0, W, H);
      var dc = sang ? 0 : scrollY - cuonTruoc; cuonTruoc = scrollY;
      for (var i = 0; i < sao.length; i++) {
        var s = sao[i];
        if (!dung) { s.x += s.vx; s.y += s.vy - dc * (.04 + s.sau * .16); s.pha += s.nhip; }
        if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; } else if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W; }
        if (s.x < -4) s.x = W + 4; else if (s.x > W + 4) s.x = -4;
        var a = s.a * (dung ? 1 : .65 + .35 * Math.sin(s.pha)), m = s.vang ? mau1 : mau2;
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.2832); g.fillStyle = "rgba(" + m + "," + a + ")"; g.fill();
        if (s.r > 1.2) { g.beginPath(); g.arc(s.x, s.y, s.r * 3, 0, 6.2832); g.fillStyle = "rgba(" + m + "," + a * .09 + ")"; g.fill(); }
      }
      if (!dung && !document.hidden) requestAnimationFrame(ve);
    }
    tao(); ve();
    var hen; addEventListener("resize", function () { clearTimeout(hen); hen = setTimeout(function () { tao(); if (dung) ve(); }, 150); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden && !dung) requestAnimationFrame(ve); });
  }
  buiSao(document.querySelector("canvas.bui-sao:not(.bui-sao--mo):not(.bui-sao--chang)"), false);
  buiSao(document.querySelector("canvas.bui-sao--chang"), true, true);
  buiSao(document.querySelector("canvas.bui-sao--mo"), true);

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
    // Cô Trang 12/12: hai nút mở đầu cố định "Vào chặng 1" và "Xem cả 6 chặng", không đổi theo chặng đã ghé.
  }

  // Sân khấu sáu chặng (máy tính, iPad ngang): cuộn hay bấm tới chặng nào, sân khấu bên trái hiện ảnh thật của phòng đó.
  var sk = document.getElementById("san-khau");
  if (sk && cd.length) {
    var san = sk.parentNode, dang = null, rong = matchMedia("(min-width: 1024px)");
    var khung = document.createElement("div"); khung.className = "sk__khung";
    khung.innerHTML = '<div class="sk__thanh" aria-hidden="true"><i></i><i></i><i></i><span></span></div>';
    var anh = [];
    Array.prototype.forEach.call(cd, function (o) {
      var a = o.querySelector(".cd__anh").cloneNode(); a.className = "sk__anh"; a.loading = "eager"; khung.appendChild(a); anh.push(a);
    });
    var chu = document.createElement("div"); chu.className = "sk__chu"; chu.setAttribute("aria-live", "polite");
    sk.appendChild(khung); sk.appendChild(chu); sk.hidden = false;
    function chon(o) {
      if (o === dang) return; dang = o;
      Array.prototype.forEach.call(cd, function (x, i) { var co = x === o; x.classList.toggle("dang-chon", co); x.setAttribute("aria-current", co ? "true" : "false"); anh[i].classList.toggle("hien-anh", co); });
      var h = o.querySelector("h3").cloneNode(true), gio = h.querySelector(".cd__gio"), da = h.querySelector(".cd__da");
      if (gio) gio.remove(); if (da) da.remove();
      var p = o.querySelectorAll(".cd__than p"), nut = o.querySelector("a.nut").cloneNode(true);
      chu.innerHTML = ""; chu.classList.remove("sk__doi"); void chu.offsetWidth; chu.classList.add("sk__doi");
      var so = document.createElement("p"); so.className = "sk__so";
      so.textContent = "Chặng " + o.getAttribute("data-chang") + " · " + (gio ? gio.textContent : "") + (da ? " · ✓ Đã ghé" : "");
      chu.appendChild(so); chu.appendChild(h);
      Array.prototype.forEach.call(p, function (x) { var c = x.cloneNode(true); if (c.classList.contains("cd__bame")) c.className = "sk__bame"; chu.appendChild(c); });
      nut.innerHTML = nut.innerHTML.replace(/ →$/, "") + " →"; chu.appendChild(nut);
      khung.querySelector(".sk__thanh span").textContent = h.textContent.trim();
    }
    function bat() {
      var co = rong.matches; san.classList.toggle("co-san-khau", co);
      Array.prototype.forEach.call(cd, function (o) { if (co) { o.tabIndex = 0; } else { o.removeAttribute("tabindex"); o.removeAttribute("aria-current"); } });
      if (co) { dang = null; chon(cd[0]); }
    }
    Array.prototype.forEach.call(cd, function (o) {
      o.addEventListener("click", function (e) { if (rong.matches && !e.target.closest("a")) chon(o); });
      o.addEventListener("keydown", function (e) { if (rong.matches && (e.key === "Enter" || e.key === " ") && e.target === o) { e.preventDefault(); chon(o); } });
    });
    var cho = false;
    window.addEventListener("scroll", function () {
      if (!rong.matches || cho) return; cho = true;
      requestAnimationFrame(function () {
        cho = false; var giua = innerHeight * 0.45, gan = null, kc = 1e9;
        Array.prototype.forEach.call(cd, function (o) { var r = o.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - giua); if (d < kc) { kc = d; gan = o; } });
        var rs = san.getBoundingClientRect(); if (gan && rs.top < innerHeight && rs.bottom > 0) chon(gan);
      });
    }, { passive: true });
    (rong.addEventListener ? rong.addEventListener("change", bat) : rong.addListener(bat)); bat();
  }

  // Mẫu đơn lời ngỏ
  var don = document.querySelector("form.don");
  if (!don) return;
  var bao = don.querySelector(".don__bao");
  function noi(chu) { bao.textContent = chu; bao.hidden = false; bao.focus(); }
  don.addEventListener("submit", function (ev) {
    ev.preventDefault();
    // Nguồn: vào từ Phòng trải nghiệm hay mở thẳng (tổng duyệt S7 12/12).
    var tuPhong = /\/trai-nghiem\//.test(document.referrer || "");
    var f = new FormData(don), than = { p_loai: don.getAttribute("data-loai"), p_nguon: tuPhong ? don.getAttribute("data-nguon") : "truc-tiep" };
    f.forEach(function (gt, ten) { if (ten.indexOf("p_") === 0) than[ten] = String(gt); });
    than.p_dong_y = !!don.querySelector('[name="p_dong_y"]:checked');
    // Kiểm trên máy trước khi gửi (form có novalidate nên trình duyệt không tự chặn).
    var thieu = null;
    Array.prototype.forEach.call(don.querySelectorAll("[required]"), function (o) {
      if (thieu) return;
      if (o.type === "checkbox" ? !o.checked : !String(o.value).trim()) thieu = o;
    });
    if (thieu) {
      noi(thieu.type === "checkbox" ? "Anh chị đánh dấu ô đồng ý giúp Trạm nhé." : "Anh chị điền giúp ô “" + ((don.querySelector('label[for="' + thieu.id + '"]') || {}).textContent || "còn trống").trim() + "” nhé.");
      return;
    }
    var so = String(than.p_dien_thoai || "").replace(/[^0-9]/g, "").replace(/^84(?=[0-9]{9}$)/, "0");
    if (than.p_dien_thoai !== undefined && !/^0[0-9]{9}$/.test(so)) { noi("Số điện thoại cần đủ 10 chữ số, bắt đầu bằng 0, ví dụ 0901 234 567."); return; }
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
        // Chỉ hiện lời của chính Trạm (tiếng Việt, có dấu); lỗi máy chủ thì nói bằng lời dễ hiểu kèm Zalo (tổng duyệt S7 12/12).
        var loiTram = l.message && /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(l.message) && l.message.length < 160;
        noi(loiTram ? l.message : "Trạm chưa nhận được lời nhắn vì đường truyền đang trục trặc. Anh chị thử lại sau ít phút, hoặc nhắn Zalo cô Trang 070 3091 449 nhé.");
      });
  });
})();
