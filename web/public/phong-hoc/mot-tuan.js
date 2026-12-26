/* Phòng học · khối "Một tuần, 8 phiếu" (cô Trang góp ý 07/12/2026).
   Vẽ bảy ngày tuần 1 theo KHUNG CHƯƠNG TRÌNH 18 TUẦN v2 (lich-khung-v2.js, sinh bằng gen_lich.py), trạng thái minh hoạ lúc tối thứ Năm 17/12:
   phiếu nào tới giờ buổi học mới mở. Không gọi máy chủ, không có dữ liệu thật. Bấm một phiếu mở Bài của bạn bản mẫu.
   Phòng sắp mở (Từ vựng, Lớp Viết, Ngữ pháp): bấm thì báo nhẹ tại chỗ, không nhảy tới chỗ trống. */
(function () {
  "use strict";
  // Tuần 1 mở tự do cho mọi người (cô Trang 07/12): mỗi ngày là một cột, mỗi phiếu là một thẻ lớn có ảnh cốt lõi (Canva) và chủ đề nổi bật.
  var L = window.LICH_KHUNG, o = document.getElementById("lt-mau");
  var CHU_DE = { // chủ đề nổi bật của từng phiếu, tuần 1 đến 3; tuần mới thì thêm chủ đề, mô tả ảnh và ảnh món hinh/mon/<mã phiếu>.webp
    "tang3-tuan-1-tieng-anh-1": "Việc làm hằng ngày, việc đang làm", "tang3-tuan-1-tieng-viet-1": "Không có việc gì khó",
    "tang3-tuan-1-lich-su-1": "Từ trống đồng đến Bạch Đằng", "tang3-tuan-1-tieng-anh-2": "Tìm đúng câu chứa câu trả lời",
    "tang3-tuan-1-tieng-viet-2": "Ngày hội đổi sách cũ", "tang3-tuan-1-toan-1": "Dãy số có quy luật",
    "tang3-tuan-1-khoa-hoc-1": "Chuỗi thức ăn, lưới thức ăn", "tang3-tuan-1-toan-2": "Sơ đồ đoạn thẳng tìm hai số",
    "tang3-tuan-2-dia-ly-1": "Hai nửa Trái Đất, hai mùa",
    "tang3-tuan-2-khoa-hoc-1": "Năng lượng đến từ đâu?",
    "tang3-tuan-2-tieng-anh-1": "Kể lại việc đã xảy ra",
    "tang3-tuan-2-tieng-anh-2": "Bài này chủ yếu nói về điều gì?",
    "tang3-tuan-2-tieng-viet-1": "Bác bàng sân trường",
    "tang3-tuan-2-tieng-viet-2": "Dòng sông trên bức tranh",
    "tang3-tuan-2-toan-1": "Bảng đầu vào, đầu ra và sơ đồ từng bước",
    "tang3-tuan-2-toan-2": "Diện tích trên lưới ô vuông và ghép hình",
    "tang3-tuan-3-khoa-hoc-1": "Vì sao bóng đèn sáng?",
    "tang3-tuan-3-lich-su-1": "Ba lần thắng quân Nguyên",
    "tang3-tuan-3-tieng-anh-1": "Một gốc từ, nhiều dạng từ",
    "tang3-tuan-3-tieng-anh-2": "Cùng một ý, nói bằng lời khác",
    "tang3-tuan-3-tieng-viet-1": "Chợ hoa ngày cuối năm",
    "tang3-tuan-3-tieng-viet-2": "Lý lẽ và dẫn chứng",
    "tang3-tuan-3-toan-1": "Dấu hiệu chia hết và đếm các số chia hết",
    "tang3-tuan-3-toan-2": "Suy luận logic bằng bảng" };
  var MO_TA = {
    "tang3-tuan-1-toan-1": "Năm chồng kẹo vuông cao dần đều", "tang3-tuan-1-toan-2": "Hai thanh sô-cô-la song song, thanh trên dài hơn một khúc",
    "tang3-tuan-1-tieng-anh-1": "Bảy chiếc bánh quy xếp hàng và một tách trà đang bốc khói", "tang3-tuan-1-tieng-anh-2": "Lá thư mở, kính lúp soi sáng một dòng chữ",
    "tang3-tuan-1-tieng-viet-1": "Ngọn núi nhỏ có lối đi xoắn lên đỉnh", "tang3-tuan-1-tieng-viet-2": "Hai chồng sách cũ, một cuốn chuyền sang chồng bên kia",
    "tang3-tuan-1-khoa-hoc-1": "Lá sồi, hạt sồi, tượng con sóc và con diều hâu xếp thành hàng", "tang3-tuan-1-lich-su-1": "Trống đồng có ngôi sao giữa mặt trống và đàn chim bay quanh",
    "tang3-tuan-2-dia-ly-1": "Quả cầu Trái Đất có đường xích đạo vàng, nửa trên phủ tuyết, nửa dưới xanh mùa hè",
    "tang3-tuan-2-khoa-hoc-1": "Tua-bin gió và tấm pin mặt trời bên này, cục than đá bên kia",
    "tang3-tuan-2-tieng-anh-1": "Tấm bưu thiếp cũ có tem, tấm ảnh nhỏ và bông hoa ép khô",
    "tang3-tuan-2-tieng-anh-2": "Cây đước nhỏ với bộ rễ chống đứng trong nước",
    "tang3-tuan-2-tieng-viet-1": "Cây bàng nhỏ lá to, vài chiếc lá đã chuyển đỏ",
    "tang3-tuan-2-tieng-viet-2": "Bức tranh cánh đồng có dòng sông xanh, bên cạnh cốc nước đổ và cây cọ",
    "tang3-tuan-2-toan-1": "Cỗ máy bánh răng nhỏ: viên đường trắng đi vào, viên vàng đi ra",
    "tang3-tuan-2-toan-2": "Những ô sô-cô-la vuông ghép thành hình chữ L trên lưới ô",
    "tang3-tuan-3-khoa-hoc-1": "Bóng đèn sáng nối với pin và công tắc bằng dây đồng",
    "tang3-tuan-3-lich-su-1": "Cọc gỗ trên sông Bạch Đằng và thuyền chiến Đại Việt trong sương",
    "tang3-tuan-3-tieng-anh-1": "Một cây nhỏ mọc từ một gốc, mỗi cành mang một loại quả khác nhau",
    "tang3-tuan-3-tieng-anh-2": "Một dòng trà rót vào hai chiếc chén khác dáng",
    "tang3-tuan-3-tieng-viet-1": "Cành đào nụ chi chít, hoa mai và chậu quất nhỏ",
    "tang3-tuan-3-tieng-viet-2": "Chiếc cân nghiêng về phía ba cuộn giấy lý lẽ",
    "tang3-tuan-3-toan-1": "Những viên kẹo xếp thành nhóm đều nhau, một viên đứng riêng",
    "tang3-tuan-3-toan-2": "Bảng ô gỗ đánh dấu đúng sai bên bốn loại quả" };
  // Kỹ năng từng buổi, đúng lời cô Trang (12/12): Tiếng Anh thứ Hai, thứ Tư; Tiếng Việt thứ Ba, thứ Năm.
  var KY_NANG = { "Tiếng Anh|1": "Rèn ngữ pháp và dịch thuật", "Tiếng Anh|3": "Rèn từ vựng và đọc hiểu", "Tiếng Việt|2": "Rèn đọc hiểu", "Tiếng Việt|4": "Rèn viết" };
  var LOGO = { "Toán": "toan", "Tiếng Anh": "anh", "Tiếng Việt": "viet", "Khoa học": "khoa", "Lịch sử": "su", "Địa lý": "dia" };
  // Khách: đường làm thử tự do tuần 1 (khach=1, không lưu). Máy học: so-that.js gọi window.MotTuan.ve(...) với bài thật có lưu (cô duyệt 09/12).
  var vaoPhieu = function (ma) { return "https://luyende.tramtuduy.org/tang3.html?de=" + encodeURIComponent(ma) + "&khach=1"; };
  var KHOA_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>';
  var THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"], hai = function (n) { return ("0" + n).slice(-2); };
  var chu = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // ve(tuan, tt): tt(ma) → null (khách, làm thử) hoặc { tt: "xong"|"dang"|"mo"|"khoa", href, han } cho máy học.
  function ve(tuan, tt) {
    if (!L || !o) return;
    var buoi = L.buoi.filter(function (b) { return b.tuan === tuan; });
    var w = (L.tuan || []).filter(function (x) { return x.tuan === tuan; })[0];
    if (!w) { o.innerHTML = "<p>Tuần " + tuan + " là chặng luyện đề: mỗi tuần một đề bấm giờ. Cô đăng đề trong Bài của bạn.</p>"; return; }
    var t2 = new Date(w.thuHai + "T00:00:00+07:00").getTime(), H = "";
    for (var i = 0; i < 7; i++) {
      var d = new Date(t2 + i * 864e5), k = d.toDateString();
      var ghi = (L.khac || []).filter(function (x) { return x.tuan === tuan && new Date(x.mo).toDateString() === k; })
        .map(function (x) { return x.ten === "Cốt lõi" ? "Tự học Cốt lõi" : x.ten; });
      var trong = buoi.filter(function (b) { return new Date(b.mo).toDateString() === k; }).sort(function (a, c) { return Date.parse(a.mo) - Date.parse(c.mo); });
      H += '<li class="tuan1__ngay' + (trong.length ? trong.length > 1 ? " tuan1__ngay--hai" : "" : " tuan1__ngay--nghi") + (k === new Date().toDateString() ? " tuan1__ngay--nay" : "") + '"><p class="tuan1__thu"><b>' + THU[d.getDay()] + "</b> " + hai(d.getDate()) + "/" + hai(d.getMonth() + 1) + "</p>";
      trong.forEach(function (b) {
        var mo = new Date(b.mo), gio = hai(mo.getHours()) + ":" + hai(mo.getMinutes()), s = tt ? tt(b.ma) : null;
        var ten = CHU_DE[b.ma] || b.mon + " · Phiếu " + b.so;
        // Cô Trang 12/12: phiếu in trên giấy, học trên lớp; trên web chỉ làm Tầng 3 của phiếu, nên thẻ ghi rõ "Tầng 3".
        var vao = !s ? "Làm thử Tầng 3 →" : s.tt === "xong" ? "✓ Đã làm Tầng 3 · làm lại" : s.tt === "dang" ? "Làm tiếp Tầng 3 →" : s.tt === "mo" ? "Làm Tầng 3 →" : "Tầng 3 mở " + ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][mo.getDay()] + " " + gio;
        var kn = KY_NANG[b.mon + "|" + mo.getDay()] || "";
        var nhan = b.mon + " phiếu " + b.so + ": " + ten + (kn ? ", " + kn.toLowerCase() : "") + ". Tầng 3: " + (!s ? "làm thử" : s.tt === "xong" ? "đã làm, làm lại" : s.tt === "khoa" ? "chưa tới giờ, mở " + hai(mo.getDate()) + "/" + hai(mo.getMonth() + 1) + " lúc " + gio : "làm bài" + (s.han ? ", " + s.han : ""));
        var anh = MO_TA[b.ma] ? '<img src="hinh/mon/' + chu(b.ma) + '.webp" alt="' + chu(MO_TA[b.ma]) + '" width="320" height="320" loading="lazy">'
          : '<img class="tuan1__logo-to" src="hinh/mon-hoc/mon-' + (LOGO[b.mon] || "toan") + '.webp" alt="" width="320" height="320" loading="lazy">';
        var trongThe = '<span class="tuan1__anh">' + anh + '<img class="tuan1__logo" src="hinh/mon-hoc/mon-' + (LOGO[b.mon] || "toan") + '.webp" alt="" width="40" height="40">' +
          (s && s.tt === "xong" ? '<span class="tuan1__dau" aria-hidden="true">✓</span>' : "") + (s && s.tt === "khoa" ? '<span class="tuan1__khoa" aria-hidden="true">' + KHOA_SVG + "</span>" : "") +
          '<span class="tuan1__so">' + b.so + "</span></span>" +
          '<span class="tuan1__chu"><span class="tuan1__mon">' + chu(b.mon) + " · " + gio + "</span>" + (kn ? '<span class="tuan1__kn">' + chu(kn) + "</span>" : "") + "<b>" + chu(ten) + "</b>" +
          (s && s.han && (s.tt === "mo" || s.tt === "dang") ? '<span class="tuan1__han">Làm trước ' + chu(s.han) + "</span>" : "") +
          '<span class="tuan1__vao">' + chu(vao) + "</span></span>";
        var lop = "tuan1__phieu" + (s ? " tuan1__phieu--" + s.tt : "");
        if (s && s.tt === "khoa") H += '<span class="' + lop + '" aria-label="' + chu(nhan) + '">' + trongThe + "</span>";
        else H += '<a class="' + lop + '" href="' + chu(s ? s.href : vaoPhieu(b.ma)) + '" aria-label="' + chu(nhan) + '">' + trongThe + "</a>";
      });
      ghi.forEach(function (g) { H += '<p class="tuan1__ghi">' + chu(g) + (g === "Tự học Cốt lõi" ? "<span>Cô gửi lúc 8:00 · tự kiểm lại điều cốt lõi cả tuần</span>" : /Nhìn lại tuần/.test(g) ? "<span>16:30–17:30 · học trên lớp, rà soát lại cả tuần</span>" : "") + "</p>"; });
      H += "</li>";
    }
    o.innerHTML = '<ol class="tuan1">' + H + "</ol>";
    // iPad dọc, điện thoại: dải ngang mở đúng cột hôm nay (chỉ kéo dải, không kéo trang)
    var dai = o.firstChild, nay = dai.querySelector(".tuan1__ngay--nay");
    if (nay) dai.scrollLeft += nay.getBoundingClientRect().left - dai.getBoundingClientRect().left;
  }
  window.MotTuan = { ve: ve };
  // Khách (và máy học trong lúc chờ kho): bản làm thử tuần 1. Máy học: so-that.js vẽ lại bằng bài thật, khối được giấu tới lúc đó.
  if (!window.MotTuanCho) ve(1, null);
  [].forEach.call(document.querySelectorAll("a[data-sap-mo]"), function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var t = a.querySelector(".sap-mo"); if (!t) return;
      t.textContent = "Sắp mở · Kiên báo bạn khi phòng mở nhé"; a.classList.add("bao");
      setTimeout(function () { t.textContent = "Sắp mở"; a.classList.remove("bao"); }, 2600);
    });
  });
})();
