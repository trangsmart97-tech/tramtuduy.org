/* Điểm kiến thức từng phiếu, các lần làm lại và Mốc làm thêm: khối của Hồ sơ học tập và Hành trình (thẻ D, G10 và G12, 19/12/2026).
   Số: ld_ho_so_diem(p_ma), so-that.js gọi một lần rồi gán vào THAT.diemKT, THAT.cacLan (trang không giữ mã).
   Kho chưa có hàm, hàm lỗi hoặc chưa có số: khoi(), gon(), mocThem(), mocNgoai() trả chuỗi rỗng, trang hiện như cũ.
   Hai bản, một nguồn số, chọn bằng T() của trang hồ sơ:
   - học sinh (Kiên gọi "bạn"): Đã nắm, Đang nắm, Cần gỡ, dấu "Đã gỡ", nút sang câu ôn Cốt lõi;
   - ba mẹ (gọi "con"): "x trên y điểm Đã nắm", điểm trọng tâm còn Cần gỡ, lần đầu và lần gần nhất.
   Viết "x trên y", không phần trăm, không màu đỏ.
   Khách (that = null): số minh hoạ của bạn mẫu An, có ghi rõ. */
(function () {
  "use strict";
  var MON = { toan: "Toán", "tieng-viet": "Tiếng Việt", "tieng-anh": "Tiếng Anh", "khoa-hoc": "Khoa học", "lich-su": "Lịch sử", "dia-ly": "Địa lý", "ls-dl": "Lịch sử và Địa lý" };
  // Môn của phiếu → môn của bài Cốt lõi (Lịch sử và Địa lý chung một bài).
  var MON_CL = { toan: "toan", "tieng-viet": "tieng-viet", "tieng-anh": "tieng-anh", "khoa-hoc": "khoa-hoc", "lich-su": "ls-dl", "dia-ly": "ls-dl", "ls-dl": "ls-dl" };
  var NHAN = { nam: "Đã nắm", dang: "Đang nắm", can: "Cần gỡ" };
  // Bạn mẫu An. Không phải số của em nào.
  var MAU = {
    diemKT: [
      { ma: "tang3-tuan-2-dia-ly-1", ten: "Địa lý · Tuần 2", ngay: "2026-12-24", nam: 3, tong: 5, diem: [
        { ma: "DL02.1", ten: "Kinh tuyến, vĩ tuyến, xích đạo", trongTam: true, nheTay: true, tt: "dang", dung: 1, so: 2, go: { ngay: "2026-12-27", ma: "cot-loi-tuan-2-ls-dl", lan: 1 } },
        { ma: "DL01.1", ten: "Đọc chú giải để hiểu kí hiệu, đường kẻ", trongTam: true, tt: "nam", dung: 2, so: 2, go: null },
        { ma: "DL01.2", ten: "Tám hướng: tìm hướng bắc trước", trongTam: false, tt: "nam", dung: 2, so: 2, go: null },
        { ma: "DL01.3", ten: "Tỉ lệ bản đồ: đổi cm ra mét", trongTam: true, tt: "can", dung: 0, so: 2, go: null },
        { ma: "DL01.4", ten: "Đọc tên bản đồ trước khi trả lời", trongTam: false, tt: "nam", dung: 1, so: 1, go: null }] },
      { ma: "tang3-tuan-5-khoa-hoc-1", ten: "Khoa học · Tuần 5", ngay: "2027-01-16", nam: 2, tong: 4, diem: [
        { ma: "KH07.1", ten: "Bay hơi: nước lỏng thành hơi nước", trongTam: true, tt: "nam", dung: 3, so: 3, go: null },
        { ma: "KH07.2", ten: "Ngưng tụ: hơi nước gặp lạnh thành giọt nước", trongTam: true, tt: "can", dung: 0, so: 2, go: null },
        { ma: "KH07.3", ten: "Thứ tự các bước trong vòng tuần hoàn của nước", trongTam: false, tt: "dang", dung: 1, so: 2, go: null },
        { ma: "KH08.1", ten: "Nước có ở đâu trên Trái Đất", trongTam: false, tt: "nam", dung: 2, so: 2, go: null }] }],
    cacLan: { "tang3-tuan-2-dia-ly-1": { loai: "tang3", ten: "Địa lý · Tuần 2", soLan: 2, soDo: { lan: 1, dung: 8, tong: 12, ngay: "2026-12-24" }, ganNhat: { lan: 2, dung: 11, tong: 12, ngay: "2026-12-26" }, luyenThem: 1 } }
  };

  var CSS = [
    ".dk-dong{padding:12px 0;border-top:1px solid var(--vien,#E7E0D4)}",
    ".dk-dau{display:flex;gap:6px 14px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}",
    ".dk-dau b{font-size:17px}",
    ".dk-nho{font-size:14.5px;line-height:1.5;color:var(--nhat,#6A5F7C);margin:6px 0 0}",
    ".dk-ds{list-style:none;margin:8px 0 0;padding:0}",
    ".dk-ds li{display:flex;gap:4px 12px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px dashed var(--vien,#E7E0D4);font-size:16px;line-height:1.45}",
    ".dk-ds li>span:first-child{flex:1 1 220px;min-width:0}",
    ".dk-ds small{display:block;font-size:14px;color:var(--nhat,#6A5F7C)}",
    ".dk-ds li.dk-co-go{padding:0}",
    ".dk-ds li.dk-co-go>a{flex:1 1 100%;display:flex;gap:4px 12px;justify-content:space-between;align-items:center;flex-wrap:wrap;min-height:44px;padding:10px 0;color:inherit;text-decoration:none}",
    ".dk-ds li.dk-co-go>a>span:first-child{flex:1 1 220px;min-width:0}",
    ".dk-ds .dk-lenh{display:block;margin-top:2px;font-size:15px;font-weight:700;color:var(--cham,#463665);text-decoration:underline;text-underline-offset:3px}",
    ".dk-ds li.dk-co-go>a:hover{background:#FBF7F0}.dk-ds a:focus-visible,.dk-go-bm a:focus-visible{outline:3px solid #8E7CC3;outline-offset:2px;border-radius:8px}",
    ".dk-go-bm{display:flex;flex-direction:column;gap:6px;margin:6px 0 0}",
    ".dk-go-bm a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;box-sizing:border-box;padding:8px 14px;border-radius:12px;background:#FFF1E0;color:#7A3F0E;font-weight:700;font-size:16px;line-height:1.4;text-decoration:none}",
    ".dk-go-bm a i{flex:none;font-style:normal;font-size:14.5px;text-decoration:underline;text-underline-offset:3px}",
    ".dk-nhan{display:inline-block;border-radius:999px;padding:3px 12px;font-size:14px;font-weight:700;white-space:nowrap;margin-left:6px}",
    ".dk-nam,.dk-go{background:#E6F4EA;color:#1C6B35}.dk-dang{background:#EFEAF7;color:#463665}.dk-can{background:#FFF1E0;color:#7A3F0E}",
    ".dk-tong{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}",
    ".dk-tong div{flex:1 1 120px;border-radius:16px;padding:12px 14px;font-size:15px}",
    ".dk-tong b{display:block;font-size:26px;line-height:1.15}",
    ".dk-cho{display:flex;flex-direction:column;gap:8px;margin:14px 0 0}.dk-cho p{margin:0}",
    ".dk-cho a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;box-sizing:border-box;padding:10px 16px;border-radius:14px;line-height:1.4;text-decoration:none;background:#fff;border:1.5px solid var(--cham,#463665);color:var(--tim,#2B1C47)}",
    ".dk-cho a.dk-chinh{background:var(--cham,#463665);color:#fff}.dk-cho a>span{min-width:0}.dk-cho a b,.dk-cho a small{display:block}.dk-cho a i{flex:none;font-style:normal;white-space:nowrap}",
    ".dk-cho a:focus-visible{outline:3px solid #8E7CC3;outline-offset:2px}.dk-cho .dk-xong{color:#1C6B35}",
    // Thang chữ chung với trang Gỡ điểm (cô Trang 28/12): bốn cỡ, hai độ đậm. c1 tên khung · c2 tên mục · c3 lời và nút · c4 ghi chú.
    ".dk-chu{--c1:26px;--c2:20px;--c3:17px;--c4:15px}",
    ".dk-chu.dk-chu.dk-chu :where(:not(.dong,[data-dong],sup,sub)){font-size:var(--c3)}",
    ".dk-chu.dk-chu.dk-chu :is(small,.phu,.mon,.nhan,.loai-go,.dong-mon,.dk-nho,.dk-xong,.thang4 div,.nac p,.nac .tron,.lan span){font-size:var(--c4)}",
    ".dk-chu.dk-chu.dk-chu :is(h3,.dau-go,.dau-go span){font-size:var(--c2)}.dk-chu.dk-chu.dk-chu h2{font-size:var(--c1)}#khoi-chi-tiet.dk-chu.dk-chu.dk-chu h2{font-size:var(--c2)}",
    ".dk-chu.dk-chu.dk-chu :is(p,dd,li,small,.viec){font-weight:400}.dk-chu.dk-chu.dk-chu :is(b,h2,h3,dt,summary,.nut,.tron,.dau-go,.dk-cho i,.dk-xong){font-weight:600}",
    ".dk-tom{margin:0}.dk-tom dt{color:var(--cham,#463665);line-height:1.4}.dk-tom dd{margin:0;line-height:1.5;color:var(--tim,#2B1C47)}.dk-tom dd+dt{margin-top:10px}",
    "@media (min-width:601px){.dk-tom.dk-rong{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 18px}.dk-tom.dk-rong dd+dt{margin-top:0}.dk-tom.dk-rong dt{line-height:1.5}}",
    "@media (max-width:600px){.dk-chu{--c1:22px;--c2:18px;--c3:16px;--c4:14px}}",
    ".dk-on{display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;margin-top:10px}",
    ".dk-on a.nut{text-decoration:none;display:inline-flex;align-items:center}",
    ".dk-them summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;color:var(--cham,#463665)}"
  ].join("\n");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ngay(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ""); return m ? m[3] + "/" + m[2] : ""; }
  function trong(iso) { var n = ngay(iso); return n ? " (" + n + ")" : ""; }
  function nhan(lop, chu) { return '<span class="dk-nhan dk-' + lop + '">' + chu + "</span>"; }

  window.DiemKT = function (o) {
    var that = o.that || null, T = o.T, TEN = esc(o.ten || "con");
    var goc = that || MAU;
    var PHIEU = (Array.isArray(goc.diemKT) ? goc.diemKT : []).filter(function (p) { return p && Array.isArray(p.diem) && p.diem.length; })
      .slice().sort(function (a, b) { return String(b.ngay || "").localeCompare(String(a.ngay || "")); });       // phiếu mới nhất trước
    var LAN = goc.cacLan && typeof goc.cacLan === "object" && !Array.isArray(goc.cacLan) ? goc.cacLan : {};
    var ghiMau = that ? "" : '<p class="dk-nho"><b>Số minh hoạ của bạn mẫu An</b>, không phải số của học sinh nào.</p>';
    if (!document.getElementById("css-diem-kt")) { var st = document.createElement("style"); st.id = "css-diem-kt"; st.textContent = CSS; document.head.appendChild(st); }

    function moc(p) { return /^tang3-tuan-(\d+)-(.+)-\d+$/.exec(p.ma || ""); }
    // Một điểm kiến thức có thể gặp ở nhiều phiếu: tổng chỉ đếm một lần, theo phiếu mới nhất.
    function tongKet() {
      var thay = {}, k = { nam: 0, dang: 0, can: 0, go: 0 };
      PHIEU.forEach(function (p) { p.diem.forEach(function (d) {
        var m = d.ma || d.ten; if (thay[m]) return; thay[m] = true;
        if (d.tt !== "nam" && d.go) k.go++; else if (k[d.tt] != null) k[d.tt]++; }); });
      return k;
    }
    function trongTamCan(p) { return p.diem.filter(function (d) { return d.trongTam && d.tt === "can" && !d.go; }); }
    function daGo(p) { return p.diem.filter(function (d) { return d.tt !== "nam" && d.go; }); }
    function conOn(p) { return p.diem.some(function (d) { return d.tt !== "nam" && !d.go; }); }

    // "Lần đầu 8 trên 12 câu (24/12); lần 2: 11 trên 12 câu (26/12)". Chưa làm lại thì không có dòng này.
    function dongLan(ma) {
      var x = LAN[ma]; if (!x || !x.ganNhat) return "";
      var g = x.ganNhat, s = x.soDo, cau = function (l) { return l.dung + " trên " + l.tong + " câu" + trong(l.ngay); };
      if (s && s.lan === g.lan) return "";
      return '<p class="dk-nho">' + (s ? "Lần đầu " + cau(s) + "; lần " : "Lần ") + g.lan + ": <b>" + cau(g) + "</b>.</p>";
    }

    // Câu ôn nằm trong bài Cốt lõi của tuần ấy. Giờ mở từng môn khác nhau (muộn nhất tối Chủ nhật), nên trước lúc đó dẫn về Phòng học.
    function nutOn(p) {
      var m = moc(p), mon = m && MON_CL[m[2]]; if (!mon || !conOn(p)) return "";
      var tuan = +m[1], ma = "cot-loi-tuan-" + tuan + "-" + mon;
      if (!that) return '<div class="dk-on"><a class="nut" href="/phong-hoc/">Ôn bằng bài Cốt lõi tuần ' + tuan + "</a></div>";
      var daLam = ((that.cotLoi && that.cotLoi.bai) || []).some(function (b) { return b.ma === ma; });
      var w = ((window.LICH_KHUNG && window.LICH_KHUNG.tuan) || []).filter(function (x) { return x.tuan === tuan; })[0];
      var thuHai = w ? Date.parse(w.thuHai + "T00:00:00+07:00") : NaN;
      var daMo = daLam || (thuHai && Date.now() >= thuHai + 6 * 864e5 + 20 * 36e5);
      if (daMo && that.lienKetThi) return '<div class="dk-on"><a class="nut" href="' + esc(that.lienKetThi(ma)) + '">' + (daLam ? "Làm lại" : "Ôn bằng") + " bài Cốt lõi tuần " + tuan + "</a></div>";
      return '<div class="dk-on"><a class="nut phu2" href="/phong-hoc/">Xem giờ mở ở Phòng học</a><span class="dk-nho" style="margin:0">Câu ôn nằm trong bài Cốt lõi tuần ' + tuan + ", mở vào cuối tuần.</span></div>";
    }

    // Đường về đúng các câu của một điểm trong phiếu Tầng 3 (QĐ-119). Khách, hay phiếu không thuộc Tầng 3, thì không có đường.
    function duongGo(p, d, baMe) { return that && that.lienKetGo && moc(p) && d.ma && d.tt !== "nam" ? that.lienKetGo(p.ma, d.ma, baMe) : ""; }
    // Câu mới để gỡ điểm (ld_go_diem): d.hoi là ngày hỏi lại, d.hoiSai là câu hỏi lại chưa đúng, d.gapCo là đã hẹn cô giải cùng.
    function denHen(d) { return !!d.go && !!d.hoi && new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10) >= d.hoi; }
    function nhacMoi(d) { return d.tt === "nam" ? "" : denHen(d) ? "Một tuần rồi, bạn còn nhớ không?" : d.go ? "" : d.gapCo ? "Buổi tới, cô Nguyên giải cùng bạn" : d.hoiSai ? "Câu hỏi lại chưa đúng, bạn gỡ lại nhé" : ""; }
    function dongDiem(d, p) {
      var nhe = d.nheTay && d.tt !== "nam" && !d.go;
      var lop = d.tt !== "nam" && d.go ? "go" : nhe ? "dang" : d.tt, chu = lop === "go" ? "✓ Đã gỡ" + trong(d.go.ngay) : NHAN[lop] || "";
      var phu = [d.trongTam ? "Trọng tâm" : "", nhe ? "Bài mới học, ôn thêm là quen" : "", nhacMoi(d)].filter(Boolean).join(" · ");
      var duong = duongGo(p, d), ten = "<span>" + esc(d.ten) + (phu ? "<small>" + phu + "</small>" : "");
      if (!duong) return "<li>" + ten + "</span>" + nhan(lop, chu) + "</li>";
      return '<li class="dk-co-go"><a href="' + esc(duong) + '">' + ten + '<span class="dk-lenh">' + (lop === "can" ? "Gỡ ngay" : denHen(d) ? "Trả lời 1 câu hỏi lại" : "Xem lại") + " →</span></span>" + nhan(lop, chu) + "</a></li>";
    }
    function phieuCon(p) {
      var thu = { can: 0, dang: 1, nam: 3 }, ds = p.diem.slice().sort(function (a, b) {
        var f = function (d) { return d.tt !== "nam" && d.go ? 2 : thu[d.tt]; }; return f(a) - f(b); });
      return '<section class="khoi" data-phieu="' + esc(p.ma) + '"><h2>' + esc(p.ten) + "<small>" + ngay(p.ngay) + "</small></h2>" + dongLan(p.ma) +
        '<ul class="dk-ds">' + ds.map(function (d) { return dongDiem(d, p); }).join("") + "</ul>" + nutOn(p) + "</section>";
    }
    function phieuBaMe(p) {
      var can = trongTamCan(p), go = daGo(p);
      return '<div class="dk-dong" data-phieu="' + esc(p.ma) + '"><div class="dk-dau"><b>' + esc(p.ten) + '</b><span>' + p.nam + " trên " + p.tong + " điểm Đã nắm</span></div>" +
        '<p class="dk-nho" style="margin-top:2px">Làm ngày ' + ngay(p.ngay) + "</p>" + dongLan(p.ma) +
        (go.length ? '<p class="dk-nho">' + nhan("go", "✓ Đã gỡ") + " " + go.map(function (d) { return esc(d.ten); }).join("; ") + ".</p>" : "") + hen(p) +
        canBaMe(p, can) + "</div>";
    }
    function hen(p) {
      var ten = function (l) { return l.map(function (d) { return esc(d.ten); }).join("; "); };
      var hoi = p.diem.filter(function (d) { return d.tt !== "nam" && denHen(d); }), co = p.diem.filter(function (d) { return d.tt !== "nam" && !d.go && d.gapCo; });
      return (hoi.length ? '<p class="dk-nho">Đến hẹn Kiên hỏi lại con 1 câu: ' + ten(hoi) + ".</p>" : "") + (co.length ? '<p class="dk-nho">Buổi tới, cô Nguyên giải cùng con: ' + ten(co) + ".</p>" : "");
    }
    function canBaMe(p, can) {
      if (!can.length) return "";
      if (!duongGo(p, can[0], true)) return '<p class="dk-nho" style="color:inherit">Điểm trọng tâm còn Cần gỡ: <b>' + can.map(function (d) { return esc(d.ten); }).join("; ") + "</b>.</p>";
      return '<p class="dk-nho" style="color:inherit">Điểm trọng tâm còn Cần gỡ:</p><div class="dk-go-bm">' +
        can.map(function (d) { return '<a href="' + esc(duongGo(p, d, true)) + '"><span>' + esc(d.ten) + "</span><i>Xem →</i></a>"; }).join("") + "</div>";
    }

    var api = {
      co: PHIEU.length > 0,
      tieuDe: function () { return "Điểm kiến thức từng phiếu"; },
      nut: function () { return api.co ? '<button data-man="diem"><b>Điểm kiến thức</b><span>' + T("Bạn đã nắm gì, còn gỡ gì ở từng phiếu", TEN + " đã nắm gì, còn gỡ gì ở từng phiếu") + "</span></button>" : ""; },
      // Hồ sơ: ba mẹ thấy từng phiếu; học sinh thấy tổng và nút mở màn riêng.
      khoi: function () {
        if (!api.co) return "";
        var dau = '<section class="khoi" id="khoi-diem-kt" data-diem="B1.kt" data-ten="Điểm kiến thức từng phiếu"><h2>Điểm kiến thức từng phiếu<small>' + PHIEU.length + " phiếu</small></h2>" + ghiMau;
        if (T("con", "ba-me") === "con") return dau + tong() + '<button class="nut" data-man="diem">Xem từng phiếu</button></section>';
        return dau + '<p class="dk-nho">Mỗi phiếu chia thành vài điểm kiến thức. Đã nắm là ngay lần đầu con làm đúng hết các câu của điểm ấy; với điểm trọng tâm, con đúng một câu vận dụng và chọn “Chắc” thì cũng là Đã nắm. Đã gỡ là sau đó con làm đúng hết các câu mới của điểm ấy, hoặc đúng hết các câu của điểm ấy ở một bài sau.</p>' +
          PHIEU.slice(0, 4).map(phieuBaMe).join("") +
          (PHIEU.length > 4 ? '<details class="dk-them"><summary>Xem ' + (PHIEU.length - 4) + " phiếu trước đó</summary>" + PHIEU.slice(4).map(phieuBaMe).join("") + "</details>" : "") +
          '<p class="dk-nho">' + (that && that.lienKetGo ? "Ba mẹ bấm vào tên điểm để xem ba bước con cần làm: Xem lại, Làm lại, Mở rộng." : "Chỗ Cần gỡ được ôn lại trong bài Cốt lõi cuối tuần.") + "</p></section>";
      },
      man: function () {
        if (!api.co) return '<section class="khoi" id="man-diem-kt"><p>' + T("Bạn làm xong phiếu đầu tiên thì các điểm kiến thức hiện ở đây.", "Con làm xong phiếu đầu tiên thì các điểm kiến thức hiện ở đây.") + "</p></section>";
        if (T("con", "ba-me") !== "con") return api.khoi();
        return '<section class="khoi" id="man-diem-kt">' + ghiMau + tong() + '<p class="dk-nho">Đã nắm: ngay lần đầu, bạn đúng hết các câu của điểm ấy; với điểm trọng tâm, bạn đúng một câu vận dụng và chọn “Chắc” thì cũng là Đã nắm. Đã gỡ: sau đó bạn làm đúng hết các câu mới của điểm ấy, hoặc đúng hết các câu của điểm ấy ở một bài sau.</p></section>' + PHIEU.map(phieuCon).join("");
      },
      // Hành trình: một con số và một câu.
      gon: function () {
        if (!api.co) return "";
        var k = tongKet(), x = [];
        if (k.go) x.push("đã gỡ thêm " + k.go); if (k.dang) x.push("đang nắm " + k.dang); if (k.can) x.push("cần gỡ " + k.can);
        return ghiMau + '<p class="tv-gon-so">' + (k.nam + k.go) + ' <span style="font-size:17px">điểm kiến thức đã về tay bạn</span></p>' +
          (x.length ? '<p class="tv-gon-cau">Trong các phiếu đã làm: ' + x.join(", ") + " điểm.</p>" : "");
      },
      // Các lượt làm lại của một Mốc đã có số đo chính thức (ld_moc.luyenThem).
      mocThem: function (x) {
        return ((x && Array.isArray(x.luyenThem) && x.luyenThem) || []).map(function (l) {
          var mon = (l.mon || []).filter(function (m) { return m.dung > 0 || T("con", "ba-me") !== "con"; }).map(function (m) { return esc(MON[m.mon] || m.mon) + " " + m.dung + " trên " + m.tong; });
          return '<p class="dk-nho dk-luyen-them"><b>Luyện thêm, lần ' + l.lan + "</b>" + trong(l.ngay) + (mon.length ? ": " + mon.join(" · ") : "") + ".</p>"; }).join("");
      },
      // Mốc chỉ làm sau giờ thi: không có số đo chính thức, ghi riêng là luyện thêm.
      mocNgoai: function () {
        if (!that) return "";
        return Object.keys(LAN).filter(function (m) { return LAN[m].loai === "moc" && !LAN[m].soDo && LAN[m].ganNhat; }).map(function (m) {
          var g = LAN[m].ganNhat;
          return '<div class="dk-dong dk-luyen-them"><div class="dk-dau"><b>' + esc(LAN[m].ten) + "</b>" + nhan("dang", "Luyện thêm") + '</div><p class="dk-nho">' +
            (g.dung > 0 ? "Lần gần nhất" + trong(g.ngay) + ": " + g.dung + " trên " + g.tong + " câu. " : "") +
            T("Bạn làm sau giờ thi chung, nên bài này để luyện, không so với điểm xuất phát.", "Con làm sau giờ thi chung, nên bài này để luyện, không so với điểm xuất phát.") + "</p></div>"; }).join("");
      }
    };
    function tong() {
      var k = tongKet(), o = function (lop, so, chu) { return so ? '<div class="dk-' + lop + '"><b>' + so + "</b>" + chu + "</div>" : ""; };
      return '<div class="dk-tong">' + o("nam", k.nam, "điểm Đã nắm") + o("go", k.go, "điểm Đã gỡ") + o("dang", k.dang, "điểm Đang nắm") + o("can", k.can, "điểm Cần gỡ") + "</div>";
    }
    return api;
  };

  // Chỗ cần gỡ của một chủ đề (cô Trang 28/12): từ THAT.nghen sang đúng các câu chưa đúng của phiếu Tầng 3.
  // Mã điểm "TO02.1" thuộc chủ đề "TO02". Khớp phiếu theo id; bài khác Tầng 3 thì lấy phiếu mới nhất còn điểm chưa gỡ của chủ đề.
  // xong: mọi điểm của chủ đề ở chính phiếu ấy đã được làm lại đúng hết.
  window.DiemKT.chuDe = function (that, ma) {
    var n = that && that.nghen && that.nghen[ma]; if (!n) return null;
    var cua = function (p) {
      var c = p.diem.filter(function (d) { return String(d.ma || "").split(".")[0] === ma; }), chua = c.filter(function (d) { return d.tt !== "nam"; });
      return chua.length ? chua : c.filter(function (d) { return d.dung < d.so; });   // mọi điểm đã nắm mà vẫn còn câu chưa đúng: mở các câu ấy
    };
    var phieu = (Array.isArray(that.diemKT) ? that.diemKT : []).filter(function (p) { return p && Array.isArray(p.diem) && /^tang3-/.test(p.ma || ""); })
      .slice().sort(function (a, b) { return String(b.ngay || "").localeCompare(String(a.ngay || "")); });
    var dung = phieu.filter(function (p) { return n.id != null && String(p.id) === String(n.id); })[0];
    var p = dung || phieu.filter(function (x) { return cua(x).some(function (d) { return !d.go; }); })[0];
    var ds = p ? cua(p) : [], thu = function (d) { return (d.tt === "can" ? 0 : 2) + (d.trongTam ? 0 : 1); };
    var con = ds.filter(function (d) { return !d.go; }).sort(function (a, b) { return thu(a) - thu(b); });
    return {
      phieu: p ? p.ten : "", xong: !!dung && ds.length > 0 && !con.length, daGo: ds.length - con.length,
      can: !that.lienKetGo ? [] : con.map(function (d) { return { ten: d.ten, dung: d.dung, so: d.so, con: that.lienKetGo(p.ma, d.ma), baMe: that.lienKetGo(p.ma, d.ma, true) }; })
    };
  };
  // Mỗi chỗ một dòng: tên chỗ đang vướng, số câu đúng, và nút sang trang Gỡ điểm. Không có đường thì trả chuỗi rỗng.
  window.DiemKT.nutGo = function (x, baMe) {
    if (!x || !x.can.length) return "";
    return '<div class="dk-cho">' + x.can.map(function (d, i) {
        return '<a class="' + (i ? "" : "dk-chinh") + '" href="' + esc(baMe ? d.baMe : d.con) + '"><span><b>' + esc(d.ten) + "</b><small>" + (d.dung ? "đúng " + d.dung + " trên " + d.so + " câu" : "chưa đúng " + d.so + " câu") + "</small></span><i>" + (baMe ? "Xem" : "Gỡ ngay") + " →</i></a>"; }).join("") +
      (x.daGo ? '<p class="dk-xong">✓ ' + (baMe ? "Con" : "Bạn") + " đã gỡ xong " + x.daGo + " chỗ khác.</p>" : "") + "</div>";
  };
  // Lời tóm tắt dùng chung: đang vướng ở đâu, cần làm gì. dong = [[nhãn, lời], …], lời đã là HTML an toàn.
  window.DiemKT.tom = function (dong, rong) {
    return '<dl class="dk-tom' + (rong ? " dk-rong" : "") + '">' + dong.map(function (d) { return "<dt>" + d[0] + "</dt><dd>" + d[1] + "</dd>"; }).join("") + "</dl>";
  };
  // Việc cần làm, một câu. x: chỗ cần gỡ của chủ đề (có thể rỗng). ai: "ban" | "con" | "ba-me".
  window.DiemKT.canLam = function (x, ai) {
    var n = x && x.can.length;
    if (ai === "ba-me") return "Hỏi con: “Câu này hỏi gì? Con làm thế nào để ra đáp án?”";
    if (n) return (n > 1 ? "Chọn từng chỗ dưới đây" : "Chọn chỗ dưới đây") + ", đi ba bước: Xem lại, Làm lại, Mở rộng.";
    return "Mở vở xem lại chủ đề này. Chỗ nào chưa rõ, " + (ai === "con" ? "con" : "bạn") + " hỏi cô ở buổi học tới.";
  };
})();
