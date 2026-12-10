/* Lịch gặp lại các bạn chữ: luật cố định mục 4 của kế hoạch (cô Trang duyệt 10/12/2026, QĐ-075).
   Dùng ở trang (window.TvLich) và trong thử máy (Node: require). Không gọi mạng, không đọc đồng hồ: ngày truyền vào.
   Ngày là chuỗi "YYYY-MM-DD" theo giờ Việt Nam. Khoảng cách đếm theo NGÀY HỌC (bỏ Chủ nhật).
   Bậc: 1 Gặp · 2 Hiểu trong ngữ cảnh · 3 Chọn đúng · 4 Tự dùng. */
(function (goc) {
  "use strict";
  var NGAY_THI = "2027-07-01", HEN_CUOI = "2027-06-24", THANG = [1, 3, 7, 16, 35];
  var DANG_BAC2 = ["dien", "cum", "dang-tu", "nho-ra", "dung-cau"];
  var DANG_NHO_RA = ["nho-ra", "dung-cau", "chinh-ta"];

  function ms(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
  function iso(m) { return new Date(m).toISOString().slice(0, 10); }
  function thu(d) { return new Date(ms(d)).getUTCDay(); }            // 0 = Chủ nhật
  function congLich(d, n) { return iso(ms(d) + n * 864e5); }
  function congHoc(d, n) {                                            // thêm n ngày học, bỏ Chủ nhật
    var x = d, k = 0;
    while (k < n) { x = congLich(x, 1); if (thu(x) !== 0) k++; }
    return x;
  }
  function ngayHocGiua(a, b) {                                        // số ngày học từ a tới b (b > a)
    if (b <= a) return 0;
    var x = a, k = 0;
    while (x < b && k < 800) { x = congLich(x, 1); if (thu(x) !== 0) k++; }
    return k;
  }
  function tran(ngay) {                                               // khoảng cách tối đa: 1/5 số ngày còn tới ngày thi
    var con = Math.round((ms(NGAY_THI) - ms(ngay)) / 864e5);
    return Math.max(1, Math.floor(con / 5));
  }
  function bacKe(kc) { for (var i = 0; i < THANG.length; i++) if (THANG[i] > kc) return THANG[i]; return THANG[THANG.length - 1]; }
  function datHen(st, ngay) {
    st.kc = Math.max(1, Math.min(st.kc, tran(ngay)));
    var h = congHoc(ngay, st.kc);
    st.hen = h > HEN_CUOI ? (ngay >= HEN_CUOI ? null : HEN_CUOI) : h;
  }
  function chep(o) { return JSON.parse(JSON.stringify(o)); }

  function moi(id) {
    return { id: id, bac: 1, kc: 0, hen: null,
      ct: { lan: 0, ngayGap: null, daDung: [], dang: [], chinhTa: 0, chinhTaDung: [], ngayBac2: [], chacMaSai: 0, canGo: false, tuDung: [], nhanh: false, lanCuoi: null } };
  }

  function themNgay(ds, ngay) { if (ds.indexOf(ngay) < 0) ds.push(ngay); if (ds.length > 12) ds.shift(); }

  // Kiểm lên Tự dùng: một câu cô Nguyên đánh dấu Đúng rồi / Gần đúng, và một lần viết đúng chữ ở ngày khác.
  function xetTuDung(st) {
    if (st.bac !== 3) return;
    var td = st.ct.tuDung || [], ct = st.ct.chinhTaDung || [];
    for (var i = 0; i < td.length; i++) for (var j = 0; j < ct.length; j++) if (td[i] !== ct[j]) { st.bac = 4; return; }
  }

  // Cập nhật sau một lượt. l = { dang, buoc ('moi'|'on'|'chinh-ta'|'chot'|'cau'|'thu'), dung, ganDung, chac, baiTap }
  function capNhat(st0, l, ngay) {
    var st = chep(st0 || moi(l.tu)), ct = st.ct;
    ct.lan++; ct.lanCuoi = ngay;
    if (l.baiTap && ct.daDung.indexOf(l.baiTap) < 0) ct.daDung.push(l.baiTap);
    if (l.dang) { ct.dang.push(l.dang); if (ct.dang.length > 20) ct.dang.shift(); }

    if (l.dang === "chinh-ta") {
      ct.chinhTa++;
      if (l.dung) themNgay(ct.chinhTaDung, ngay);
      if (l.buoc === "on") {
        if (l.dung) { st.kc = Math.max(st.kc + 1, Math.round(st.kc * 2)); datHen(st, ngay); }
        else { st.kc = 1; datHen(st, ngay); }
      }
      xetTuDung(st);
      return st;
    }

    if (l.buoc === "moi") {                                    // lần gặp đầu: đoán trong ngữ cảnh
      ct.ngayGap = ct.ngayGap || ngay;
      if (l.dung && l.chac === "chac") { ct.nhanh = true; st.kc = 7; }   // làn nhanh cho từ bạn đã biết
      else st.kc = 1;
      datHen(st, ngay);
      return st;
    }

    if (l.buoc === "chot") {                                   // chốt cuối buổi: cùng ngày, câu khác
      if (l.dung && l.chac !== "doan") st.bac = Math.max(st.bac, 2);
      if (!l.dung) { ct.nhanh = false; st.kc = 1; datHen(st, ngay); }
      return st;
    }

    // Gặp lại (buoc "on", "thu", "cau")
    if (l.ganDung) { st.kc = Math.max(1, st.kc); st.hen = congHoc(ngay, 1); return st; }
    if (!l.dung) {
      if (l.chac === "chac") { ct.chacMaSai++; ct.canGo = true; }
      ct.nhanh = false;
      st.bac = Math.max(1, st.bac - 1);
      st.kc = 1; datHen(st, ngay);
      return st;
    }
    if (l.chac === "doan") { st.kc = Math.max(1, Math.round(st.kc * 1.5)); datHen(st, ngay); return st; }
    if (ct.nhanh && (l.dang === "nho-ra" || l.dang === "dung-cau")) st.kc = 35;
    else if (l.chac === "hoi") st.kc = Math.max(st.kc + 1, Math.round(st.kc * 2));
    else st.kc = bacKe(st.kc);                                  // "Chắc", hoặc dạng tự viết ra (không hỏi độ chắc)
    ct.canGo = false;
    if (st.bac === 1) st.bac = 2;
    if (st.bac === 2 && DANG_BAC2.indexOf(l.dang) >= 0) { themNgay(ct.ngayBac2, ngay); if (ct.ngayBac2.length >= 2) st.bac = 3; }
    xetTuDung(st);
    datHen(st, ngay);
    return st;
  }

  // Cô Nguyên đánh dấu câu của bạn Đúng rồi hoặc Gần đúng (từ mục tiêu dùng đúng)
  function coDuyet(st0, ngay) {
    var st = chep(st0); themNgay(st.ct.tuDung, ngay); xetTuDung(st); return st;
  }

  // Chọn dạng bài cho một lần gặp lại. muc: mục từ trong tệp tuần. Trả { dang, baiTap (câu) | null, nac (9a|9b|9c) }
  function chonBai(st, muc) {
    var ct = st.ct, bt = (muc && muc.baiTap) || [], dung = ct.daDung || [];
    var nhoRa = 0, khac = 0;
    (ct.dang || []).forEach(function (d) { if (DANG_NHO_RA.indexOf(d) >= 0) nhoRa++; else if (d !== "gap") khac++; });
    var thu;
    if (st.bac <= 1) thu = [["y-nghia"], ["dien", "cum"], ["dang-tu"]];
    else if (st.bac === 2) thu = ct.chinhTa < 3 && (ct.lan % 3 === 2) ? [["chinh-ta"], ["dien", "cum", "dang-tu"]] : [["dien", "cum", "dang-tu"], ["y-nghia"], ["nho-ra"]];
    else if (nhoRa <= khac) thu = [["nho-ra", "dung-cau"], ["chinh-ta"], ["dien", "cum", "dang-tu"]];
    else thu = [["dien", "cum", "dang-tu"], ["y-nghia"], ["nho-ra", "dung-cau"]];
    for (var i = 0; i < thu.length; i++) {
      if (thu[i][0] === "chinh-ta") return { dang: "chinh-ta", baiTap: null, nac: nacChinhTa(st) };
      for (var j = 0; j < bt.length; j++) if (thu[i].indexOf(bt[j].dang) >= 0 && dung.indexOf(bt[j].id) < 0) return { dang: bt[j].dang, baiTap: bt[j] };
    }
    for (j = 0; j < bt.length; j++) if (dung.indexOf(bt[j].id) < 0 && bt[j].dang !== "dung-cau") return { dang: bt[j].dang, baiTap: bt[j] };
    if (ct.chinhTa < 6) return { dang: "chinh-ta", baiTap: null, nac: nacChinhTa(st) };    // hết câu mới: đổi kênh, nghe rồi viết
    var cu = bt.filter(function (b) { return b.dang !== "dung-cau"; });
    if (cu.length) return { dang: cu[ct.lan % cu.length].dang, baiTap: cu[ct.lan % cu.length] };
    return { dang: "chinh-ta", baiTap: null, nac: nacChinhTa(st) };
  }
  function nacChinhTa(st) { var n = st.ct.chinhTa || 0; return n === 0 ? "9a" : n < 3 ? "9b" : "9c"; }

  // Hàng đợi một ngày. ds: {id: trạng thái}; trả danh sách id đến hạn đã xếp, và số từ mới được thêm.
  function hangDoi(ds, ngay, tuMuc, ngan) {
    var den = [];
    Object.keys(ds).forEach(function (id) {
      var s = ds[id]; if (!s.hen || s.hen > ngay || s.ct.lanCuoi === ngay) return;
      var tre = ngayHocGiua(s.hen, ngay) + 1;
      den.push({ id: id, uu: tre / Math.max(1, s.kc), cms: s.ct.chacMaSai || 0, a: tuMuc && tuMuc(id) && tuMuc(id).nhom === "A" ? 1 : 0 });
    });
    den.sort(function (x, y) { return y.uu - x.uu || y.cms - x.cms || y.a - x.a || (x.id < y.id ? -1 : 1); });
    var soDen = den.length, tran = ngan ? 12 : 25;
    var soMoi = ngan ? 2 : soDen > 40 ? 0 : soDen > 25 ? 3 : 5;
    if (thu(ngay) === 6) soMoi = 0;                               // thứ Bảy: chỉ gặp lại
    return { den: den.slice(0, tran).map(function (x) { return x.id; }), soDen: soDen, soMoi: soMoi };
  }

  var api = { NGAY_THI: NGAY_THI, HEN_CUOI: HEN_CUOI, THANG: THANG, moi: moi, capNhat: capNhat, coDuyet: coDuyet, chonBai: chonBai,
    hangDoi: hangDoi, congHoc: congHoc, congLich: congLich, thu: thu, ngayHocGiua: ngayHocGiua, tran: tran, nacChinhTa: nacChinhTa };
  if (typeof module === "object" && module.exports) module.exports = api; else goc.TvLich = api;
})(this);
