// Phiếu phản hồi trong Phòng học (cô Trang chọn cách A, 13/12/2026): bạn tự bấm sau buổi hướng dẫn, Trạm ghi theo tài khoản.
// Bấm là lưu (ph_ghi), mở lại thì thấy và sửa được (ph_doc). Chỉ hiện khi Trạm đã nhận ra bạn (có mã); khách, phòng mẫu: không hiện.
// Câu hỏi: "11 TRUYỀN THÔNG/HƯỚNG DẪN HỌC 13-12/PHIEU PHAN HOI TRUC TUYEN - cau hoi.md". Tệp riêng, không sửa so-that.js.
(function () {
  "use strict";
  var BUOI = "huong-dan-13-12", HET = new Date("2026-12-21T00:00:00+07:00"), HOP = /^[a-z0-9]{24,64}$/;
  var LD = "https://luyende.tramtuduy.org/";
  if (new Date() >= HET || !window.fetch) return;
  var Q = new URLSearchParams(location.search);
  if (Q.get("mau")) return;

  var BA = [["duoc", "Mình tự làm được"], ["xem-lai", "Làm được, nhưng muốn xem lại"], ["can-giup", "Mình cần cô giúp"]];
  var CAU = [
    { k: "thiet-bi", hoi: "Hôm nay bạn học trên thiết bị nào?", chon: [["ipad", "iPad"], ["may-tinh", "Máy tính"], ["ca-hai", "Cả hai"]] },
    { k: "b1", hoi: "1. Mở Trạm, đăng nhập, vào Phòng học", chon: BA },
    { k: "b2", hoi: "2. Xem con đường tuần này, mở việc hôm nay và “Bài của bạn”", chon: BA },
    { k: "b3", hoi: "3. Chọn phiếu ở “Thực đơn tuần”, đọc “Bản đồ phiếu”", chon: BA },
    { k: "b4", hoi: "4. Làm Tầng 3: chọn đáp án và độ chắc, gạch phương án sai, rà soát rồi nộp", chon: BA },
    { k: "b5", hoi: "5. Luyện nghe: đọc câu hỏi trước rồi nghe hai lượt", chon: BA },
    { k: "b6", hoi: "6. Từ vựng: đoán nghĩa rồi đọc câu ví dụ", chon: BA },
    { k: "b7", hoi: "7. Mở Phòng thi, xem lịch thi cả khoá", chon: BA },
    { k: "b8", hoi: "8. Mở Hồ sơ học tập, cho ba mẹ cùng xem", chon: BA },
    { k: "b9", hoi: "9. Tìm chỗ “Cần giúp? Nhắn cô Trang”", chon: BA },
    { k: "thich", hoi: "Bạn thích phần nào nhất?", chon: [["tang3", "Tầng 3"], ["luyen-nghe", "Luyện nghe"], ["tu-vung", "Từ vựng"], ["ho-so", "Hồ sơ của mình"], ["phong-thi", "Phòng thi"]] },
    { k: "loi-web", hoi: "Hôm nay bạn có gặp chỗ nào trên web chạy chưa đúng không?", chon: [["khong", "Không gặp"], ["co", "Có (bạn kể ngắn ở ô dưới nhé)"]] }
  ];
  var CAN = CAU.map(function (c) { return c.k; });

  var CSS = "" +
    ".pph{padding:28px 0 8px}" +
    ".pph details{background:#fff;border:1.5px solid var(--mat,#D2A06C);border-radius:20px;padding:0}" +
    ".pph summary{list-style:none;cursor:pointer;display:flex;gap:16px;align-items:center;padding:18px 22px;min-height:44px}" +
    ".pph summary::-webkit-details-marker{display:none}" +
    ".pph summary img{width:56px;height:56px;border-radius:50%;object-fit:cover;object-position:top;background:#FFF8EC;flex:0 0 56px}" +
    ".pph summary b{display:block;font-size:20px;color:var(--tim,#2B1C47)}" +
    ".pph summary span{display:block;font-size:16px;color:var(--chu-phu,#4E4362)}" +
    ".pph summary em{margin-left:auto;font-style:normal;font-size:16px;color:var(--tim-vua,#463665);white-space:nowrap}" +
    ".pph__than{padding:4px 22px 22px}" +
    ".pph__loi{font-size:17px;margin:0 0 8px;color:var(--chu-phu,#4E4362)}" +
    ".pph fieldset{border:0;border-top:1px solid var(--vet,#D2D2D7);margin:0;padding:16px 0}" +
    ".pph legend{font-size:17px;font-weight:600;color:var(--tim,#2B1C47);padding:0;margin-bottom:10px;float:left;width:100%}" +
    ".pph__chon{clear:both;display:flex;flex-wrap:wrap;gap:10px}" +
    ".pph__chon button{font:inherit;font-size:16px;min-height:44px;padding:8px 18px;border-radius:999px;border:1.5px solid var(--tim-vua,#463665);background:#fff;color:var(--tim,#2B1C47);cursor:pointer}" +
    ".pph__chon button[aria-pressed=true]{background:var(--tim-vua,#463665);color:#fff}" +
    ".pph__chon button[aria-pressed=true]::before{content:'✓ '}" +
    ".pph__chon button:focus-visible,.pph textarea:focus-visible,.pph summary:focus-visible{outline:3px solid var(--mat,#D2A06C);outline-offset:2px}" +
    ".pph label{display:block;font-size:17px;font-weight:600;color:var(--tim,#2B1C47);margin:16px 0 8px}" +
    ".pph textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;min-height:88px;padding:12px 14px;border:1.5px solid var(--vet,#D2D2D7);border-radius:14px;resize:vertical}" +
    ".pph__gui{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:10px}" +
    ".pph__gui .nut{cursor:pointer;font:inherit;font-size:17px;border:0}" +
    ".pph__bao{font-size:16px;color:var(--tim-vua,#463665);margin:0;min-height:24px}" +
    ".pph__xong{margin:18px 0 0;padding:14px 18px;border-radius:14px;background:#ECE4F8;font-size:17px;color:var(--tim,#2B1C47)}" +
    "@media (max-width:600px){.pph summary{flex-wrap:wrap}.pph summary em{margin-left:72px}.pph__chon button{flex:1 1 100%;text-align:left}}";

  function $(s, g) { return (g || document).querySelector(s); }
  function tao(the, thuoc, con) {
    var e = document.createElement(the);
    for (var k in thuoc || {}) { if (k === "text") e.textContent = thuoc[k]; else e.setAttribute(k, thuoc[k]); }
    (con || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  function layMa(xong) {
    var ma = "";
    try { ma = localStorage.getItem("luyende-ma") || ""; } catch (e) {}
    if (!HOP.test(ma)) { var m = document.cookie.match(/(?:^|;\s*)ttd-ma=([0-9a-z]{24,64})/); ma = m ? m[1] : ""; }
    if (HOP.test(ma)) return xong(ma);
    var coPhien = false;   // ba mẹ đã đăng nhập trên máy này: hỏi mã qua thanh công cụ chung (chỉ đọc phiên)
    try { for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i) || "")) coPhien = true; } catch (e) {}
    if (coPhien && window.TramMa) window.TramMa(function (m2) { if (HOP.test(m2 || "")) xong(m2); });
  }
  function cauHinh(xong) {
    if (window.CAU_HINH) return xong(window.CAU_HINH);
    var lan = 0, t = setInterval(function () {   // so-that.js đang nạp cau-hinh.js; chờ tối đa 8 giây rồi tự nạp
      if (window.CAU_HINH) { clearInterval(t); xong(window.CAU_HINH); }
      else if (++lan === 40) { clearInterval(t); var s = document.createElement("script"); s.src = LD + "cau-hinh.js"; s.onload = function () { if (window.CAU_HINH) xong(window.CAU_HINH); }; document.head.appendChild(s); }
    }, 200);
  }

  layMa(function (ma) {
    cauHinh(function (ch) {
      function goi(ham, than) {
        than.p_ma = ma;
        return fetch(ch.supabase + "/rest/v1/rpc/" + ham, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ch.khoaCongKhai, Authorization: "Bearer " + ch.khoaCongKhai },
          body: JSON.stringify(than)
        }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error((d && d.message) || "kho"); return d; }); });
      }
      goi("ph_doc", { p_buoi: BUOI }).then(function (d) { ve(d.traLoi || {}); }, function (e) {
        if (/Đường dẫn chưa đúng/.test(e.message || "")) veChuaNhan();
      });

      function chen(khoi) {
        var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
        var ga = $("section.ga"), main = $("#noi-dung");
        if (ga && ga.parentNode) ga.parentNode.insertBefore(khoi, ga.nextSibling); else if (main) main.insertBefore(khoi, main.firstChild);
      }
      function veChuaNhan() {
        chen(tao("section", { class: "pph khung", "aria-label": "Phiếu phản hồi" }, [
          tao("p", { class: "pph__xong", text: "Trạm chưa nhận ra bạn trên máy này. Bạn đăng nhập bằng tài khoản của bạn ở tramtuduy.org, rồi mở lại trang này nhé." }),
          tao("p", { class: "pph__gui" }, [tao("a", { class: "nut nut--vien", href: "/#/dang-nhap", text: "Đăng nhập" })])
        ]));
      }

      function ve(tl) {
        var du = function () { return CAN.every(function (k) { return tl[k]; }); };
        var bao = tao("p", { class: "pph__bao", role: "status", "aria-live": "polite" });
        var xong = tao("p", { class: "pph__xong", hidden: "" });
        var em = tao("em");
        var tom = tao("summary", {}, [
          tao("img", { src: "hinh/kien-moi-700.webp", alt: "", width: "56", height: "56" }),
          tao("div", {}, [tao("b", { text: "Phiếu phản hồi buổi 13/12" }), tao("span", { text: "Bạn bấm cho Kiên biết từng bước bạn thấy thế nào nhé." })]),
          em
        ]);
        var than = tao("div", { class: "pph__than" }, [
          tao("p", { class: "pph__loi", text: "Không có đúng hay sai đâu. Bấm là lưu ngay, bấm lại để đổi. Cô đọc phiếu để giúp bạn đúng chỗ." })
        ]);
        function capNhat() {
          var so = CAN.filter(function (k) { return tl[k]; }).length;
          em.textContent = du() ? "Đã gửi · bấm để sửa" : "Còn " + (CAN.length - so) + " câu";
          if (du()) { xong.hidden = false; xong.textContent = "Cảm ơn bạn! Kiên khuyến khích bạn học trọn bài này nhé! Cô đọc phiếu của bạn rồi sẽ giúp bạn đúng chỗ."; }
          else xong.hidden = true;
        }
        // Bấm là đổi ngay trên trang (bộ đếm giảm liền), rồi gửi lần lượt từng lời gọi: bấm nhanh hai câu
        // không để lời trả lời đến sau ghi đè câu vừa bấm (S7 lượt 11, 13/12: "Còn 11" mà tải lại thành "Còn 10").
        var hang = Promise.resolve(), choGui = 0;
        function luu(gui, xoa) {
          (xoa || []).forEach(function (k) { delete tl[k]; });
          for (var k in gui) tl[k] = gui[k];
          capNhat();
          bao.textContent = "Đang lưu…"; choGui++;
          var p = hang.then(function () {
            return goi("ph_ghi", { p_buoi: BUOI, p_tra_loi: gui, p_xoa: xoa || [] });
          }).then(function (d) {
            if (--choGui === 0) { if (d && d.traLoi) tl = d.traLoi; bao.textContent = "Đã lưu ✓"; capNhat(); }
          }, function () { choGui--; bao.textContent = "Chưa lưu được. Bạn kiểm tra mạng rồi bấm lại nhé."; throw 0; });
          hang = p.catch(function () {});
          return p;
        }
        CAU.forEach(function (c) {
          var nhom = tao("div", { class: "pph__chon", role: "group" });
          var fs = tao("fieldset", {}, [tao("legend", { text: c.hoi }), nhom]);
          c.chon.forEach(function (o) {
            var b = tao("button", { type: "button", "aria-pressed": String(tl[c.k] === o[0]), text: o[1] });
            b.addEventListener("click", function () {
              var bo = tl[c.k] === o[0], truoc = tl[c.k];
              [].forEach.call(nhom.children, function (x) { x.setAttribute("aria-pressed", "false"); });
              if (!bo) b.setAttribute("aria-pressed", "true");
              var gui = {}; if (!bo) gui[c.k] = o[0];
              luu(gui, bo ? [c.k] : []).catch(function () {   // lỗi: trả nút và bộ đếm về như trước
                if (truoc) tl[c.k] = truoc; else delete tl[c.k];
                [].forEach.call(nhom.children, function (x, i) { x.setAttribute("aria-pressed", String(c.chon[i][0] === truoc)); });
                capNhat();
              });
            });
            nhom.appendChild(b);
          });
          than.appendChild(fs);
        });
        var o = tao("textarea", { id: "pph-nhan", maxlength: "200", placeholder: "Ví dụ: mình chưa tìm thấy nút Nộp bài ở Tầng 3." });
        o.value = tl.nhan || "";
        var gui = tao("button", { type: "button", class: "nut nut--chinh", text: "Gửi lời nhắn" });
        gui.addEventListener("click", function () {
          var v = o.value.trim();
          if (v) luu({ nhan: v }).catch(function () {}); else luu({}, ["nhan"]).catch(function () {});
        });
        than.appendChild(tao("label", { for: "pph-nhan", text: "Bạn muốn nhắn gì cho cô? (không bắt buộc)" }));
        than.appendChild(o);
        than.appendChild(tao("div", { class: "pph__gui" }, [gui, bao]));
        than.appendChild(xong);
        var d = tao("details", {}, [tom, than]);
        if (!du()) d.open = true;
        chen(tao("section", { class: "pph khung", id: "phieu-phan-hoi", "aria-label": "Phiếu phản hồi buổi 13/12" }, [d]));
        capNhat();
      }
    });
  });
})();
