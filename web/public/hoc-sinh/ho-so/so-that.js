/* Số thật cho Hồ sơ học tập và Hành trình (cô Trang chốt 08/12/2026).
   Mã học sinh: ?ma=<mã luyende> lần đầu, sau đó máy nhớ ở "luyende-ma" (cùng khoá với luyende và thanh công cụ).
   - Không có mã (khách) hoặc ?mau=1: chay(null) → bản mẫu bạn An, giữ dải "Bản mẫu".
   - Có mã: gọi ld_ho_so → chay(soLieu). Chưa có chủ đề nào thì trang hiện kết quả Đề đầu vào (ld_dau_vao) hoặc hẹn Đề đầu vào, rồi buổi học 14/12.
   Không gửi dữ liệu học sinh đi đâu khác ngoài kho Supabase của Trạm. */
(function () {
  "use strict";
  var KHOA = "luyende-ma", HOP = /^[a-z0-9]{24,64}$/;
  function baoLoi(loi) {
    var o = document.getElementById("app") || document.body;
    o.innerHTML = '<div style="max-width:560px;margin:48px auto;padding:22px 24px;border-radius:18px;background:#fff;border:1px solid #E7E0D4;font:16px/1.55 system-ui,-apple-system,\'Segoe UI\',sans-serif;color:#2B1C47">' +
      '<h1 style="font-size:22px;margin:0 0 8px">Chưa mở được hồ sơ của bạn</h1><p style="margin:0 0 14px"></p>' +
      '<p style="margin:0"><a href="?mau=1" style="color:#6B569A;font-weight:600">Xem bản mẫu của bạn An</a></p></div>';
    o.querySelector("p").textContent = loi;
  }
  window.taiHoSo = function (chay) {
    var Q = new URLSearchParams(location.search), ma = Q.get("ma") || "";
    try {
      if (HOP.test(ma)) localStorage.setItem(KHOA, ma); else ma = localStorage.getItem(KHOA) || "";
    } catch (e) { /* trình duyệt chặn lưu: dùng mã trên đường dẫn */ }
    if (Q.get("ma")) { Q.delete("ma"); history.replaceState(null, "", location.pathname + (Q.toString() ? "?" + Q : "") + location.hash); }
    if (Q.get("mau")) { chay(null); return; }
    // Chưa có mã ở máy này: hỏi thanh công cụ chung (cookie ttd-ma, hoặc tk_ma_con khi ba mẹ đã đăng nhập), cô Trang 08/12
    if (!HOP.test(ma)) {
      if (window.TramMa) window.TramMa(function (m) { if (HOP.test(m)) { ma = m; tiep(); } else chay(null); });
      else chay(null);
      return;
    }
    tiep();
    function tiep() {
    var ch = window.CAU_HINH;
    if (!ch || !window.fetch) { baoLoi("Trang chưa kết nối được kho dữ liệu. Bạn tải lại trang giúp cô nhé."); return; }
    function goi(ham, them) {
      return fetch(ch.supabase + "/rest/v1/rpc/" + ham, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ch.khoaCongKhai, Authorization: "Bearer " + ch.khoaCongKhai },
        body: JSON.stringify(Object.assign({ p_ma: ma }, them || {}))
      });
    }
    // Khoá lưu trên máy theo từng bạn (không ghi mã): anh chị em dùng chung máy không lẫn nhau (review 12/12 #1, #6).
    var bam = 5381; for (var i = 0; i < ma.length; i++) bam = ((bam * 33) ^ ma.charCodeAt(i)) >>> 0;
    // Ô theo dõi tuần (tn_vao): tuần này đã gửi chưa, ô mở từ ngày nào. Lỗi thì để trống.
    var td = goi("tn_vao").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    // Phần nghe (ln_doi_tai) gọi song song; lỗi thì để trống, không chặn hồ sơ.
    var nghe = goi("ln_doi_tai").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    // Kết quả Đề đầu vào (ld_dau_vao, cô Trang 09/12): lỗi thì để trống.
    var dv = goi("ld_dau_vao").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    // Mốc và thi thử đã đóng giờ (ld_moc, cô Trang duyệt 09/12): so với điểm xuất phát. Lỗi thì để trống.
    var moc = goi("ld_moc").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    // Phiếu giấy cô chấm, cô Trang đã duyệt (ld_phieu_giay, 19/12): kho chưa có hàm hoặc lỗi thì để trống.
    var giay = goi("ld_phieu_giay").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    // Điểm kiến thức từng phiếu, kỹ năng phòng thi, các lần làm lại (ld_ho_so_diem, thẻ D 19/12): kho chưa có hàm hoặc lỗi thì để trống.
    var diem = goi("ld_ho_so_diem").then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    goi("ld_ho_so").then(function (r) {
      return r.json().then(function (d) { if (!r.ok) throw new Error((d && d.message) || "Kho dữ liệu chưa trả lời."); return d; });
    }).then(function (d) {
      d.bac = d.bac || {}; d.truoc = d.truoc || [0, 0, 0, 0, 0]; d.nghen = d.nghen || {}; d.kyNang = d.kyNang || {};
      d.soLoi = d.soLoi || []; d.baiTuan = d.baiTuan || []; d.cdBai = d.cdBai || {};
      // Bài viết và kỹ năng viết (G9): chỉ bài cô Trang đã duyệt. Hàm cũ chưa có hai khối này thì để trống.
      d.baiViet = d.baiViet || { nop: 0, cham: 0, bai: [] }; d.kyNangViet = d.kyNangViet || { vung: 0, tong: 12, kn: [] };
      // Cốt lõi cuối tuần (G2): hàm cũ chưa có khối này thì để trống.
      d.cotLoi = d.cotLoi && Array.isArray(d.cotLoi.bai) ? d.cotLoi : { vung: 0, gan: 0, go: 0, daGo: 0, bai: [] };
      d.khoa = bam.toString(36);
      // Gọi thêm một hàm của kho bằng mã của bạn (trang không giữ mã): THAT.goi("tn_ghi", {...}) → Promise kết quả.
      // Đường sang một bài trên trang thi, kèm mã của bạn như các nút ở Phòng học (không hiện mã lên trang).
      d.lienKetThi = function (maDe) { return "https://luyende.tramtuduy.org/thi.html?de=" + encodeURIComponent(maDe) + "&ma=" + encodeURIComponent(ma); };
      // Gỡ điểm (QĐ-119): mở màn Soi lại, chỉ hiện các câu của điểm ấy. Ba mẹ mở thì trang không ghi mã vào thiết bị.
      d.lienKetGo = function (maDe, maDiem, baMe) { return "https://luyende.tramtuduy.org/tang3.html?de=" + encodeURIComponent(maDe) + "&ma=" + encodeURIComponent(ma) + "&diem=" + encodeURIComponent(maDiem) + (baMe ? "&xem=ba-me" : ""); };
      d.goi = function (ham, them) {
        return goi(ham, them).then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok) throw new Error((j && j.message) || "Kho dữ liệu chưa trả lời. Ba mẹ thử lại sau ít phút nhé."); return j; }); });
      };
      return Promise.all([nghe, dv, moc, td, giay, diem]).then(function (k) { var n = k[0], v = k[1]; d.nghe = n && typeof n === "object" ? n : null; d.dauVao = v && v.mon ? v : null;
        d.phieuGiay = Array.isArray(k[4]) ? k[4] : [];
        var kt = k[5] && typeof k[5] === "object" ? k[5] : {};
        d.phongThi = kt.phongThi && typeof kt.phongThi === "object" ? kt.phongThi : {};
        d.khongCan = +kt.khongCan || 0;
        d.diemKT = Array.isArray(kt.diemKT) ? kt.diemKT : [];
        d.cacLan = kt.cacLan && typeof kt.cacLan === "object" ? kt.cacLan : {};
        // Kỹ năng phòng thi (KN03, KN06, KN07, KN08) đo từ thao tác khi làm bài: gộp vào khối kỹ năng sẵn có.
        d.kyNang = d.kyNang || {};
        Object.keys(d.phongThi).forEach(function (m) { var x = d.phongThi[m]; if (Array.isArray(x) && x[1] > 0) d.kyNang[m] = x; });
        d.theoDoi = k[3] && k[3].tuanNgay ? k[3] : null;
        d.moc = Array.isArray(k[2]) ? k[2].filter(function (m) { return m && m.mon; }) : []; chay(d); });
    }, function (e) { baoLoi(e && e.message ? e.message : "Mạng đang chập chờn. Bạn tải lại trang giúp cô nhé."); });
    }
  };
})();
