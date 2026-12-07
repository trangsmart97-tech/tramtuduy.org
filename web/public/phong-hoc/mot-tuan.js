/* Phòng học · khối "Một tuần, 8 phiếu" (cô Trang góp ý 07/12/2026).
   Vẽ bảy ngày tuần 1 theo KHUNG CHƯƠNG TRÌNH 18 TUẦN v2 (lich-khung-v2.js, sinh bằng gen_lich.py), trạng thái minh hoạ lúc tối thứ Năm 17/12:
   phiếu nào tới giờ buổi học mới mở. Không gọi máy chủ, không có dữ liệu thật. Bấm một phiếu mở Bài của bạn bản mẫu.
   Phòng sắp mở (Từ vựng, Lớp Viết, Ngữ pháp): bấm thì báo nhẹ tại chỗ, không nhảy tới chỗ trống. */
(function () {
  "use strict";
  // Tuần 1 mở tự do cho mọi người (cô Trang 07/12): mỗi ngày là một cột, mỗi phiếu là một thẻ lớn có ảnh cốt lõi (Canva) và chủ đề nổi bật.
  var L = window.LICH_KHUNG, o = document.getElementById("lt-mau");
  var CHU_DE = { // chủ đề nổi bật của 8 phiếu tuần 1
    "tang3-tuan-1-tieng-anh-1": "Việc làm hằng ngày, việc đang làm", "tang3-tuan-1-tieng-viet-1": "Không có việc gì khó",
    "tang3-tuan-1-lich-su-1": "Từ trống đồng đến Bạch Đằng", "tang3-tuan-1-tieng-anh-2": "Tìm đúng câu chứa câu trả lời",
    "tang3-tuan-1-tieng-viet-2": "Ngày hội đổi sách cũ", "tang3-tuan-1-toan-1": "Dãy số có quy luật",
    "tang3-tuan-1-khoa-hoc-1": "Chuỗi thức ăn, lưới thức ăn", "tang3-tuan-1-toan-2": "Sơ đồ đoạn thẳng tìm hai số" };
  var MO_TA = {
    "tang3-tuan-1-toan-1": "Năm chồng kẹo vuông cao dần đều", "tang3-tuan-1-toan-2": "Hai thanh sô-cô-la song song, thanh trên dài hơn một khúc",
    "tang3-tuan-1-tieng-anh-1": "Bảy chiếc bánh quy xếp hàng và một tách trà đang bốc khói", "tang3-tuan-1-tieng-anh-2": "Lá thư mở, kính lúp soi sáng một dòng chữ",
    "tang3-tuan-1-tieng-viet-1": "Ngọn núi nhỏ có lối đi xoắn lên đỉnh", "tang3-tuan-1-tieng-viet-2": "Hai chồng sách cũ, một cuốn chuyền sang chồng bên kia",
    "tang3-tuan-1-khoa-hoc-1": "Lá sồi, hạt sồi, tượng con sóc và con diều hâu xếp thành hàng", "tang3-tuan-1-lich-su-1": "Trống đồng có ngôi sao giữa mặt trống và đàn chim bay quanh" };
  var LOGO = { "Toán": "toan", "Tiếng Anh": "anh", "Tiếng Việt": "viet", "Khoa học": "khoa", "Lịch sử": "su", "Địa lý": "dia" };
  // Đường vào làm thử tự do tuần 1 (phiên Web dựng chế độ khach=1 trong tang3.html). Phòng học chỉ đẩy lên web khi đường này đã chạy thật.
  var vaoPhieu = function (ma) { return "https://luyende.tramtuduy.org/tang3.html?de=" + encodeURIComponent(ma) + "&khach=1"; };
  var THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"], hai = function (n) { return ("0" + n).slice(-2); };
  var chu = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  if (L && o) {
    var buoi = L.buoi.filter(function (b) { return b.tuan === 1; });
    var t2 = new Date(L.tuan[0].thuHai + "T00:00:00+07:00").getTime(), H = "";
    for (var i = 0; i < 7; i++) {
      var d = new Date(t2 + i * 864e5), k = d.toDateString();
      var ghi = (L.khac || []).filter(function (x) { return x.tuan === 1 && new Date(x.mo).toDateString() === k; })
        .map(function (x) { return x.ten === "Cốt lõi" ? "Tự học Cốt lõi" : x.ten; });
      var trong = buoi.filter(function (b) { return new Date(b.mo).toDateString() === k; });
      H += '<li class="tuan1__ngay' + (trong.length ? "" : " tuan1__ngay--nghi") + '"><p class="tuan1__thu"><b>' + THU[d.getDay()] + "</b> " + hai(d.getDate()) + "/" + hai(d.getMonth() + 1) + "</p>";
      trong.forEach(function (b) {
        var mo = new Date(b.mo), gio = hai(mo.getHours()) + ":" + hai(mo.getMinutes());
        H += '<a class="tuan1__phieu" href="' + chu(vaoPhieu(b.ma)) + '" aria-label="' + chu(b.mon + " phiếu " + b.so + ": " + (CHU_DE[b.ma] || "") + ". Làm thử") + '">' +
          '<span class="tuan1__anh"><img src="hinh/mon/' + chu(b.ma) + '.webp" alt="' + chu(MO_TA[b.ma] || "") + '" width="320" height="320" loading="lazy">' +
          '<img class="tuan1__logo" src="hinh/mon-hoc/mon-' + (LOGO[b.mon] || "toan") + '.webp" alt="" width="40" height="40"><span class="tuan1__so">' + b.so + "</span></span>" +
          '<span class="tuan1__chu"><span class="tuan1__mon">' + chu(b.mon) + " · " + gio + "</span><b>" + chu(CHU_DE[b.ma] || b.mon + " phiếu " + b.so) + '</b><span class="tuan1__vao">Làm thử →</span></span></a>';
      });
      ghi.forEach(function (g) { H += '<p class="tuan1__ghi">' + chu(g) + (g === "Tự học Cốt lõi" ? "<span>Tự kiểm lại điều cốt lõi cả tuần</span>" : g === "Thực chiến" ? "<span>Làm đề như thi thật</span>" : "") + "</p>"; });
      H += "</li>";
    }
    o.innerHTML = '<ol class="tuan1">' + H + "</ol>";
  }
  [].forEach.call(document.querySelectorAll("a[data-sap-mo]"), function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var t = a.querySelector(".sap-mo"); if (!t) return;
      t.textContent = "Sắp mở · Kiên báo bạn khi phòng mở nhé"; a.classList.add("bao");
      setTimeout(function () { t.textContent = "Sắp mở"; a.classList.remove("bao"); }, 2600);
    });
  });
})();
