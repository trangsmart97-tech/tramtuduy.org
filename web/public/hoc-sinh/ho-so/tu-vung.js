/* Vốn từ: khối Từ vựng của Hồ sơ học tập (cô Trang duyệt 14/12/2026, câu 5 và 6 trang "Từ vựng vào hồ sơ"; QĐ-101).
   Số: tv_ho_so(p_ma) gọi qua THAT.goi, cùng một cách so-that.js gọi ld_ho_so (trang không giữ mã).
   Tên và nghĩa của từ: /tu-vung/du-lieu/muc-luc.json {tu: {mã: [chữ, nghĩa, tuần, nhóm]}}.
   Hai bản, một nguồn số, chọn bằng T() của trang hồ sơ:
   - học sinh (Kiên gọi "bạn"): vườn chữ bốn cột (bấm ô thấy từ và nghĩa), sáu ô ngày, viết đúng chữ, tối đa 3 từ cần gỡ màu cát;
   - ba mẹ (gọi "con"): cột chồng bốn bậc theo tuần kèm bảng số, ngày học và phút, nhớ được lâu, từ con tự dùng,
     câu hỏi bữa tối, lời dặn của cô.
   Viết "x trên y", không phần trăm, không màu đỏ.
   Cách gắn (phiên Hồ sơ chèn vào index.html):
     <script src="tu-vung.js"></script> trước khối script chính; trong taiHoSo, sau dòng function T(...):
       var TV = window.TuVungHoSo ? TuVungHoSo({ that: THAT, T: T, ten: AN }) : null;
     ve(): màn "tu" → TV.man(), tiêu đề màn → TV.tieuDe(); dải xem thêm → TV.nut() (nút data-man="tu");
     hồ sơ ba mẹ → TV.khoi(). Khối tự điền khi số về và tự vẽ lại biểu đồ khi đổi khổ màn hình.
   Khách (THAT = null): số minh hoạ của bạn mẫu An sau hai tuần (bộ thử PGlite thu_ho_so_tv.mjs, ngày 26/12), có ghi rõ. */
(function () {
  "use strict";
  var BAC = ["Gặp", "Hiểu trong ngữ cảnh", "Chọn đúng", "Tự dùng"];
  var DANG = { gap: "gặp từ", "y-nghia": "ý nghĩa", dien: "điền từ", cum: "cụm từ", "dang-tu": "dạng từ", "nho-ra": "nhớ ra từ", "dung-cau": "dựng câu", "chinh-ta": "chính tả" };
  var THU = ["T2", "T3", "T4", "T5", "T6", "T7"];
  // Bạn mẫu An, ngày 26/12 (bộ thử PGlite: học 14–26/12, nghỉ 23/12, học dở 22/12). Không phải số của em nào.
  var MAU = {"homNay":"2026-12-26","dauTuan":"2026-12-21","tuan1":"2026-12-14","bac":[6,19,11,4],"daGap":40,"tu":[["ancient",4],["borrow",4],["dont-worry",4],["which-of-the-following",4],["be-allowed-to",3],["celebrate",3],["decide-whether",3],["do-group-work",3],["expert",3],["food-chain",3],["must-have-to",3],["must-not-dont-have-to",3],["notice",3],["survive",3],["what-does-the-sign-say-mean",3],["area",2],["at-the-end-of",2],["best-title",2],["competition",2],["glove",2],["helmet",2],["injury",2],["pedestrian",2],["predator",2],["prey",2],["proud",2],["recover",2],["renewable",2],["solve",2],["sort",2],["source",2],["sum",2],["topic",2],["weigh",2],["collect",1],["mainly-about",1],["measure",1],["project",1],["save-energy-save-electricity",1],["take-care-of",1]],"henMai":0,"tuanNay":{"moi":15,"luot":108,"phut":48,"lenBac":22,"ngayCo":6,"tuDung":["ancient","borrow","dont-worry","which-of-the-following"],"ngayHoc":4,"ngayLuyen":5},"theoTuan":[{"bac":[9,14,2,0],"dau":"2026-12-14","phut":57,"daGap":25,"ngayHoc":6},{"bac":[6,19,11,4],"dau":"2026-12-21","phut":48,"daGap":40,"ngayHoc":4}],"vietDung":{"tap":40,"dung":26},"nhoLau":{"dung":1,"tong":2},"tuSua":{"dung":1,"tong":4},"canGo":[{"dang":"y-nghia","ngay":"2026-12-26","tuId":"mainly-about"},{"dang":"y-nghia","ngay":"2026-12-25","tuId":"collect"}],"ngayHoc":["2026-12-14","2026-12-15","2026-12-16","2026-12-17","2026-12-18","2026-12-19","2026-12-21","2026-12-24","2026-12-25","2026-12-26"]};

  var CSS = [
    ".tv{--tv1:var(--b1,#D9CFEA);--tv2:var(--b2,#A795C9);--tv3:var(--b3,#6B569A);--tv4:var(--b4,#2B1C47);--tv-cat:var(--cat,#D2A06C);--tv-cat-nhat:var(--cat-nhat,#F6E9D8);--tv-nau:var(--nau,#7A4B24);--tv-nhat:var(--nhat,#6A5F7C);--tv-vien:var(--vien,#E7E0D4);--tv-muc:var(--tim,#2B1C47)}",
    ".tv h3{font-size:17px;margin:0 0 4px}",
    ".tv .tv-ghi{font-size:14.5px;color:var(--tv-nhat);margin:4px 0 0}",
    ".tv-gon-so{font-size:30px;font-weight:700;line-height:1.1;margin:0}",
    ".tv-gon-cau{font-size:16px;line-height:1.5;margin:6px 0 0}",
    ".tv-kien{display:flex;gap:14px;align-items:center;background:var(--tv-cat-nhat);border-radius:20px;padding:16px 20px;margin-bottom:18px}",
    ".tv a.nut{text-decoration:none}",
    ".tv-kien img{flex:none;width:64px;height:auto}",
    ".tv-kien p{margin:0;font-size:17px;line-height:1.5}",
    ".tv-vuon{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:12px}",
    ".tv-cot{min-width:0}",
    ".tv-cot h4{margin:0;font-size:14px;font-weight:600;color:var(--tv-nhat);min-height:36px;line-height:1.25}",
    ".tv-cot .tv-sl{font-size:28px;font-weight:700;line-height:1.1;color:var(--tv-muc)}",
    ".tv-o{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;align-content:flex-start}",
    ".tv-o button{width:18px;height:18px;border-radius:5px;border:0;padding:0;margin:0;cursor:pointer;display:block}",
    "@media (pointer:coarse){.tv-o{gap:5px}.tv-o button{width:24px;height:24px}}",
    ".tv-o .b1{background:var(--tv1);box-shadow:inset 0 0 0 1px var(--tv2)}.tv-o .b2{background:var(--tv2)}.tv-o .b3{background:var(--tv3)}.tv-o .b4{background:var(--tv4)}",
    ".tv-o button:hover,.tv-o button:focus-visible,.tv-o button[aria-pressed=true]{outline:3px solid var(--tv-cat);outline-offset:1px}",
    ".tv-xem{margin-top:12px;min-height:48px;padding:10px 14px;border-radius:12px;border:1px solid var(--tv-vien);background:#fff;font-size:16px}",
    ".tv-xem b{font-size:18px}",
    ".tv-hai{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px}",
    "@media (max-width:760px){.tv-hai{grid-template-columns:minmax(0,1fr)}}",
    ".tv-ngay{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}",
    ".tv-ngay div{text-align:center;font-size:13px;color:var(--tv-nhat);line-height:1.3}",
    ".tv-ngay i{display:block;width:40px;height:44px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:var(--tv-vien);margin:0 auto 3px}",
    ".tv-ngay i.x{background:var(--tv-cat)}",
    ".tv-an{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
    ".tv-ngay div.sau{opacity:.55}",
    ".tv-cham{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 4px}",
    ".tv-cham i{width:11px;height:11px;border-radius:50%;border:1.5px solid var(--tv3);display:block}",
    ".tv-cham i.d{background:var(--tv3)}",
    ".tv-go{border-left:4px solid var(--tv-cat);background:var(--tv-cat-nhat);border-radius:10px;padding:10px 14px;margin-top:8px}",
    ".tv-go b{font-size:17px}",
    ".tv-bieu{position:relative;margin-top:10px}",
    ".tv-bieu svg{width:100%;height:240px;display:block;overflow:visible}",
    ".tv-bieu rect[data-g]{cursor:pointer}",
    ".tv-bieu rect[data-g]:focus{outline:none;stroke:var(--tv-cat);stroke-width:3}",
    ".tv-goi-y{position:absolute;pointer-events:none;background:var(--tv-muc);color:#fff;font-size:14px;padding:6px 10px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-110%);display:none;z-index:3}",
    ".tv-chu-giai{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;color:var(--tv-nhat);margin-top:6px}",
    ".tv-chu-giai span::before{content:\"\";display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:var(--m)}",
    ".tv-chu-giai span.b1::before{box-shadow:inset 0 0 0 1px var(--tv2)}",
    ".tv details{margin-top:10px}.tv summary{cursor:pointer;color:var(--tv-nau);font-weight:600;min-height:44px;display:flex;align-items:center}",
    ".tv table{border-collapse:collapse;width:100%;font-size:14px;margin-top:4px}",
    ".tv td,.tv th{border-bottom:1px solid var(--tv-vien);padding:7px 6px;text-align:left}.tv th{font-weight:600;color:var(--tv-nhat)}",
    ".tv-bang{overflow-x:auto}",
    ".tv-so{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:14px}",
    "@media (max-width:640px){.tv-so{grid-template-columns:minmax(0,1fr)}}",
    ".tv-so div{border:1px solid var(--tv-vien);border-radius:12px;padding:12px 14px}",
    ".tv-so b{display:block;font-size:22px;line-height:1.25;color:var(--tv-muc)}",
    ".tv-so span{font-size:14px;color:var(--tv-nhat)}",
    ".tv-muc{margin-top:18px}",
    ".tv-dan{font-size:15px;color:var(--tv-nhat);margin-top:16px;border-top:1px solid var(--tv-vien);padding-top:12px}",
    ".tv-cho{color:var(--tv-nhat);font-size:15px;padding:6px 0}",
    ".tv-mau{font-size:13.5px;color:var(--tv-nhat);margin-top:10px}",
    ".tv-di{margin-top:6px}"
  ].join("\n");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ngayVN(s) { var p = String(s || "").slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] : ""; }
  function cong(iso, n) { return new Date(Date.parse(String(iso).slice(0, 10)) + n * 864e5).toISOString().slice(0, 10); }
  function so(x) { x = Number(x); return isFinite(x) && x > 0 ? Math.round(x) : 0; }

  window.TuVungHoSo = function (o) {
    o = o || {};
    var T = typeof o.T === "function" ? o.T : function (con) { return con; };
    var ten = o.ten || "bạn", that = o.that || null;
    var H = null, MUC = {}, TT = "cho";          // TT: cho · xong · loi

    if (!document.getElementById("tv-css")) {
      var st = document.createElement("style"); st.id = "tv-css"; st.textContent = CSS; document.head.appendChild(st);
    }

    function tenTu(id) { var m = MUC[id]; return m && m[0] ? m[0] : String(id).replace(/-/g, " "); }
    function nghia(id) { var m = MUC[id]; return m && m[1] ? m[1] : ""; }
    function tuanSo(dau) { return 1 + Math.round((Date.parse(dau) - Date.parse(H.tuan1 || "2026-12-14")) / 6048e5); }
    function tenTuan(dau) { var n = tuanSo(dau); return n < 1 ? "Trước tuần 1" : "Tuần " + n; }

    // ---------- Số liệu: chuẩn hoá để trang không vỡ khi kho thiếu trường ----------
    function chuan(d) {
      d = d && typeof d === "object" ? d : {};
      var t = d.tuanNay || {};
      return {
        homNay: String(d.homNay || "").slice(0, 10), dauTuan: String(d.dauTuan || d.homNay || "").slice(0, 10), tuan1: String(d.tuan1 || "2026-12-14").slice(0, 10),
        bac: [0, 1, 2, 3].map(function (i) { return so((d.bac || [])[i]); }), daGap: so(d.daGap),
        tu: (Array.isArray(d.tu) ? d.tu : []).filter(function (x) { return Array.isArray(x) && x[1] >= 1 && x[1] <= 4; }),
        henMai: so(d.henMai),
        tuanNay: { ngayHoc: so(t.ngayHoc), ngayLuyen: so(t.ngayLuyen), ngayCo: so(t.ngayCo), phut: so(t.phut), tuDung: Array.isArray(t.tuDung) ? t.tuDung : [] },
        theoTuan: (Array.isArray(d.theoTuan) ? d.theoTuan : []).map(function (w) {
          return { dau: String(w.dau || "").slice(0, 10), bac: [0, 1, 2, 3].map(function (i) { return so((w.bac || [])[i]); }), daGap: so(w.daGap), ngayHoc: so(w.ngayHoc), phut: so(w.phut) };
        }),
        vietDung: { tap: so((d.vietDung || {}).tap), dung: so((d.vietDung || {}).dung) },
        nhoLau: { tong: so((d.nhoLau || {}).tong), dung: so((d.nhoLau || {}).dung) },
        tuSua: { tong: so((d.tuSua || {}).tong), dung: so((d.tuSua || {}).dung) },
        canGo: (Array.isArray(d.canGo) ? d.canGo : []).filter(function (g) { return g && g.tuId; }).slice(0, 3),
        ngayHoc: (Array.isArray(d.ngayHoc) ? d.ngayHoc : []).map(function (x) { return String(x).slice(0, 10); })
      };
    }

    // ---------- Tải số (một lần cho cả trang) ----------
    var muc = window.fetch ? fetch("/tu-vung/du-lieu/muc-luc.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.tu && typeof j.tu === "object") MUC = j.tu;
    }, function () { /* chưa có tên từ: ô vẫn hiện mã từ */ }) : Promise.resolve();
    var so_lieu = that && typeof that.goi === "function" ? that.goi("tv_ho_so") : Promise.resolve(that ? null : MAU);
    Promise.all([so_lieu, muc]).then(function (k) {
      if (!k[0] || typeof k[0] !== "object") { TT = "loi"; } else { H = chuan(k[0]); TT = "xong"; }
      dien();
    }, function () { TT = "loi"; dien(); });

    // ---------- Bản học sinh: trang "Vốn từ của bạn" ----------
    function vuon(h) {
      var nhom = [[], [], [], []];
      h.tu.forEach(function (x) { nhom[x[1] - 1].push(x[0]); });
      return '<div class="tv-vuon">' + nhom.map(function (ds, i) {
        return '<div class="tv-cot"><h4>' + BAC[i] + '</h4><div class="tv-sl">' + ds.length + '</div><div class="tv-o">' +
          ds.map(function (id) {
            var nhan = tenTu(id) + (nghia(id) ? ": " + nghia(id) : "") + " (" + BAC[i] + ")";
            return '<button type="button" class="b' + (i + 1) + '" data-tv-tu="' + esc(id) + '" data-tv-bac="' + i + '" aria-pressed="false" aria-label="' + esc(nhan) + '" title="' + esc(tenTu(id)) + '"></button>';
          }).join("") + '</div></div>';
      }).join("") + '</div>';
    }
    function banHS(h) {
      var t = h.tuanNay, vd = h.vietDung, xong = {}, i;
      h.ngayHoc.forEach(function (d) { xong[d] = 1; });
      var loi = !h.daGap ? "Chào " + ten + "! Vườn chữ của bạn đang chờ những từ đầu tiên. Mỗi ngày 5 từ mới, Kiên học cùng bạn nhé!"
        : h.bac[3] ? "Chào " + ten + "! Bạn đã gặp " + h.daGap + " từ, và " + h.bac[3] + " từ bạn đã tự dùng trong câu của mình. Giỏi lắm!"
        : "Chào " + ten + "! Bạn đã gặp " + h.daGap + " từ. Từ nào lên Chọn đúng, bạn viết một câu gửi cô Nguyên nhé. Kiên chờ từ Tự dùng đầu tiên của bạn!";
      var o6 = "";
      for (i = 0; i < 6; i++) {
        var d = cong(h.dauTuan, i), sau = d > h.homNay;
        o6 += '<div class="' + (sau ? "sau" : "") + '"><i class="' + (xong[d] ? "x" : "") + '" aria-hidden="true"></i>' + THU[i] + '<br>' + ngayVN(d) +
          '<span class="tv-an">' + (xong[d] ? ", đã học trọn" : sau ? ", chưa tới" : "") + '</span></div>';
      }
      var cham = "";
      if (vd.tap && vd.tap <= 60) { for (i = 0; i < vd.tap; i++) cham += '<i class="' + (i < vd.dung ? "d" : "") + '"></i>'; cham = '<div class="tv-cham" aria-hidden="true">' + cham + '</div>'; }
      return '<section class="tv" data-diem="TV1" data-ten="Lời Kiên"><div class="tv-kien"><img src="img/kien-vay-tay.webp" alt=""><p><b>Kiên:</b> ' + esc(loi) + '</p></div></section>' +
        '<section class="khoi tv" data-diem="TV2" data-ten="Vườn chữ"><h2>Vườn chữ của bạn<small>' + h.daGap + ' từ đã gặp</small></h2>' +
          '<p class="tv-ghi">Mỗi ô là một từ bạn đã gặp. Bấm vào ô để xem từ và nghĩa.</p>' + vuon(h) +
          '<div class="tv-xem" aria-live="polite">' + (h.daGap ? '<span class="tv-ghi">Bạn bấm một ô màu tím nhé.</span>' : '<span class="tv-ghi">Ô đầu tiên sẽ mọc khi bạn học bài Từ vựng đầu tiên.</span>') + '</div></section>' +
        '<div class="tv-hai">' +
          '<section class="khoi tv" data-diem="TV3" data-ten="Sáu ô ngày"><h3>' + (t.ngayHoc ? "Tuần này bạn học trọn " + t.ngayHoc + " trên " + t.ngayCo + " ngày" : "Tuần này của bạn") + '</h3>' +
            '<div class="tv-ngay">' + o6 + '</div>' +
            (t.ngayLuyen > t.ngayHoc ? '<p class="tv-ghi">Có ' + (t.ngayLuyen - t.ngayHoc) + ' ngày bạn học chưa trọn bài, Kiên vẫn ghi lại đủ những từ bạn đã gặp.</p>' : "") +
            (!t.ngayHoc ? '<p class="tv-ghi">Mỗi ngày bạn học trọn bài Từ vựng, một ô sáng màu cát.</p>' : "") +
            (h.henMai ? '<p class="tv-di"><b>Buổi tới gặp lại ' + h.henMai + ' bạn chữ.</b></p>' : "") + '</section>' +
          '<section class="khoi tv" data-diem="TV4" data-ten="Viết đúng chữ"><h3>' + (vd.tap ? "Viết đúng chữ: " + vd.dung + " trên " + vd.tap + " từ bạn đã tập viết" : "Viết đúng chữ") + '</h3>' + cham +
            (!vd.tap ? '<p class="tv-ghi">Mỗi từ mới, bạn tập viết đúng từng chữ cái. Kiên đếm ở đây.</p>' : "") +
            (h.tuSua.tong ? '<p class="tv-ghi">Bảy ngày qua bạn tự sửa đúng ' + h.tuSua.dung + ' trên ' + h.tuSua.tong + ' lần sau một gợi ý.</p>' : "") + '</section>' +
        '</div>' +
        '<section class="khoi tv" data-diem="TV5" data-ten="Chỗ cần gỡ (từ)"><h3>Chỗ cần gỡ</h3>' +
          (h.canGo.length ? h.canGo.map(function (g) {
            return '<div class="tv-go"><b>' + esc(tenTu(g.tuId)) + '</b>' + (nghia(g.tuId) ? ' · ' + esc(nghia(g.tuId)) : "") +
              '<br><span class="tv-ghi">Ngày ' + ngayVN(g.ngay) + (DANG[g.dang] ? ', ở bài ' + DANG[g.dang] : "") + ', bạn chọn “Chắc” mà chưa đúng. Kiên hẹn gặp lại từ này sớm, bằng một câu khác.</span></div>';
          }).join("") : '<p class="tv-ghi">Chưa có từ nào cần gỡ.</p>') + '</section>' +
        '<p class="tv tv-di"><a class="nut chinh" href="/tu-vung/">Vào phòng Từ vựng</a></p>' +
        '<p class="tv-ghi" style="margin-top:8px">Kiên khuyến khích bạn học trọn bài mỗi ngày nhé!</p>' +
        (that ? "" : '<p class="tv-mau">Số minh hoạ: bạn mẫu An sau hai tuần học từ vựng.</p>');
    }

    // ---------- Bản ba mẹ: khối "Vốn từ của con" ----------
    function tuGoiY(h) {             // từ cho câu hỏi bữa tối: từ đơn ở bậc cao nhất (cụm dài khó kể)
      var don = function (id) { return /^[A-Za-z][A-Za-z'’-]*$/.test(tenTu(id)); };
      var x = h.tu.filter(function (x) { return x[1] >= 3 && don(x[0]); })[0] || h.tu.filter(function (x) { return x[1] >= 2 && don(x[0]); })[0];
      return x ? x[0] : null;
    }
    function banPM(h, trongHoSo) {
      var t = h.tuanNay, nl = h.nhoLau, phut = t.ngayLuyen ? Math.round(t.phut / t.ngayLuyen) : 0, goiY = tuGoiY(h);
      var dau = trongHoSo ? '<h2>Vốn từ của con<small>' + (h.daGap ? h.daGap + ' từ đã gặp' : 'Từ vựng tiếng Anh') + '</small></h2>' : "";
      if (!h.daGap) return '<section class="khoi tv" id="khoi-tu-vung" data-diem="TV6" data-ten="Vốn từ của con">' + dau +
        '<p class="tv-ghi">Con chưa bắt đầu học từ vựng. Mỗi ngày 5 từ mới, khoảng 18 phút, ở phòng Từ vựng.</p></section>';
      return '<section class="khoi tv" id="khoi-tu-vung" data-diem="TV6" data-ten="Vốn từ của con">' + dau +
        '<p class="tv-ghi">Mỗi cột là số từ con đã gặp, chia theo bậc, vào cuối mỗi tuần.</p>' +
        '<div class="tv-bieu"><svg data-tv-bieu role="img" aria-label="Cột chồng số từ theo bậc qua từng tuần. Số đầy đủ ở bảng ngay dưới."></svg><div class="tv-goi-y" aria-hidden="true"></div></div>' +
        '<div class="tv-chu-giai">' + BAC.map(function (b, i) { return '<span class="b' + (i + 1) + '" style="--m:var(--tv' + (i + 1) + ')">' + b + '</span>'; }).join("") + '</div>' +
        '<details><summary>Xem số dạng bảng</summary><div class="tv-bang"><table><thead><tr><th>Tuần</th>' + BAC.map(function (b) { return '<th>' + b + '</th>'; }).join("") + '<th>Đã gặp</th><th>Ngày học trọn</th></tr></thead><tbody>' +
          h.theoTuan.map(function (w) { return '<tr><td>' + tenTuan(w.dau) + ' (' + ngayVN(w.dau) + ')</td>' + w.bac.map(function (n) { return '<td>' + n + '</td>'; }).join("") + '<td>' + w.daGap + '</td><td>' + w.ngayHoc + '</td></tr>'; }).join("") +
        '</tbody></table></div></details>' +
        '<div class="tv-so">' +
          '<div><span>Tuần này con học trọn</span><b>' + t.ngayHoc + ' trên ' + t.ngayCo + ' ngày</b><span>' + (phut ? 'khoảng ' + phut + ' phút mỗi buổi' : 'chưa có buổi nào') + '</span></div>' +
          '<div><span>Viết đúng chữ</span><b>' + h.vietDung.dung + ' trên ' + h.vietDung.tap + ' từ</b><span>con đã tập viết</span></div>' +
          '<div><span>Nhớ được lâu</span>' + (nl.tong ? '<b>' + nl.dung + ' trên ' + nl.tong + ' lần</b><span>gặp lại sau từ 7 ngày, con nhớ đúng</span>'
            : '<b>Chưa đo</b><span>cần gặp lại một từ sau từ 7 ngày</span>') + '</div>' +
        '</div>' +
        '<div class="tv-muc"><h3>Từ con tự dùng tuần này</h3>' + (t.tuDung.length
          ? '<p style="margin:4px 0 0">' + t.tuDung.map(function (id) { return '<b>' + esc(tenTu(id)) + '</b>' + (nghia(id) ? ' (' + esc(nghia(id)) + ')' : ""); }).join(", ") + '</p>'
          : '<p class="tv-ghi">Tuần này chưa có từ mới lên Tự dùng. Một từ lên Tự dùng khi cô Nguyên đọc câu con tự viết và thấy con dùng đúng.</p>') + '</div>' +
        (goiY ? '<div class="tv-muc"><h3>Câu hỏi bữa tối</h3><p style="margin:4px 0 0">“Con kể ba mẹ nghe một chuyện hôm nay, có dùng từ <b>' + esc(tenTu(goiY)) + '</b> nhé.”</p></div>' : "") +
        '<p class="tv-dan"><b>Lời cô:</b> ba mẹ ngồi gần, hỏi con kể. Không dò bài, không so với bạn, không thưởng tiền theo số từ.</p>' +
        (that ? "" : '<p class="tv-mau">Số minh hoạ: bạn mẫu An sau hai tuần học từ vựng.</p>') + '</section>';
    }

    // ---------- Biểu đồ cột chồng (vẽ theo bề rộng thật của khung) ----------
    function veBieu(svg) {
      if (!H || !svg) return;
      var W = svg.clientWidth || 480, Hh = 240, l = 34, r = 8, tr = 24, du = 30, ws = H.theoTuan;
      var max = Math.max.apply(null, [10].concat(ws.map(function (w) { return w.daGap; })));
      var buoc = Math.ceil(max / 4 / 10) * 10 || 10, top = buoc * 4, ch = Hh - tr - du;
      var y = function (v) { return tr + ch - v / top * ch; };
      var n = Math.max(ws.length, 4), rong = (W - l - r) / n, bw = Math.min(64, rong * 0.6), s = "", v;
      for (v = 0; v <= top; v += buoc) s += '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--tv-vien)" stroke-width="1"/><text x="' + (l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="12" fill="var(--tv-nhat)">' + v + '</text>';
      ws.forEach(function (w, i) {
        var x = l + rong * i + (rong - bw) / 2, tren = 0, nhan = tenTuan(w.dau);
        w.bac.forEach(function (sl, b) {
          if (!sl) return;
          var y0 = y(tren), y1 = y(tren + sl), cao = Math.max(1, y0 - y1 - 2);
          s += '<rect x="' + x + '" y="' + y1 + '" width="' + bw + '" height="' + cao + '" rx="3" fill="var(--tv' + (b + 1) + ')"' + (b === 0 ? ' stroke="var(--tv2)" stroke-width="1"' : "") +
            ' data-g="' + esc(nhan + " · " + BAC[b] + ": " + sl + " từ") + '" tabindex="0"><title>' + esc(nhan + " · " + BAC[b] + ": " + sl + " từ") + '</title></rect>';
          tren += sl;
        });
        s += '<text x="' + (x + bw / 2) + '" y="' + (y(w.daGap) - 6) + '" text-anchor="middle" font-size="13" font-weight="700" fill="var(--tv-muc)">' + w.daGap + ' từ</text>';
        s += '<text x="' + (x + bw / 2) + '" y="' + (Hh - 10) + '" text-anchor="middle" font-size="12" fill="var(--tv-nhat)">' + (tuanSo(w.dau) < 1 ? "Trước" : nhan) + '</text>';
      });
      svg.setAttribute("viewBox", "0 0 " + W + " " + Hh);
      svg.innerHTML = s;
    }
    function veBieuHet() { [].forEach.call(document.querySelectorAll("svg[data-tv-bieu]"), veBieu); }

    // ---------- Điền vào chỗ đã đặt (trang hồ sơ vẽ lại toàn bộ mỗi lần đổi màn) ----------
    // Khối gọn trên trang chính hồ sơ và Hành trình (cô Trang 19/12): một câu, một con số; nút mở màn "tu" do trang đặt ngoài.
    // Bản ba mẹ gọi học sinh là "bạn nhỏ".
    function gon() {
      if (TT === "cho") return '<p class="tv-cho" aria-busy="true">' + T("Kiên đang mở vốn từ của bạn…", "Đang mở vốn từ của bạn nhỏ…") + '</p>';
      if (TT === "loi") return '<p class="tv-cho">' + T("Kiên chưa mở được vốn từ của bạn. Bạn tải lại trang sau ít phút nhé.", "Chưa mở được vốn từ của bạn nhỏ. Ba mẹ tải lại trang sau ít phút nhé.") + '</p>';
      if (!H.daGap) return '<p class="tv-gon-cau">' + T("Vườn chữ đang chờ những từ đầu tiên của bạn. Bạn học thử 5 từ hôm nay nhé!", "Bạn nhỏ chưa bắt đầu học từ vựng. Ba mẹ rủ bạn nhỏ học thử 5 từ hôm nay nhé.") + '</p>';
      var vung = H.bac[2] + H.bac[3], ai = T("bạn", "bạn nhỏ");
      return '<p class="tv-gon-so">' + vung + ' trên ' + H.daGap + ' từ</p><p class="tv-gon-cau">' +
        (vung ? 'Trong ' + H.daGap + ' từ đã gặp, ' + ai + ' chọn đúng được ' + vung + ' từ' + (H.bac[3] ? ', có ' + H.bac[3] + ' từ đã tự dùng trong câu của mình' : '') + '.'
          : T("Bạn", "Bạn nhỏ") + ' đã gặp ' + H.daGap + ' từ. Luyện thêm vài buổi, những từ đầu tiên sẽ lên bậc Chọn đúng.') + '</p>';
    }
    function noiDung(kieu) {
      if (kieu === "gon") return gon();
      var tam = TT === "cho" ? '<p class="tv-cho" aria-busy="true">' + T("Kiên đang mở vốn từ của bạn…", "Đang mở vốn từ của con…") + '</p>'
        : TT === "loi" ? '<p class="tv-cho">' + T("Kiên chưa mở được vốn từ của bạn. Bạn tải lại trang sau ít phút nhé.", "Chưa mở được vốn từ của con. Ba mẹ tải lại trang sau ít phút nhé.") + '</p>' : "";
      if (tam) return kieu === "khoi" ? '<section class="khoi tv" id="khoi-tu-vung"><h2>Vốn từ của con</h2>' + tam + '</section>' : tam;
      if (kieu === "khoi") return banPM(H, true);
      return T("con", "ba-me") === "con" ? banHS(H) : banPM(H, false);
    }
    function cho(kieu) {
      setTimeout(veBieuHet, 0);
      return '<div data-tv="' + kieu + '">' + noiDung(kieu) + '</div>';
    }
    function dien() {
      [].forEach.call(document.querySelectorAll("[data-tv]"), function (el) { el.innerHTML = noiDung(el.getAttribute("data-tv")); });
      [].forEach.call(document.querySelectorAll("[data-tv-nhan]"), function (el) { el.textContent = nhan(); });
      veBieuHet();
    }
    function nhan() { return TT === "xong" && H.daGap ? H.daGap + " từ đã gặp" : "Từ vựng tiếng Anh"; }

    // ---------- Bấm ô trong vườn chữ, chạm cột trong biểu đồ (một lần cho cả trang) ----------
    if (!window.__tvGan) {
      window.__tvGan = 1;
      document.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-tv-tu]");
        if (b) {
          var khoi = b.closest(".khoi") || document, xem = khoi.querySelector(".tv-xem"), id = b.getAttribute("data-tv-tu");
          [].forEach.call(khoi.querySelectorAll("[data-tv-tu][aria-pressed=true]"), function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true");
          if (xem) xem.innerHTML = '<b>' + esc(window.__tvTen(id)) + '</b>' + (window.__tvNghia(id) ? ' · ' + esc(window.__tvNghia(id)) : "") +
            '<br><span class="tv-ghi">Bậc ' + esc(BAC[+b.getAttribute("data-tv-bac")] || "") + '</span>';
          return;
        }
        hienGoiY(e);
      });
      ["mouseover", "focusin"].forEach(function (k) { document.addEventListener(k, hienGoiY); });
      document.addEventListener("focusout", function () { [].forEach.call(document.querySelectorAll(".tv-goi-y"), function (g) { g.style.display = "none"; }); });
      var hen = 0;
      window.addEventListener("resize", function () { clearTimeout(hen); hen = setTimeout(function () { if (window.__tvVe) window.__tvVe(); }, 120); });
    }
    function hienGoiY(e) {
      var m = e.target.closest && e.target.closest("svg[data-tv-bieu] [data-g]");
      [].forEach.call(document.querySelectorAll(".tv-goi-y"), function (g) { if (!m || !g.parentNode.contains(m)) g.style.display = "none"; });
      if (!m) return;
      var khung = m.closest(".tv-bieu"), g = khung.querySelector(".tv-goi-y"), r = m.getBoundingClientRect(), k = khung.getBoundingClientRect();
      g.textContent = m.getAttribute("data-g");
      g.style.display = "block";
      var trai = r.left + r.width / 2 - k.left, nua = g.offsetWidth / 2;
      g.style.left = Math.max(nua, Math.min(k.width - nua, trai)) + "px";
      g.style.top = (r.top - k.top - 4) + "px";
    }
    window.__tvTen = tenTu; window.__tvNghia = nghia; window.__tvVe = veBieuHet;

    return {
      man: function () { return cho("man"); },
      khoi: function () { return cho("khoi"); },
      gon: function () { return cho("gon"); },
      tieuDe: function () { return T("Vốn từ của bạn", "Vốn từ của " + ten); },
      nut: function () { return '<button data-man="tu"><b>Vốn từ</b><span data-tv-nhan>' + esc(nhan()) + '</span></button>'; },
      soLieu: function () { return H; }
    };
  };
})();
