/* Một cách đếm tuần cho mọi trang của học sinh (cô Trang duyệt 09/12/2026, thử học sinh đề xuất 2).
   Nguồn duy nhất: thứ Hai của từng tuần trong KHUNG CHƯƠNG TRÌNH 18 TUẦN v2 (lich-khung-v2.js nạp trước tệp này).
   Tuần 19–26 (chặng luyện đề sau Mốc 5) nối tiếp mỗi tuần 7 ngày. Có nghỉ Tết giữa tuần 7 và tuần 8, nên không đếm theo lịch thường.
   window.TramTuan(ms?) → { tuan: 0..26 (0 = trước tuần 1), conNgay: số ngày tới thứ Hai tuần 1 (khi tuan = 0),
                            nghiTet: true khi đang trong kỳ nghỉ giữa tuần 7 và tuần 8, thuHai: "YYYY-MM-DD" của tuần đang ở,
                            chuNhat: Date 23:59 Chủ nhật của tuần đang ở, nhan: chữ ngắn để hiện } */
(function () {
  "use strict";
  var NGAY = 864e5;
  function msNgay(s) { return Date.parse(s + "T00:00:00+07:00"); }
  function danhSach() {
    var L = window.LICH_KHUNG, ds = [];
    ((L && L.tuan) || []).forEach(function (w) { ds[w.tuan - 1] = msNgay(w.thuHai); });
    if (!ds.length) ds = [msNgay("2026-12-14")];
    while (ds.length < 26) ds.push(ds[ds.length - 1] + 7 * NGAY);
    return ds;
  }
  function iso(ms) { var d = new Date(ms + 7 * 3600e3); return d.toISOString().slice(0, 10); }
  window.TramTuan = function (ms) {
    var nay = ms || Date.now(), ds = danhSach(), k = 0;
    for (var i = 0; i < ds.length; i++) if (ds[i] <= nay) k = i + 1;
    var kq = { tuan: k, conNgay: 0, nghiTet: false, thuHai: k ? iso(ds[k - 1]) : iso(ds[0]) };
    if (!k) {
      var homNay = msNgay(iso(nay));
      kq.conNgay = Math.max(1, Math.round((ds[0] - homNay) / NGAY));
      kq.nhan = "Còn " + kq.conNgay + " ngày tới Tuần 1";
      kq.chuNhat = new Date(ds[0] + 7 * NGAY - 1);
      return kq;
    }
    kq.chuNhat = new Date(ds[k - 1] + 7 * NGAY - 1);
    kq.nghiTet = k < 26 && nay >= ds[k - 1] + 7 * NGAY && ds[k] - ds[k - 1] > 7 * NGAY;
    kq.nhan = kq.nghiTet ? "Nghỉ Tết · Tuần " + (k + 1) + " mở thứ Hai " + iso(ds[k]).slice(8, 10) + "/" + iso(ds[k]).slice(5, 7) : "Tuần " + k;
    return kq;
  };
  // Hạn làm phiếu (lần đầu ghi vào hồ sơ): hết Chủ nhật của tuần có buổi học ấy. "hết Chủ nhật 20/12"
  window.TramHan = function (moMs) {
    var ds = danhSach(), k = 0;
    for (var i = 0; i < ds.length; i++) if (ds[i] <= moMs) k = i + 1;
    var cn = (k ? ds[k - 1] : ds[0]) + 6 * NGAY, d = iso(cn);
    return { ms: cn + NGAY - 1, chu: "hết Chủ nhật " + d.slice(8, 10) + "/" + d.slice(5, 7) };
  };
})();
