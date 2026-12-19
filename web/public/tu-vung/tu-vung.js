/* Luyện từ vựng · tramtuduy.org/tu-vung/ (cô Trang duyệt kế hoạch 10/12/2026, QĐ-075).
   Một buổi: thư của cô Nguyên → chào lại người bạn chữ → khám phá từ mới → viết đúng chữ → câu của bạn → chốt → về đích.
   Lời trên trang theo sổ lời 6d: Kiên và Ong Vàng nói với bạn, gọi "bạn", không "máy", không "sai", không %, không màu đỏ.
   Kết quả lưu trên máy trước (học được cả khi mất mạng), có mạng thì gửi qua tv_ghi; câu tự viết qua tv_gui_cau, chỉ các cô đọc. */
(function () {
  "use strict";
  var APP = document.getElementById("app"), TCC = document.getElementById("tcc"), THANH = document.getElementById("thanh-hoc"),
    XT = document.getElementById("xem-truoc"), Q = new URLSearchParams(location.search), HOP = /^[0-9a-z]{24,64}$/;
  var THU = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
  var BAC = ["", "Gặp", "Hiểu khi đọc", "Chọn đúng", "Tự dùng"];
  var LOA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>';
  var THU_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  var X_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var H = "hinh/", KIEN = H + "kien-chi-duong-340.webp", KIEN_AV = H + "kien-chao.webp", ONG = H + "ong-256.webp";
  var K = window.TvKiem, L = window.TvLich;
  var S = { ma: "", khach: false, ten: "", xemTruoc: false, ngay: "", ds: {}, muc: {}, tuanDl: {}, thu: [], cauCho: 0, ngayHoc: [],
    buoi: null, trongBuoi: false, m: {}, matMang: false, dsTuan: [] };
  var hop = { luot: [], tu: {}, buoi: null, buoiV: 0, cau: [], doc: [] };

  document.documentElement.dataset.nen = matchMedia("(hover:hover) and (pointer:fine)").matches ? "mt" : "cham";

  // ===== tiện ích =====
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function danh(s, lop) { return esc(s).replace(/\[\[([\s\S]+?)\]\]/g, '<span class="' + (lop || "gach") + '">$1</span>'); }
  function trong(s) { return danh(s, "tu-dich").replace(/_{3,}/g, '<span class="trong" aria-label="chỗ trống"></span>'); }
  function doc(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function ghi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* máy chặn lưu */ } }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 16; i++) a[i] = Math.random() * 256 | 0; }
    a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128;
    var h = Array.prototype.map.call(a, function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function homNayVN() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }
  function ngayVN(iso) { return new Date(Date.parse(iso) + 7 * 36e5).toISOString().slice(0, 10); }
  function nhanNgay(d) { return THU[L.thu(d)] + " " + d.slice(8, 10) + "/" + d.slice(5, 7); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tuanCua(d) { return window.TramTuan ? window.TramTuan(Date.parse(d + "T12:00:00+07:00")) : { tuan: 1 }; }
  function bo(s) { return K.boDanh(s); }
  function hoa(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  // Chữ bạn viết ở bước viết đúng chữ: bỏ "…" và phần trong ngoặc; "must / have to" giữ dấu "/" để hiện, khi so thì coi "/" như dấu cách
  function vietHien(m) { return String(m.tu || "").replace(/\([^)]*\)/g, " ").replace(/…|\.\.\./g, " ").replace(/\s+/g, " ").replace(/\s+([?.!,])/g, "$1").trim(); }
  function boGach(s) { return String(s || "").replace(/\s*[\/,]\s*/g, " "); }
  // Mục là mẫu câu ("go + V-ing"): viết đúng chữ và tiếng đọc dùng ví dụ của mẫu ("go hiking"), lấy từ amDoc hay câu họ từ của chính mẫu
  function laMau(m) { return /\+/.test(m.tu || ""); }
  function tuViet(m) {
    if (m.amDoc) return String(m.amDoc);
    if (laMau(m)) {
      var ho = (m.hoTu || []).filter(function (h) { return h.tu === m.tu; }).concat(m.hoTu || []), c = ho.map(function (h) { return h.viDu || ""; }).concat(cauGap(m));
      for (var i = 0; i < c.length; i++) { var v = String(c[i]).match(/\[\[([\s\S]+?)\]\]/); if (v) return v[1]; }
    }
    return vietHien(m);
  }
  function soChuCai(s) { return String(s || "").replace(/[^A-Za-z]/g, "").length; }
  function mauChuDau(s) { var dau = true; return String(s || "").split("").map(function (c) { if (!/[A-Za-z]/.test(c)) return c === " " ? "  " : c; if (dau) { dau = false; return c; } return "_"; }).join(" "); }

  function goi(ham, ts) {
    return fetch(CAU_HINH.supabase + "/rest/v1/rpc/" + ham, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: CAU_HINH.khoaCongKhai }, body: JSON.stringify(ts)
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok) { var e = new Error(d && d.message ? d.message : "Chưa kết nối được."); e.mayChu = true; throw e; }
        return d;
      });
    });
  }

  // ===== âm thanh: mp3 soạn sẵn; chưa có thì giọng có sẵn của trình duyệt (ghi "giọng đọc AI") =====
  var amDang = null;
  function amTep(muc, k) {
    var am = (muc && muc.am) || {}, f = null;
    if (k === "tu") f = am.tu; else if (k === "tuCham") f = am.tuCham || null; else if (k === "gap") f = am.gap;
    else if (k.indexOf("hoTu:") === 0) f = (am.hoTu || [])[+k.slice(5)];
    else if (k.indexOf("cumTu:") === 0) f = (am.cumTu || [])[+k.slice(6)];
    else if (k.indexOf("bt:") === 0) f = (am.baiTap || {})[k.slice(3)];
    return f ? "am/tuan-" + pad(muc._tuan) + "/" + f : null;
  }
  function chuDoc(muc, k) {
    if (!muc) return "";
    if (k === "tu" || k === "tuCham") return tuViet(muc).replace(/\s*\/\s*/g, ", ");
    if (k === "gap") return bo((muc.gap.cau || []).join(" "));
    if (k === "gapCau") return bo(cauGap(muc) || muc.tu);
    if (k.indexOf("hoTu:") === 0) return bo((muc.hoTu[+k.slice(5)] || {}).viDu);
    if (k.indexOf("cumTu:") === 0) return bo((muc.cumTu[+k.slice(6)] || {}).viDu);
    if (k.indexOf("loi:") === 0) return bo((muc.loiHayGap[+k.slice(4)] || {}).viDu);
    if (k.indexOf("vd:") === 0) return k.slice(3);
    if (k.indexOf("bt:") === 0) {   // câu bài tập đọc trọn, có cả đáp án: chỉ cho nghe sau khi bạn đã trả lời
      var b = baiTap(muc, k.slice(3)); if (!b) return muc.tu;
      var dien = b.phuongAn && b.phuongAn.length && b.dang !== "y-nghia" ? b.phuongAn[b.dung] : [].concat(b.dapAn || [])[0] || "";
      return bo(String(b.cau || "").replace(/_{2,}/, dien));
    }
    return muc.tu;
  }
  function noi(chu, muc, cham) {
    if (!("speechSynthesis" in window) || !chu) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(chu), lang = { "Anh": "en-GB", "Úc": "en-AU", "Mỹ": "en-US" }[muc && muc._giong] || "en-GB";
    u.lang = lang; var vs = speechSynthesis.getVoices();
    var v = vs.filter(function (x) { return x.lang.replace("_", "-") === lang; })[0] || vs.filter(function (x) { return /^en/i.test(x.lang); })[0];
    if (v) u.voice = v; u.rate = cham ? 0.7 : 0.92; speechSynthesis.speak(u);
  }
  function phat(muc, k, cham) {
    if (amDang) { try { amDang.pause(); } catch (e) {} amDang = null; }
    var tep = cham && k === "tu" && amTep(muc, "tuCham") ? amTep(muc, "tuCham") : amTep(muc, k), chu = chuDoc(muc, k);
    if (tep) {
      var a = new Audio(tep); if (cham && !(k === "tu" && amTep(muc, "tuCham"))) a.playbackRate = 0.75;
      amDang = a; a.play().catch(function () { noi(chu, muc, cham); }); return;
    }
    noi(chu, muc, cham);
  }
  function nutNghe(tu, k, nhan, cham, nho) {
    return '<button type="button" class="nghe' + (nho ? " nho-nut" : "") + '" data-h="nghe" data-tu="' + esc(tu) + '" data-k="' + esc(k) + '"' + (cham ? ' data-cham="1"' : "") +
      ' aria-label="' + esc(nhan || "Nghe") + '">' + LOA + (nho ? "" : " " + esc(nhan || "Nghe")) + "</button>";
  }
  var AI = '<span class="ai">giọng đọc AI</span>';

  // ===== lưu trên máy và gửi =====
  function khoaHop() { return "tv-hop-" + S.ma; }
  var henGui = null, dangGui = false;
  function luuHop() { if (S.khach) return; ghi(khoaHop(), hop); clearTimeout(henGui); henGui = setTimeout(gui, 600); }
  function conCho() { return hop.luot.length || Object.keys(hop.tu).length || hop.buoi || hop.cau.length || hop.doc.length; }
  function gui() {
    if (S.khach || dangGui || !conCho()) return Promise.resolve();
    dangGui = true;
    var luot = hop.luot.slice(0, 300), chup = {}, tu = [], v = hop.buoiV, buoi = hop.buoi;
    Object.keys(hop.tu).forEach(function (id) { chup[id] = hop.tu[id]; var s = hop.tu[id]; tu.push({ id: id, bac: s.bac, hen: s.hen, kc: s.kc, ct: s.ct }); });
    var p = (luot.length || tu.length || buoi) ? goi("tv_ghi", { p_ma: S.ma, p_luot: luot, p_tu: tu, p_buoi: buoi, p_ngay: S.ngay }) : Promise.resolve();
    return p.then(function () {
      hop.luot.splice(0, luot.length);
      Object.keys(chup).forEach(function (id) { if (hop.tu[id] === chup[id]) delete hop.tu[id]; });
      if (hop.buoiV === v) hop.buoi = null;
      var cau = hop.cau.slice();
      return cau.reduce(function (pr, c) { return pr.then(function () { return goi("tv_gui_cau", { p_ma: S.ma, p_cau: c }).then(function () {
        hop.cau = hop.cau.filter(function (x) { return x.id !== c.id; }); }); }); }, Promise.resolve());
    }).then(function () {
      if (!hop.doc.length) return;
      var ids = hop.doc.slice();
      return goi("tv_doc_thu", { p_ma: S.ma, p_ids: ids }).then(function () { hop.doc = hop.doc.filter(function (x) { return ids.indexOf(x) < 0; }); });
    }).then(function () { S.matMang = false; }, function (e) { S.matMang = !e.mayChu; if (e.mayChu && window.console) console.warn(e.message); })
      .then(function () { dangGui = false; ghi(khoaHop(), hop); veThanh(); if (conCho()) { clearTimeout(henGui); henGui = setTimeout(gui, 15000); } });
  }
  addEventListener("online", function () { gui(); });
  addEventListener("pagehide", function () { if (!S.khach) ghi(khoaHop(), hop); });

  function luuBuoi() {
    if (!S.buoi) return;
    ghi("tv-buoi-" + (S.khach ? "khach" : S.ma) + "-" + S.ngay, S.buoi);
    if (!S.khach) { hop.buoi = S.buoi; hop.buoiV++; luuHop(); }
  }

  // Ghi một lượt trả lời; capNhat: false khi chỉ là lần viết lại (không đổi lịch)
  function ghiLuot(o) {
    var cu = S.ds[o.tu] || null, truoc = cu ? cu.bac : 1, st = cu;
    if (o.capNhat !== false) { st = L.capNhat(cu || L.moi(o.tu), o, S.ngay); st.id = o.tu; S.ds[o.tu] = st; }
    if (st && st.bac > truoc && S.buoi) S.buoi.len[o.tu] = st.bac;
    if (S.khach) return st;
    hop.luot.push({ id: uuid(), tu: o.tu, baiTap: o.baiTap || null, dang: o.dang, buoc: o.buoc, dung: o.dung == null ? null : !!o.dung,
      ganDung: !!o.ganDung, chac: o.chac || null, traLoi: String(o.traLoi == null ? "" : o.traLoi).slice(0, 400),
      giay: Math.min(3600, Math.round((Date.now() - (S.m.t0 || Date.now())) / 1000)), ngay: S.ngay, luc: new Date().toISOString(),
      bacTruoc: truoc, bacSau: st ? st.bac : truoc, kcSau: st ? st.kc : null, henSau: st ? st.hen : null });
    if (st) hop.tu[o.tu] = st;
    luuHop();
    return st;
  }

  // ===== dữ liệu từ =====
  function taiTuan(n) {
    if (S.tuanDl[n]) return Promise.resolve(S.tuanDl[n]);
    var url = "du-lieu/tuan-" + pad(n) + ".json";
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("thiếu"); return r.json(); })
      .then(function (d) { ghi("tv-tuan-" + n, d); return d; }, function () { return doc("tv-tuan-" + n); })
      .then(function (d) {
        if (!d) return null;
        (d.muc || []).forEach(function (m, i) { m._tuan = d.tuan; m._i = i; m._giong = d.giong; S.muc[m.id] = m; });
        S.tuanDl[n] = d; return d;
      });
  }
  function cauGap(m) { var c = (m.gap.cau || []).filter(function (x) { return /\[\[/.test(x); })[0]; return c || ""; }
  function baiTap(m, id) { return (m.baiTap || []).filter(function (b) { return b.id === id; })[0] || null; }

  function tuMoi(n) {
    if (!n) return [];
    var w = L.thu(S.ngay), cur = S.tuan.tuan || (S.khach || S.xemTruoc ? 1 : 0), ds = [];
    if (S.tuan.nghiTet) return [];
    Object.keys(S.tuanDl).map(Number).sort(function (a, b) { return a - b; }).forEach(function (t) {
      if (t > cur) return;
      S.tuanDl[t].muc.forEach(function (m) {
        if (S.ds[m.id]) return;
        if (t === cur && !S.khach && (m.ngay || 1) > (w === 0 ? 7 : w)) return;
        if (S.khach && (t !== 1 || (m.ngay || 1) !== S.buoiKhach)) return;   // khách: đúng các từ của buổi đã chọn trong tuần 1
        ds.push(m.id);
      });
    });
    return ds.slice(0, n);
  }
  function chonChot(id) {
    var m = S.muc[id], bt = m.baiTap || [], dung = (S.ds[id] && S.ds[id].ct.daDung) || [];
    var c = bt.filter(function (b) { return b.dang === "y-nghia" && dung.indexOf(b.id) < 0; })[0] ||
      bt.filter(function (b) { return (b.dang === "dien" || b.dang === "cum") && dung.indexOf(b.id) < 0; })[0];
    return c ? c.id : null;
  }
  function chonTuCau(moi) {
    var ung = Object.keys(S.ds).filter(function (id) { var m = S.muc[id]; return m && m.deCau && m.deCau.length && S.ds[id].bac >= 3; });
    var soCau = function (id) { return (S.ds[id].ct.soCau || 0) + (S.ds[id].ct.tuDung || []).length; };
    ung.sort(function (a, b) { return (S.ds[a].bac === 3 ? 0 : 1) - (S.ds[b].bac === 3 ? 0 : 1) || soCau(a) - soCau(b); });
    if (ung.length) return ung[0];
    var m = moi.filter(function (id) { return S.muc[id].deCau && S.muc[id].deCau.length; });
    if (m.length) return m[0];
    var c = Object.keys(S.ds).filter(function (id) { return S.muc[id] && S.muc[id].deCau && S.muc[id].deCau.length; });
    c.sort(function (a, b) { return soCau(a) - soCau(b) || S.ds[b].bac - S.ds[a].bac; });   // từ bạn ít viết câu nhất
    return c[0] || null;
  }
  function keHoach(ngan) {
    var q = S.khach ? { den: [], soDen: 0, soMoi: 5 } : L.hangDoi(S.ds, S.ngay, function (id) { return S.muc[id]; }, ngan);
    var den = q.den.filter(function (id) { return S.muc[id]; });
    return { den: den, moi: tuMoi(S.khach ? 5 : q.soMoi) };
  }
  // ===== học bù từng ngày (cô Trang 19/12) =====
  // Mỗi tuần có từ của năm ngày. Ngày nào đã tới mà còn từ chưa gặp thì bạn mở lại được, kể cả thứ Bảy, Chủ nhật và sau khi về đích.
  function cacNgay(t) {
    var w = L.thu(S.ngay), cur = S.tuan.tuan || (S.xemTruoc ? 1 : 0), d = S.tuanDl[t], o = [];
    if (S.khach || !d || t > cur) return o;
    for (var k = 1; k <= 5; k++) {
      var ds = d.muc.filter(function (m) { return (m.ngay || 1) === k; });
      if (!ds.length) continue;
      o.push({ tuan: t, k: k, muc: ds, con: ds.filter(function (m) { return !S.ds[m.id]; }).map(function (m) { return m.id; }),
        mo: t < cur || !!S.tuan.nghiTet || k <= (w === 0 ? 7 : w), nay: t === cur && !S.tuan.nghiTet && k === w });
    }
    return o;
  }
  function cacTuan() { return Object.keys(S.tuanDl).map(Number).sort(function (a, b) { return b - a; }); }
  function dangDo() { return S.buoi && S.buoi.ngay === S.ngay && !S.buoi.xong && S.buoi.buoc > 0 ? S.buoi : null; }
  // Ngày nên học tiếp: tuần này trước, rồi tuần trước đó
  function ngayConLai() {
    return cacTuan().reduce(function (a, t) { return a.concat(cacNgay(t).filter(function (n) { return n.mo && n.con.length; })); }, []);
  }
  function tenNgay(n) { return hoa(THU[n.k]) + (n.tuan === S.tuan.tuan ? "" : " tuần " + n.tuan); }
  function nutNgay(n, phu, enter) {
    return '<button type="button" class="nut' + (phu ? " phu" : "") + '" data-h="hoc-ngay" data-tuan="' + n.tuan + '" data-k="' + n.k + '"' + (enter ? " data-enter" : "") + ">Học " + n.con.length + " từ " + esc(tenNgay(n)) + "</button>";
  }
  function nutHangNgay(n, do_, gap) {
    if (do_) return '<button type="button" class="nut phu nho-lai" data-h="tiep-buoi">Đi tiếp</button>';
    return n.con.length && n.mo ? '<button type="button" class="nut phu nho-lai" data-h="hoc-ngay" data-tuan="' + n.tuan + '" data-k="' + n.k + '" aria-label="Học ' + n.con.length + " từ " + esc(tenNgay(n)) + '">' + (gap ? "Học tiếp" : "Học") + "</button>" : "";
  }
  // Một ngày là một dòng; bấm vào tên ngày thì mở ra các từ để xem lại. Từ chưa gặp chỉ hiện chữ, không hiện nghĩa.
  function hangNgay(n) {
    var b = dangDo(), do_ = b && b.bu && b.bu.tuan === n.tuan && b.bu.k === n.k, gap = n.muc.length - n.con.length;
    var tt = do_ ? "Đang học dở" : !n.con.length ? "Đã học đủ " + n.muc.length + " từ" : !n.mo ? "Mở " + (ngayLich(n.tuan, n.k) || "vào " + THU[n.k]) : gap ? "Đã gặp " + gap + " trên " + n.muc.length + " từ" : n.nay ? "Từ của hôm nay" : "Chưa học";
    var dau = '<b class="ten-ngay">' + hoa(THU[n.k]) + '</b> <span class="tt">' + tt + "</span>";
    var tu = n.muc.map(function (m) {
      var co = !!S.ds[m.id];
      return '<li><div><b lang="en">' + esc(m.tu) + "</b>" + (co ? '<div class="nho">' + esc(m.nghia) + "</div>" : "") + "</div>" + (co ? nutNghe(m.id, "tu", "Nghe " + m.tu, false, true) : "") + "</li>";
    }).join("");
    return '<li class="ngay-tu' + (!n.con.length ? " du" : !n.mo ? " chua-mo" : "") + '">' +
      (n.mo ? '<details class="mo-ngay"><summary>' + dau + "</summary><ul class=\"tu-ngay\">" + tu + "</ul></details>" : '<div class="mo-ngay">' + dau + "</div>") + nutHangNgay(n, do_, gap) + "</li>";
  }
  // Thanh 18 tuần đứng dọc sát mép trái, cùng kiểu thanh tuần ở trang Bài của bạn (cô Trang 19/12). Chọn tuần nào thì thẻ tuần đó hiện bên phải.
  var TUAN_CUOI = 18;
  function ngayLich(t, k) {
    var w = ((window.LICH_KHUNG && window.LICH_KHUNG.tuan) || []).filter(function (x) { return x.tuan === t; })[0]; if (!w) return "";
    var d = new Date(w.thuHai + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + k - 1);
    return ("0" + d.getUTCDate()).slice(-2) + "/" + ("0" + (d.getUTCMonth() + 1)).slice(-2);
  }
  function ngayMoTuan(t) { var d = ngayLich(t, 1); return d ? "thứ Hai " + d : ""; }
  function tuanNay() { return S.tuan.tuan || (S.xemTruoc ? 1 : 0); }
  function soTu(t) { var o = { tong: 0, con: 0 }; cacNgay(t).forEach(function (n) { o.tong += n.muc.length; o.con += n.con.length; }); return o; }
  function tuanXem() { return S.xemTuan && S.xemTuan < tuanNay() && soTu(S.xemTuan).tong ? S.xemTuan : Math.min(tuanNay(), TUAN_CUOI); }
  function chuTuan(t) {
    var o = soTu(t);
    return t > tuanNay() ? (ngayMoTuan(t) ? "Mở " + ngayMoTuan(t) : "Sắp mở") : !o.tong ? (t === tuanNay() ? "Từ của tuần này đang được chuẩn bị" : "Tuần này không có từ")
      : !o.con ? "Đã học đủ " + o.tong + " từ" : t === tuanNay() ? "Đã gặp " + (o.tong - o.con) + " trên " + o.tong + " từ" : "Còn " + o.con + " từ chưa gặp";
  }
  function thanhTuan() {
    var cur = tuanNay(), xem = tuanXem(), s = "";
    if (!cur) return "";
    for (var t = 1; t <= TUAN_CUOI; t++) {
      var o = soTu(t), chu = "Tuần " + t + (t === cur ? ", tuần này" : "") + ": " + chuTuan(t), du = o.tong && !o.con;
      var lop = "ray-tuan" + (t === cur ? " nay" : "") + (t === xem ? " dang-xem" : "") + (du ? " du" : "");
      s += "<li>" + (t <= cur && (o.tong || t === cur)
        ? '<button type="button" class="' + lop + '" data-h="xem-tuan" data-t="' + t + '" style="--p:' + (o.tong ? ((o.tong - o.con) / o.tong).toFixed(3) : 0) + '" aria-label="' + esc(chu) + '" title="' + esc(chu) + '"' + (t === xem ? ' aria-current="true"' : "") + "><span>" + t + "</span></button>"
        : '<span class="ray-tuan khoa" role="img" aria-label="' + esc(chu) + '" title="' + esc(chu) + '"><span>' + t + "</span></span>") +
        (t === cur ? '<span class="ray-o-day">Bạn ở đây</span>' : "") + "</li>";
    }
    return '<nav class="ray" id="ray" aria-label="Đường từ vựng 18 tuần"><p class="ray-dau" aria-hidden="true">Tuần</p><ol>' + s + "</ol></nav>";
  }
  function theCacNgay() {
    var t = tuanXem(), cur = tuanNay(); if (!cur) return "";
    var ds = cacNgay(t), o = soTu(t);
    return '<div class="the the-ngay" id="cac-ngay" data-tuan-xem="' + t + '"><h2 tabindex="-1">Tuần ' + t + (t === cur ? " · tuần này" : "") + '</h2><div class="tt-tuan' + (o.tong && !o.con ? " du" : "") + '">' + chuTuan(t) + "</div>" +
      (ds.length ? '<ul class="cac-ngay">' + ds.map(hangNgay).join("") + "</ul>" : "") +
      (t < cur ? '<button type="button" class="nut phu nho-lai ve-tuan-nay" data-h="xem-tuan" data-t="' + cur + '">Về tuần này</button>'
        : t < TUAN_CUOI ? '<div class="nho tuan-ke">Tuần ' + (t + 1) + ": " + chuTuan(t + 1).replace(/^./, function (c) { return c.toLowerCase(); }) + "</div>" : "") + "</div>";
  }
  // Đổi sang buổi khác trong cùng một ngày: buổi đang dở được cất trong "cho" và mở lại sau; "lan" để máy khác biết bản nào mới nhất
  function moBuoi(b, cu) {
    b.lan = (cu && cu.lan || 0) + 1; b.cho = (cu && cu.cho || []).slice(); b.daThuong = !!(cu && (cu.daThuong || !cu.bu && cu.xong));
    if (cu && !cu.xong && cu.buoc > 0) { var c = Object.assign({}, cu); delete c.cho; b.cho.push(c); }
    S.buoi = b; luuBuoi();
  }
  function buoiCho() { var c = S.buoi && S.buoi.ngay === S.ngay && S.buoi.cho || []; return c[c.length - 1] || null; }

  function taoBuoi(ngan, bu) {
    var kh = bu ? { den: [], moi: bu.con.slice() } : keHoach(ngan), man = [], cu = S.buoi && S.buoi.ngay === S.ngay ? S.buoi : null;
    if (!bu) S.thu.forEach(function (t) { man.push({ l: "thu", id: t.id }); });
    kh.den.forEach(function (id) { var p = L.chonBai(S.ds[id], S.muc[id]); man.push({ l: "on", tu: id, bt: p.baiTap ? p.baiTap.id : null, dang: p.dang, nac: p.nac || null }); });
    kh.moi.forEach(function (id) { man.push({ l: "moi", tu: id }); man.push({ l: "moi-xong", tu: id }); });
    kh.moi.forEach(function (id) { man.push({ l: "chinh-ta", tu: id, nac: "9a", moi: true }); });
    if (!ngan) { var c = chonTuCau(kh.moi); if (c) man.push({ l: "cau", tu: c }); }
    kh.moi.forEach(function (id) { var b = chonChot(id); if (b) man.push({ l: "chot", tu: id, bt: b }); });
    man.push({ l: "xong" });
    moBuoi({ v: 1, ngay: S.ngay, ngan: !!ngan, bu: bu ? { tuan: bu.tuan, k: bu.k } : null, man: man, buoc: 0, len: {}, moi: kh.moi, soOn: kh.den.length, batDau: Date.now(),
      giay: 0, xong: false, lai: {}, kq: {}, cauGui: 0, nhacNghi: false }, cu);
  }

  // Khách học thử: năm buổi của tuần 1, chọn buổi nào cũng được (Phòng trải nghiệm, QĐ-081, 12/12)
  function chonBuoiKhach() {
    var s = '<div class="nho" style="margin-top:14px"><b>Năm buổi của tuần 1:</b></div><div class="hang-nut" style="margin-top:6px">';
    for (var k = 1; k <= 5; k++) s += '<a class="nut' + (k === S.buoiKhach ? "" : " phu") + '" style="min-width:48px" href="?khach=1&amp;buoi=' + k + '"' + (k === S.buoiKhach ? ' aria-current="page"' : "") + ">Buổi " + k + "</a>";
    return s + "</div>";
  }

  // ===== khung trang =====
  function veThanh() {
    if (!S.trongBuoi) { THANH.hidden = true; TCC.hidden = false; return; }
    TCC.hidden = true; THANH.hidden = false;
    var cho = !S.khach && (S.matMang || conCho() && !navigator.onLine);
    THANH.innerHTML = '<button type="button" class="ve" data-h="ve" aria-label="Về màn Hôm nay (kết quả đã được giữ)">' + X_SVG + "</button><b>Từ vựng</b>" +
      '<span class="nho">' + (S.khach ? "Học thử · buổi " + S.buoiKhach + " tuần 1" : "Tuần " + (S.tuan.tuan || 1) + " · " + nhanNgay(S.ngay)) + "</span>" +
      '<div class="tro"><span class="cham' + (cho ? " cho" : "") + '"></span> ' + (S.khach ? "Bài học thử không được lưu" : cho ? "Đang chờ mạng, kết quả vẫn được giữ" : "Học được cả khi mất mạng") + "</div>";
  }
  function tien() {
    var man = S.buoi.man, n = 0, nay = 0;
    man.forEach(function (x, i) { if (x.l === "moi-xong" || x.l === "xong") return; if (i < S.buoi.buoc) nay++; n++; });
    var s = '<div class="tien" aria-label="Còn ' + (n - nay) + ' chặng nữa là về đích">';
    for (var i = 0; i < n; i++) s += '<i class="' + (i < nay ? "xong" : i === nay ? "nay" : "") + '"></i>';
    return s + "</div>";
  }
  function loiKien(chu, anh, rong) { return '<div class="loi-kien"><img src="' + (anh || KIEN) + '" alt="Kiên" style="width:' + (rong || 110) + 'px"><div class="bong" style="font-size:16px"><span class="ten-nv">Kiên</span>' + chu + "</div></div>"; }
  function loiOng(chu, rong) { return '<div class="loi-ong"><img src="' + ONG + '" alt="Ong Vàng" style="width:' + (rong || 64) + 'px"><div class="bong ong" style="font-size:16px"><span class="ten-nv">Ong Vàng</span>' + chu + "</div></div>"; }
  function vd(tuId, tu, loai, cau, k) { return '<div class="vd"><div class="vd-tu"><b>' + esc(tu) + "</b><em>" + esc(loai) + '</em></div><div class="vd-cau"><span>' + danh(cau) + "</span>" + nutNghe(tuId, k, "Nghe câu ví dụ", false, true) + "</div></div>"; }
  function theTu(m, day) {
    var hang = [];
    (m.cumTu || []).forEach(function (c, i) { hang.push(vd(m.id, c.cum, c.nghia, c.viDu, "cumTu:" + i)); });
    (m.hoTu || []).forEach(function (h, i) { hang.push(vd(m.id, h.tu, h.loai + " · " + h.nghia, h.viDu, "hoTu:" + i)); });
    var s = '<div class="the" style="margin-top:14px"><h3 style="margin:0 0 2px">Thẻ từ · ' + esc(m.tu) + '</h3><div class="nho">' + esc(m.nghia) + " · " + esc(m.ipa || "") +
      (m.gap && m.gap.vietThem ? " · " + esc((m.gap.bai || "").split("·")[0].trim()) : " · câu ví dụ trong " + esc((m.gap && m.gap.bai || "").split("·")[0].trim() || "bài vừa học")) + "</div>" + (day ? hang.join("") : hang.slice(0, 3).join(""));
    if (day && m.mauDiKem && m.mauDiKem.length) s += '<div class="nho" style="margin-top:8px">Mẫu đi kèm: <b>' + m.mauDiKem.map(esc).join(" · ") + "</b></div>";
    if (hang.length > 3) s += '<button type="button" class="nut phu mo-the" data-h="mo-the">' + (day ? "Thu gọn thẻ" : "Xem cả thẻ") + "</button>";
    return s + AI + "</div>";
  }
  function phim(chu) { return '<div class="phim">' + chu + "</div>"; }

  // ===== màn Hôm nay =====
  function manHomNay() {
    var w = L.thu(S.ngay), b = S.buoi && S.buoi.ngay === S.ngay ? S.buoi : null;
    if (S.loiMa) return '<div class="khung"><div class="the" style="max-width:640px;margin:20px auto">' + loiKien(esc(S.loiMa), H + "kien-chao.webp", 120) +
      '<div class="hang-nut"><a class="nut" href="/phong-hoc/">Về Phòng học</a><a class="nut phu" href="?khach=1">Thử bài mẫu</a></div></div></div>';
    var trai = "", phai = "", ten = S.khach || !S.ten ? "bạn" : /^(cô|thầy) /i.test(S.ten) ? esc(S.ten) : "bạn " + esc(S.ten);
    var chuaMo = !S.khach && !S.xemTruoc && !(S.tuan.tuan > 0);
    var conNgay = chuaMo ? [] : ngayConLai();
    if (chuaMo) {
      trai = loiKien("Chào " + ten + "! Chuyến thám hiểm từ vựng đầu tiên mở vào <b>thứ Hai 14/12</b>. Mỗi ngày mình cùng khám phá 5 người bạn chữ mới nhé!", H + "kien-chao.webp", 150) +
        '<div class="the" style="margin-top:20px"><h2>Trong lúc chờ</h2><div class="nho">Bạn thử một bài mẫu ngắn để làm quen: đoán nghĩa trong câu, nghe, viết đúng chữ, viết câu của bạn. Bài mẫu không ghi vào sổ từ.</div>' +
        '<div class="hang-nut"><a class="nut" href="?khach=1" data-enter>Thử bài mẫu</a><a class="nut phu" href="/phong-hoc/">Về Phòng học</a></div></div>';
    } else if (w === 0 && !S.khach && !S.xemTruoc && !b) {
      trai = loiKien(conNgay.length ? "Chào " + ten + "! Chủ nhật không có từ mới. Những ngày bạn chưa học vẫn mở ở ngay dưới đây, bạn chọn một ngày để mình cùng học nhé!"
        : "Chủ nhật nghỉ cho khoẻ nhé, " + ten + "! Bạn đã gặp đủ các từ tới hôm nay rồi. Thứ Hai mình lại cùng nhau thám hiểm.", H + "kien-chao.webp", 150);
    } else if (b && b.xong) {
      var cho = buoiCho(), conOn = b.daThuong || !b.bu || w === 0 ? 0 : keHoach(false).den.length;
      trai = loiKien(cho ? "Về đích rồi! Bạn còn một bài đang học dở, mình đi tiếp nhé." : conNgay.length ? "Về đích rồi! Nếu còn sức, bạn chọn thêm một ngày chưa học ở dưới đây nhé. Muốn nghỉ thì hôm khác mình học tiếp." : "Về đích rồi! Bạn đã học trọn bài hôm nay. Hẹn gặp lại bạn nhé!", H + "kien-khen-340.webp", 150) +
        '<div class="the" style="margin-top:20px"><h2>Hẹn gặp lại các bạn chữ</h2>' + henGap() +
        '<div class="hang-nut">' + (cho ? '<button type="button" class="nut" data-h="mo-cho" data-enter>Đi tiếp bài đang dở</button>' : conOn ? '<button type="button" class="nut" data-h="bat-dau" data-enter>Chào lại ' + conOn + " người bạn chữ</button>" : "") +
        '<a class="nut' + (cho || conOn ? " phu" : "") + '" href="/phong-hoc/">Về Phòng học</a>' + (S.xemTruoc ? '<button type="button" class="nut phu" data-h="lam-lai">Làm lại buổi này (bản xem trước)</button>' : "") + "</div></div>";
    } else if (b && b.buoc > 0) {
      trai = loiKien("Mừng bạn quay lại! Mình đi tiếp chặng còn lại nhé.", H + "kien-chao.webp", 150) +
        '<div class="the" style="margin-top:20px"><h2>' + (b.bu ? "Từ của " + esc(tenNgay(b.bu)).replace(/^T/, "t") : "Chuyến thám hiểm hôm nay") + "</h2>" + tien() +
        '<div class="hang-nut"><button type="button" class="nut" data-h="tiep-buoi" data-enter>Đi tiếp</button></div>' + phim("<kbd>Enter</kbd> để đi tiếp") + "</div>";
    } else {
      var kh = keHoach(false), soThu = S.thu.length, moiTen = kh.moi.map(function (id) { return S.muc[id].tu; });
      var nguon = {}; kh.moi.forEach(function (id) { var n = S.muc[id].nguonTen || ""; if (n) nguon[n] = 1; });
      var chao = S.khach ? "Chào bạn! Tuần 1 có 5 buổi từ vựng, mở trọn cho bạn học thử. Đây là <b>buổi " + S.buoiKhach + "</b>: mình cùng khám phá " + moiTen.length + " từ mới nhé!"
        : moiTen.length ? "Chào " + ten + "! Hôm nay mình cùng khám phá <b>" + moiTen.length + " từ mới</b>" + (S.tuanDl[S.tuan.tuan] ? " về " + esc(S.tuanDl[S.tuan.tuan].chuDe) : "") +
          (kh.den.length ? ", và chào lại <b>" + kh.den.length + " người bạn chữ</b> cũ nhé!" : " nhé!")
        : "Chào " + ten + "! Hôm nay mình cùng chào lại <b>" + kh.den.length + " người bạn chữ</b> cũ" + (conNgay.length ? " nhé! Ngày nào trong tuần chưa học, bạn chọn ở ngay dưới đây." : " nhé!");
      if (!S.khach && !kh.moi.length && !kh.den.length && !soThu) chao = "Chào " + ten + (conNgay.length ? "! Hôm nay chưa có bạn chữ nào đến hẹn. Bạn chọn một ngày chưa học ở dưới đây để mình cùng học nhé!" : "! Hôm nay chưa có bạn chữ nào đến hẹn. Bạn nghỉ ngơi thật vui nhé!");
      var buoc = "";
      if (soThu) buoc += '<div class="buoc thu"><span class="so">' + THU_SVG + '</span><div><b>Thư của cô Nguyên</b><div class="nho">cô đã đọc câu “' + esc((S.muc[S.thu[0].tuId] || { tu: S.thu[0].tuId }).tu) + '” của bạn rồi đấy! Mở thư, rồi viết lại câu nếu cần</div></div></div>';
      var so = 1;
      if (kh.den.length) buoc += '<div class="buoc"><span class="so">' + (so++) + '</span><div><b>Chào lại ' + kh.den.length + ' người bạn chữ</b><div class="nho">' + esc(kh.den.slice(0, 3).map(function (id) { return S.muc[id].tu; }).join(", ")) + (kh.den.length > 3 ? "…" : "") + ": mỗi bạn chữ hiện ra trong một câu mới toanh</div></div></div>";
      if (kh.moi.length) {
        buoc += '<div class="buoc"><span class="so">' + (so++) + '</span><div><b>Khám phá ' + kh.moi.length + ' từ mới</b><div class="nho">' + esc(moiTen.join(", ")) + (Object.keys(nguon).length ? " · từ " + esc(Object.keys(nguon).map(function (n) { return n.split("·")[0].trim(); }).slice(0, 2).join(", ")) : "") + "</div></div></div>";
        buoc += '<div class="buoc"><span class="so">' + (so++) + '</span><div><b>Viết đúng chữ</b><div class="nho">nghe rồi viết lại ' + kh.moi.length + " từ vừa khám phá</div></div></div>";
      }
      buoc += '<div class="buoc"><span class="so">' + (so++) + '</span><div><b>Câu của riêng bạn</b><div class="nho">' + (S.khach ? "viết một câu, Ong Vàng kiểm tra nhanh" : "tự tra thẻ từ, rồi gửi cô Nguyên đọc") + "</div></div></div>";
      var coViec = kh.moi.length || kh.den.length || soThu;
      var phut = Math.max(5, Math.round(kh.den.length * 0.5 + kh.moi.length * 2.6 + soThu * 2 + 3));
      trai = loiKien(chao, H + "kien-chao.webp", 150) + (coViec ? '<div class="the" style="margin-top:20px"><h2>' + (S.khach ? "Buổi " + S.buoiKhach + " tuần 1 · khoảng " + phut + " phút" : "Chuyến thám hiểm hôm nay · khoảng " + phut + " phút") + "</h2>" + buoc +
        (S.khach ? chonBuoiKhach() : "") +
        '<div class="hang-nut"><button type="button" class="nut" data-h="bat-dau" data-enter>' + (S.khach ? "Bắt đầu buổi " + S.buoiKhach : "Bắt đầu thám hiểm") + "</button>" +
        (S.khach || phut <= 9 ? "" : '<button type="button" class="nut phu" data-h="ngan">Bài ngắn 8 phút</button>') + "</div>" +
        '<div class="nho" style="margin-top:8px"><b>Kiên khuyến khích bạn học trọn bài này nhé!</b> ' + (S.khach ? "Về đích là bạn đã biết một buổi học từ vựng của Trạm diễn ra thế nào. Bài học thử không được lưu." : kh.moi.length ? "Về đích là " + kh.moi.length + " người bạn chữ mới được ghi vào sổ của bạn." : "Về đích là mỗi người bạn chữ được hẹn ngày gặp lại.") + "</div>" +
        phim("<kbd>Enter</kbd> để bắt đầu") + "</div>" : "");
    }
    // cột phải: Ong Vàng, sổ từ
    var den = S.khach ? 0 : keHoach(false).den.length;
    phai = loiOng(S.khach ? "Ong Vàng gom sẵn các câu thật trong bài học của lớp. Học thật thì kết quả được ghi vào sổ từ của bạn đấy!"
      : den ? den + " người bạn chữ đang chờ gặp lại bạn đấy! Ong Vàng gom sẵn cả rồi, mỗi bạn một câu mới toanh."
      : S.cauCho ? "Ong Vàng đã mang " + S.cauCho + " câu của bạn đến cô Nguyên. Cô đọc xong, thư của cô sẽ hiện ở đây." : "Ong Vàng nhắc bạn đúng hẹn, mỗi bạn chữ một câu mới.", 84);
    if (!S.khach) {
      var dem = [0, 0, 0, 0, 0]; Object.keys(S.ds).forEach(function (id) { dem[S.ds[id].bac]++; });
      if (!chuaMo) phai += theCacNgay();
      trai += '<div class="the so-tu"><h2>Sổ từ của bạn</h2><div class="dong"><span>Đã gặp</span><b>' + (dem[1] + dem[2] + dem[3] + dem[4]) + " từ</b></div>" +
        '<div class="dong"><span>Hiểu khi đọc</span><b>' + (dem[2] + dem[3] + dem[4]) + ' từ</b></div><div class="dong"><span>Chọn đúng giữa các từ gần nhau</span><b>' + (dem[3] + dem[4]) +
        ' từ</b></div><div class="dong"><span>Tự dùng được trong câu của mình</span><b>' + dem[4] + " từ</b></div></div>";
    } else {
      phai += '<div class="the" style="margin-top:16px"><h2>Học thật cùng lớp</h2><div class="nho">Bạn học sinh của lớp vào từ Phòng học: Kiên nhớ từng người bạn chữ của bạn, hẹn đúng ngày gặp lại, và cô Nguyên đọc câu bạn tự viết.</div>' +
        '<div class="hang-nut"><a class="nut phu" href="/phong-hoc/">Vào Phòng học</a></div></div>';
    }
    // Máy lạ (không mã, không ?khach=1): học sinh mở thẳng thì biết bài chưa được lưu (S7 K4, điều phối duyệt 13/12).
    var bao = S.mayLa ? '<div class="the bao-may-la" role="note" style="margin-bottom:16px"><b>Trạm chưa nhận ra bạn trên máy này.</b> Bạn đăng nhập bằng tài khoản của bạn ở tramtuduy.org, rồi mở lại trang này nhé. Bài làm bây giờ là bài học thử, chưa được lưu.' +
      '<div class="hang-nut"><a class="nut" href="/phong-hoc/">Về Phòng học</a></div></div>' : "";
    var ray = S.khach || chuaMo ? "" : thanhTuan(), than = '<div class="khung">' + bao + '<div class="luoi2"><div>' + trai + "</div><div>" + phai + "</div></div></div>";
    return ray ? '<div class="co-ray">' + ray + than + "</div>" : than;
  }
  function henGap() {
    var nhom = {};
    Object.keys(S.ds).forEach(function (id) { var s = S.ds[id]; if (s.hen && s.hen > S.ngay && S.muc[id]) (nhom[s.hen] = nhom[s.hen] || []).push(S.muc[id].tu); });
    var ngay = Object.keys(nhom).sort().slice(0, 3);
    if (!ngay.length) return '<div class="nho">Ong Vàng sẽ nhắc bạn khi đến hẹn.</div>';
    return '<div class="hen">' + ngay.map(function (d) {
      var ten = d === L.congHoc(S.ngay, 1) ? hoa(THU[L.thu(d)]) : hoa(THU[L.thu(d)]) + " " + d.slice(8, 10) + "/" + d.slice(5, 7);
      return "<div><b>" + ten + "</b>" + esc(nhom[d].slice(0, 6).join(", ")) + (nhom[d].length > 6 ? "…" : "") + "</div>";
    }).join("") + "</div>";
  }

  // ===== các màn trong buổi =====
  function manHien() { return S.buoi.man[S.buoi.buoc] || { l: "xong" }; }
  function diTiep() {
    S.buoi.giay += Math.min(300, Math.round((Date.now() - (S.m.t0 || Date.now())) / 1000));
    S.buoi.buoc++; S.m = { t0: Date.now() };
    if (manHien().l === "xong") { S.buoi.xong = true; ghiNgayXong(); }
    luuBuoi(); hien(true);
  }
  function ghiNgayXong() {        // Phòng học đọc để đổ mật vào ô Từ vựng (cùng trang tramtuduy.org)
    if (S.khach) return;
    var k = "tv-ngay-xong-" + S.ma, ds = doc(k) || [];
    if (ds.indexOf(S.ngay) < 0) ds.push(S.ngay);
    ghi(k, ds.slice(-14));
  }
  function chenLai(tu) {          // từ chưa đúng ở chặng gặp lại: hỏi lại một lần bằng câu khác, trước khi về đích
    if (S.buoi.lai[tu]) return; S.buoi.lai[tu] = 1;
    var p = L.chonBai(S.ds[tu], S.muc[tu]);
    if (!p.baiTap || p.dang === "dung-cau") return;
    S.buoi.man.splice(S.buoi.man.length - 1, 0, { l: "chot", tu: tu, bt: p.baiTap.id, lai: true });
  }

  function manChon(o) {          // câu chọn đáp án (đoán nghĩa, điền từ, cụm, dạng từ, chốt)
    var m = S.m, xong = m.xong, ds = o.phuongAn.map(function (p, i) {
      var lop = xong ? (i === o.dung ? "dung" : i === m.chon ? "chua-trung" : "") : i === m.chon ? "da-chon" : "";
      return '<button type="button" class="' + lop + '" data-h="chon" data-i="' + i + '"' + (xong ? " disabled" : "") + "><b>" + "ABCD".charAt(i) + "</b>" + esc(p) + "</button>";
    });
    if (o.choChuaDoan) ds.push('<button type="button" class="chua' + (m.chon === -1 ? " da-chon" : "") + '" data-h="chon" data-i="-1"' + (xong ? " disabled" : "") + '><b>?</b>Mình chưa đoán được, cho mình xem</button>');
    var ngan = o.phuongAn.every(function (p) { return p.length < 22; });
    var s = '<div class="chon' + (ngan && o.phuongAn.length === 4 ? " hai" : "") + '">' + ds.join("") + "</div>";
    if (o.hoiChac && m.chon != null && m.chon >= 0) s += '<div class="chac"><span class="nho">' + (xong ? "Lúc chọn, bạn thấy:" : "Bạn chắc đến đâu?") + "</span>" +
      [["chac", "Chắc"], ["hoi", "Hơi chắc"], ["doan", "Đoán"]].map(function (c) { return '<button type="button" class="' + (m.chac === c[0] ? "on" : "") + '" data-h="chac" data-c="' + c[0] + '"' + (xong ? " disabled" : "") + ">" + c[1] + "</button>"; }).join("") + "</div>";
    if (!xong) s += phim("Trên máy tính: <kbd>A</kbd>–<kbd>" + "ABCD".charAt(o.phuongAn.length - 1) + "</kbd> để chọn" + (o.choChuaDoan ? " · <kbd>?</kbd> nếu chưa đoán được" : "") + (o.hoiChac ? " · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> cho Chắc, Hơi chắc, Đoán" : ""));
    return s;
  }
  function phanHoi(dung, tieuDe, than, anh) {
    return '<div class="phan-hoi' + (dung ? "" : " cat") + '"><h3 class="co-av">' + (anh ? '<img class="av" src="' + anh + '" alt="">' : "") + tieuDe + "</h3><div>" + than + "</div></div>";
  }
  function ngheCau(m, bt) { return bt && bt.dang !== "dung-cau" ? '<div class="hang-nut">' + nutNghe(m.id, "bt:" + bt.id, "Nghe cả câu") + AI + "</div>" : ""; }
  function nutTiep(chu) { return '<div class="hang-nut phai"><button type="button" class="nut" data-h="tiep" data-enter>' + (chu || "Tiếp") + "</button></div>" + phim("<kbd>Enter</kbd> để đi tiếp"); }

  // Màn khám phá: đoán nghĩa trong đoạn văn thật
  function manMoi(x) {
    var m = S.muc[x.tu], g = m.gap, so = g.soCauDau || 1;
    var doan = g.cau.map(function (c, i) { return (g.soCauDau ? "<sup>" + (so + i) + "</sup>" : "") + danh(c, "tu") + " "; }).join("");
    var phai = g.hinh ? '<img class="anh" src="du-lieu/hinh/' + esc(g.hinh) + '" alt="">' : loiKien("Mẹo của mình: đọc câu đứng trước và đứng sau từ lạ. Bí mật thường nằm ngay đó!", KIEN, 130);
    return '<div class="khung">' + tien() + '<div class="luoi2"><div class="the"><div class="nho">' + esc(g.vietThem ? g.bai : m.nguonTen || g.bai) + '</div><p class="doan">' + doan + "</p>" + nutNghe(m.id, "gap", "Nghe đoạn này") + AI + "</div><div>" + phai + "</div></div>" +
      '<div class="the" style="margin-top:18px"><h2>Đoán thử nhé: ' + esc(g.hoi) + '</h2><div class="nho">Đoán chưa trúng cũng không sao: đoán trước rồi mới xem đáp án giúp bạn nhớ lâu hơn đấy.</div>' +
      manChon({ phuongAn: g.phuongAn, dung: g.dung, hoiChac: true, choChuaDoan: true }) + "</div></div>";
  }
  function viSao(s) { return String(s || "").replace(/^\s*Đoán (trúng|đúng) rồi!?\s*/i, "").replace(/^Bí mật nằm ở câu \d+\s*[:.]\s*/i, "").replace(/^./, function (c) { return c.toUpperCase(); }); }
  function manMoiXong(x) {
    var m = S.muc[x.tu], g = m.gap, kq = S.buoi.kq[x.tu] || {}, dung = kq.dung;
    var tieu = dung ? "Đoán trúng rồi!" + (g.manhMoi > 0 ? " Bí mật nằm ở câu " + g.manhMoi : "") : kq.chon === -1 ? "Mình cùng xem nhé!" : "Đoán chưa trúng cũng không sao!";
    var chon = '<div class="chon"><button type="button" class="dung" disabled><b>' + "ABC".charAt(g.dung) + "</b>" + esc(g.phuongAn[g.dung]) + "</button></div>";
    var chac = kq.chac ? '<div class="chac"><span class="nho">Lúc chọn, bạn thấy:</span><button type="button" class="on" disabled>' + { chac: "Chắc", hoi: "Hơi chắc", doan: "Đoán" }[kq.chac] + "</button></div>" : "";
    var ho = (m.hoTu || []).map(function (h, i) { return vd(m.id, h.tu, h.loai + " · " + h.nghia, h.viDu, "hoTu:" + i); }).join("");
    var cum = (m.cumTu || []).map(function (c, i) { return vd(m.id, c.cum, c.nghia, c.viDu, "cumTu:" + i); }).join("");
    var noiBai = (g.bai || "").split("·")[0].trim();
    return '<div class="khung">' + tien() + '<div class="luoi2"><div class="the"><p class="doan" style="margin:0">' + danh(cauGap(m), "tu") + "</p>" + chon + chac + "</div>" +
      '<div class="phan-hoi' + (dung ? "" : " cat") + '" style="margin-top:0"><h3>' + tieu + "</h3><div>" + esc(viSao(g.viSao)) + "</div>" +
      '<div style="margin-top:10px;font-size:22px"><b>' + esc(m.tu) + '</b><span class="ipa">' + esc(m.ipa || "") + "</span>" + (m.amTiet ? ' <span class="nho">(' + esc(m.amTiet) + ")</span>" : "") + "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0">' + nutNghe(m.id, "tu", "Nghe") + nutNghe(m.id, "tu", "Nghe chậm", true) + "</div>" +
      '<div class="nho">Tiếng Việt: <b>' + esc(m.nghia) + "</b></div>" + (m.giaiNghia ? '<div class="nho">Tiếng Anh giải nghĩa: <i>' + esc(m.giaiNghia) + "</i></div>" : "") + AI + "</div></div>" +
      (ho || cum ? '<div class="the" style="margin-top:18px"><h3 class="co-av" style="margin:0 0 6px"><img class="av" src="' + KIEN_AV + '" alt="Kiên">Họ từ và cụm từ của “' + esc(m.tu) + "”" + (noiBai && !g.vietThem ? ", gặp ngay trong bài “" + esc(noiBai) + "”" : "") + "</h3>" + (g.vietThem && g.bai ? '<div class="nho" style="margin:-2px 0 6px">' + esc(g.bai) + "</div>" : "") +
        '<div class="luoi2"><div>' + (ho ? '<div class="nho">Họ từ</div>' + ho : "") + "</div><div>" + (cum ? '<div class="nho">Cụm từ hay đi cùng</div>' + cum : "") + "</div></div></div>" : "") +
      nutTiep() + "</div>";
  }

  // Màn gặp lại: dạng theo bậc của từ
  function manOn(x, laChot) {
    var m = S.muc[x.tu], st = S.ds[x.tu], bt = x.bt ? baiTap(m, x.bt) : null, dang = bt ? bt.dang : x.dang || "chinh-ta";
    var tren = laChot ? (x.lai ? "Hỏi lại một lần · câu khác" : "Chốt · hỏi nhanh từ vừa khám phá") : "Chào lại người bạn chữ “" + esc(m.tu) + "” · trong một câu mới";
    var nhac = "";
    if (!laChot && S.buoi.giay > 1200 && !S.buoi.nhacNghi) { S.buoi.nhacNghi = true; nhac = '<div style="margin-bottom:14px">' + loiKien("Bạn đã thám hiểm hơn 20 phút rồi đấy! Duỗi tay, uống ngụm nước, rồi mình cùng về đích nhé.", KIEN, 90) + "</div>"; }
    if (dang === "chinh-ta" || !bt) return manChinhTa(x, m, nhac, tren);
    if (dang === "nho-ra" || (dang === "dang-tu" && !(bt.phuongAn && bt.phuongAn.length))) return manGo(x, m, bt, nhac, tren);
    if (dang === "dung-cau") return manDungCau(x, m, bt, nhac, tren);
    var de = { "y-nghia": "“" + esc(m.tu) + "” trong câu này nghĩa là gì?", dien: "Chọn từ hợp nhất với chỗ trống", cum: "Chọn chữ hợp với cụm từ",
      "dang-tu": "Chọn dạng đúng của từ “" + esc(bt.goc || m.tu) + "”" }[dang];
    var o = { phuongAn: bt.phuongAn, dung: bt.dung, hoiChac: !laChot };
    var s = '<div class="khung">' + tien() + nhac + '<div class="the"><div class="nho">' + tren + '</div><h2 style="margin-top:6px">' + de + '</h2><p class="doan">' + trong(bt.cau) + "</p>" + manChon(o);
    if (S.m.xong) {
      var dung = S.m.chon === bt.dung;
      s += phanHoi(dung, dung ? "Đúng rồi!" : "Chưa trúng lần này. Đáp án là " + "ABCD".charAt(bt.dung) + ": “" + esc(bt.phuongAn[bt.dung]) + "”", esc(bt.giaiThich || "")) + ngheCau(m, bt);
      s += nutTiep();
    }
    return s + "</div></div>";
  }
  function chamChon(x) {
    var cur = manHien(), m = S.muc[cur.tu];
    if (cur.l === "moi") {
      var g = m.gap, dung = S.m.chon === g.dung;
      S.buoi.kq[cur.tu] = { chon: S.m.chon, chac: S.m.chac || null, dung: dung };
      ghiLuot({ tu: cur.tu, baiTap: "gap", dang: "gap", buoc: "moi", dung: dung, chac: S.m.chac || null, traLoi: S.m.chon === -1 ? "?" : "ABC".charAt(S.m.chon) });
      diTiep(); return;
    }
    var bt = baiTap(m, cur.bt), d = S.m.chon === bt.dung, laChot = cur.l === "chot";
    S.m.xong = true;
    ghiLuot({ tu: cur.tu, baiTap: bt.id, dang: bt.dang, buoc: laChot ? (cur.lai ? "on" : "chot") : "on", dung: d, chac: S.m.chac || null, traLoi: bt.phuongAn[S.m.chon] });
    if (!d && cur.l === "on") chenLai(cur.tu);
    luuBuoi(); hien();
  }

  // Ô chữ: chữ bạn viết (chữ cần đổi màu cát) và chữ đúng (chữ đã đổi màu xanh nhạt)
  function oChu(chu, doi, lop, nho) {
    return '<div class="chu-o' + (nho ? " nho-o" : "") + '" aria-label="' + esc(chu) + '">' + chu.split("").map(function (c, i) {
      return c === " " ? '<span class="trong-o"></span>' : '<span class="' + (doi.indexOf(i) >= 0 ? lop : "") + '">' + esc(c) + "</span>";
    }).join("") + "</div>";
  }
  var O_GO = 'autocorrect="off" autocapitalize="off" spellcheck="false" autocomplete="off" enterkeyhint="done"';

  // Nhớ ra từ (12) và dạng từ gõ (6): câu mới có chỗ trống, gợi ý chữ cái đầu
  function manGo(x, m, bt, nhac, tren) {
    var g = bt.goiY || {}, dap = [].concat(bt.dapAn || []), dau = dap[0] || m.tu, sm = S.m;
    var goiY = bt.dang === "dang-tu" ? "Từ gốc: <b>" + esc(bt.goc || m.tu) + "</b>. Bạn đổi sang dạng hợp với chỗ trống." :
      "gợi ý: " + (g.chuDau ? "<b>" + esc(mauChuDau(dau)) + "</b>" : "") + (g.nghia ? " · nghĩa: " + esc(g.nghia) : "") + " · " + soChuCai(dau) + " chữ cái";
    var s = '<div class="khung">' + tien() + nhac + '<div class="luoi2"><div class="the"><div class="nho">' + tren + " · nhớ ra và viết</div>" +
      '<h2 style="margin-top:6px">' + (bt.dang === "dang-tu" ? "Viết dạng đúng của từ vào chỗ trống" : "Nhớ ra từ còn thiếu, rồi gõ cả từ") + '</h2><p class="doan">' + trong(bt.cau) + '</p><div class="nho">' + goiY + "</div>";
    s += khoiGo(dap, sm, "Gõ từ vào đây", "", ngheCau(m, bt));
    s += "</div><div>" + loiKien("Đề thi chấm hơn nửa số điểm tiếng Anh ở phần bạn tự viết ra chữ. Nhớ ra rồi viết đúng từng chữ là luyện đúng cách đấy!", KIEN, 100) + "</div></div></div>";
    return s;
  }
  // Khối gõ dùng chung (nhớ ra, viết đúng chữ): lần 1 tính vào lịch; khác một chữ thì "gần đúng", viết lại một lần
  function khoiGo(dap, sm, goiY, giaiThich, nghe) {
    var s = "";
    if (!sm.kq) {
      s += '<input class="o-go" id="o-go" ' + O_GO + ' placeholder="' + esc(goiY) + '" aria-label="Ô viết từ">';
      s += '<div class="hang-nut"><button type="button" class="nut" data-h="kiem" data-enter>Kiểm</button></div>' + phim("<kbd>Enter</kbd> để kiểm");
      return s;
    }
    var r = sm.kq, dung0 = dap[0];
    s += '<div class="nho" style="margin-top:14px">Bạn đã viết</div>' + oChu(K.chuan(sm.viet) || "…", r.dung ? [] : r.doi.filter(function (i) { return i < K.chuan(sm.viet).length; }), "can-doi");
    if (r.dung) s += phanHoi(true, "Đúng trọn từng chữ!", "Bạn viết đúng “" + esc(dung0) + "”." + (giaiThich ? " " + esc(giaiThich) : ""), ONG);
    else if (r.gan) s += phanHoi(false, "Gần đúng! Chỉ một chữ cần đổi", "Chữ cần đổi tô màu cát. Bạn so với từ đúng, nghe lại, rồi viết lại một lần nhé." + (giaiThich ? " " + esc(giaiThich) : "") + oChu(r.dich, r.doi, "da-doi", true), ONG);
    else s += phanHoi(false, "Chưa đúng lần này", "Từ cần viết là <b>" + esc(dung0) + "</b>." + (giaiThich ? " " + esc(giaiThich) : "") + oChu(dung0, [], "", true), ONG);
    if (!r.dung && sm.lai == null) {
      s += '<div class="nho" style="margin-top:14px">Viết lại một lần:</div><input class="o-go" id="o-go" ' + O_GO + ' placeholder="gõ lại từ vào đây" aria-label="Viết lại từ">' +
        '<div class="hang-nut"><button type="button" class="nut" data-h="kiem" data-enter>Kiểm</button></div>' + phim("<kbd>Enter</kbd> để kiểm");
    } else {
      if (sm.lai != null) s += sm.lai ? phanHoi(true, "Lần này đúng trọn từng chữ!", "Bạn tự sửa được rồi đấy.", ONG) : '<div class="loi-nho">Bạn đã viết lại: <b>' + esc(sm.vietLai) + "</b>. Từ đúng là <b>" + esc(dung0) + "</b>. Ong Vàng hẹn bạn gặp lại từ này sớm nhé.</div>";
      s += (nghe || "") + nutTiep();
    }
    return s;
  }
  function kiemGo() {
    var cur = manHien(), m = S.muc[cur.tu], o = document.getElementById("o-go"), v = o ? o.value : "";
    if (!K.chuan(v)) { if (o) { o.focus(); o.placeholder = "Bạn gõ từ vào đây trước nhé"; } return; }
    var bt = cur.bt ? baiTap(m, cur.bt) : null, chinhTa = !bt || cur.l === "chinh-ta", dap = chinhTa ? [boGach(tuViet(m))] : [].concat(bt.dapAn || []);
    if (chinhTa) v = boGach(v);
    if (!S.m.kq) {
      if (cur.nac === "9a" && !S.m.che) return;
      S.m.viet = v; S.m.kq = K.soChu(v, dap);
      ghiLuot({ tu: m.id, baiTap: chinhTa ? "chinh-ta-" + (cur.nac || "9c") : bt.id, dang: chinhTa ? "chinh-ta" : bt.dang, buoc: cur.moi ? "chinh-ta" : cur.l === "chot" ? "chot" : "on",
        dung: S.m.kq.dung, ganDung: S.m.kq.gan, traLoi: v });
      if (!S.m.kq.dung && cur.l === "on") chenLai(m.id);
    } else if (S.m.lai == null) {
      S.m.vietLai = v; S.m.lai = K.soChu(v, dap).dung;
      ghiLuot({ tu: m.id, baiTap: (chinhTa ? "chinh-ta" : bt.id) + ":lai", dang: chinhTa ? "chinh-ta" : bt.dang, buoc: cur.moi ? "chinh-ta" : "on", dung: S.m.lai, traLoi: v, capNhat: false });
    }
    luuBuoi(); hien();
  }

  // Viết đúng chữ (9a nhìn–nghe–che–viết–so; 9b chữ cái đầu và số ô; 9c chỉ nghe)
  function manChinhTa(x, m, nhac, tren) {
    var nac = x.nac || L.nacChinhTa(S.ds[m.id] || L.moi(m.id)), sm = S.m, cau = cauGap(m), tu = tuViet(m), mau = laMau(m) && tu !== vietHien(m) ? '<div class="nho" style="margin-top:4px">Mẫu “' + esc(m.tu) + '” · bạn viết ví dụ đọc trong bài</div>' : "";
    var coCau = cau && K.chuan((cau.match(/\[\[([\s\S]+?)\]\]/) || [])[1]) === K.chuan(tu);
    var s = '<div class="khung">' + tien() + (nhac || "") + '<div class="luoi2"><div class="the"><div class="nho">' + (x.moi ? "Viết đúng chữ · từ mới, lần gặp đầu" : (tren || "") + " · viết đúng chữ") + "</div>";
    if (nac === "9a") {
      s += '<h2 style="margin-top:4px">Nhìn, nghe, che, viết, so</h2>' + mau;
      if (!sm.che) {
        s += '<div class="tu-to" style="margin:8px 0">' + esc(tu) + '</div><div class="nho">' + esc(m.ipa || "") + (m.amTiet ? " · " + esc(m.amTiet) : "") + " · " + esc(m.nghia) + "</div>" +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + nutNghe(m.id, "tu", "Nghe từ") + nutNghe(m.id, "tu", "Nghe chậm", true) + "</div>" + AI +
          '<div class="nho" style="margin-top:12px">Nhìn kỹ từng chữ và nghe đọc. Sẵn sàng thì bấm “Che từ”, rồi bạn viết lại.</div>' +
          '<div class="hang-nut"><button type="button" class="nut" data-h="che" data-enter>Che từ, mình viết</button></div>' + phim("<kbd>Enter</kbd> để che từ");
      } else {
        s += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">' + nutNghe(m.id, "tu", "Nghe từ") + nutNghe(m.id, "tu", "Nghe chậm", true) + "</div>";
        s += khoiGo([tu], sm, "gõ từ vào đây");
      }
    } else {
      s += '<h2 style="margin-top:4px">' + (nac === "9c" ? "Chỉ nghe rồi viết" : "Nghe rồi viết lại từ còn thiếu") + "</h2>" + mau;
      if (coCau && nac === "9b") s += '<p class="doan">' + trong(cau.replace(/\[\[[\s\S]+?\]\]/, "____")) + "</p>";
      s += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + nutNghe(m.id, "tu", "Nghe từ") + nutNghe(m.id, "tu", "Nghe chậm", true) + (coCau ? nutNghe(m.id, "gapCau", "Nghe cả câu") : "") + "</div>" + AI;
      if (nac === "9b") s += '<div class="nho" style="margin-top:8px">gợi ý: ' + esc(m.tuLoai || "") + " · " + soChuCai(tu) + " chữ cái · <b>" + esc(mauChuDau(tu)) + "</b></div>";
      s += khoiGo([tu], sm, "gõ từ vào đây");
    }
    s += '</div><div><div class="the"><b>Viết đúng chữ theo từng lần gặp</b>' +
      '<div class="buoc' + (nac === "9a" ? " xong-roi" : "") + '"><span class="so">1</span><div><b>Lần đầu: nhìn, nghe, che, viết, so</b></div></div>' +
      '<div class="buoc' + (nac === "9b" ? " xong-roi" : "") + '"><span class="so">2</span><div><b>Lần 2–3: có chữ cái đầu và số ô</b></div></div>' +
      '<div class="buoc' + (nac === "9c" ? " xong-roi" : "") + '"><span class="so">3</span><div><b>Từ lần 4: chỉ nghe rồi viết</b><div class="nho">như phần nghe điền từ của đề thi</div></div></div>' +
      '<div class="nho" style="margin-top:10px">Khác một chữ là “gần đúng”: chữ cần đổi được tô màu cát, bạn viết lại một lần. Một từ chỉ tính là viết đúng khi đúng trọn từng chữ.</div>' +
      '<div class="nho" style="margin-top:8px">Ô viết đã tắt tự sửa chữ và gợi ý chữ, để chữ là của bạn.<span class="chi-cham"> Trên iPad, viết bằng bút Apple Pencil vào ô cũng được.</span></div></div></div></div></div>';
    return s;
  }

  // Dựng câu từ chữ gợi ý (13)
  function manDungCau(x, m, bt, nhac, tren) {
    var sm = S.m, s = '<div class="khung">' + tien() + nhac + '<div class="luoi2"><div class="the"><div class="nho">' + tren + " · dựng câu từ chữ gợi ý</div>" +
      '<h2 style="margin-top:4px">Dùng các chữ gợi ý để viết một câu hoàn chỉnh. Bạn được đổi dạng từ và thêm chữ còn thiếu.</h2>' +
      '<div class="goi-y">' + bt.goiY.map(function (g) { return "<span>" + esc(g) + "</span>"; }).join("") + '</div><div class="nho">Câu của bạn</div>' +
      '<textarea id="o-cau" ' + O_GO + ' style="min-height:80px" aria-label="Câu của bạn"' + (sm.xong ? " readonly" : "") + ">" + esc(sm.viet || "") + "</textarea>";
    if (sm.kq) {
      var r = sm.kq;
      s += '<div class="phan-hoi' + (r.dat ? "" : " cat") + '"><h3 class="co-av"><img class="av" src="' + ONG + '" alt="">' + (r.dat ? (r.giongMau ? "Đúng như câu mẫu!" : "Câu của bạn có đủ các chỗ cần có!") : sm.lan > 1 ? "Mình cùng xem câu mẫu nhé" : "Gần đúng! Còn một chỗ cần xem lại") + "</h3>" +
        '<ul class="kiem">' + r.dong.map(function (d) { return '<li class="' + (d.dat ? "" : "thieu") + '"><i>' + (d.dat ? "✓" : "?") + "</i><span>" + esc(d.chu) + "</span></li>"; }).join("") + "</ul></div>";
    }
    if (sm.xong) {
      s += '<div class="vi-du"><div class="nho">Câu mẫu</div>' + bt.cauMau.map(function (c) { return '<p class="cau-vd"><b>' + esc(c) + "</b></p>"; }).join("") + nutNghe(m.id, "vd:" + bt.cauMau[0], "Nghe câu mẫu") + AI +
        (bt.giaiThich ? '<div class="nho">' + esc(bt.giaiThich) + "</div>" : "") + "</div>";
      if (!sm.kq.giongMau && !S.khach) s += sm.daGui ? '<div class="loi-nho">Ong Vàng đã mang câu của bạn đến cô Nguyên.</div>'
        : '<div class="nho" style="margin-top:12px">Câu của bạn khác câu mẫu mà bạn thấy cũng đúng? Gửi cô Nguyên đọc nhé.</div><div class="hang-nut"><button type="button" class="nut phu" data-h="gui-dc">Gửi cô Nguyên</button></div>';
      s += nutTiep();
    } else {
      s += '<div class="hang-nut"><button type="button" class="nut" data-h="kiem-dc" data-enter data-gui>' + (sm.kq ? "Ong Vàng kiểm tra lại" : "Ong Vàng kiểm tra") + '</button><button type="button" class="nut phu" data-h="mo-the">Mở thẻ từ</button></div>' +
        phim("<kbd>Ctrl</kbd> + <kbd>Enter</kbd> (trên Mac: <kbd>⌘</kbd> + <kbd>Enter</kbd>) để Ong Vàng kiểm tra");
    }
    s += "</div><div>" + loiKien("Phần Viết của đề thi năm nào cũng có dạng này. Luyện ở đây thật quen tay, vào phòng thi bạn sẽ thấy như gặp lại bạn cũ!", KIEN, 100) +
      (sm.theMo ? theTu(m, true) : "") + "</div></div></div>";
    return s;
  }
  function kiemDungCau() {
    var cur = manHien(), m = S.muc[cur.tu], bt = baiTap(m, cur.bt), o = document.getElementById("o-cau"), v = o ? o.value.trim() : "";
    if (!v) { if (o) o.focus(); return; }
    S.m.viet = v; S.m.lan = (S.m.lan || 0) + 1; S.m.kq = K.dungCauKiem(v, bt);
    if (S.m.lan === 1) { ghiLuot({ tu: m.id, baiTap: bt.id, dang: "dung-cau", buoc: cur.l === "chot" ? "chot" : "on", dung: S.m.kq.dat, traLoi: v }); if (!S.m.kq.dat && cur.l === "on") chenLai(m.id); }
    else ghiLuot({ tu: m.id, baiTap: bt.id + ":lai", dang: "dung-cau", buoc: "on", dung: S.m.kq.dat, traLoi: v, capNhat: false });
    if (S.m.kq.dat || S.m.lan >= 2) S.m.xong = true;
    luuBuoi(); hien();
  }

  // Câu của bạn (10): Ong Vàng kiểm tra nhanh, bạn tự tra thẻ từ, gửi cô Nguyên
  var SOAT = [["nghia", "cùng nghĩa như trong bài"], ["cum", "Cụm từ đi cùng giống câu ví dụ trong thẻ từ"], ["chia", "Động từ đã chia đúng"]];
  function deCau(m) { var ds = m.deCau || [], st = S.ds[m.id]; return ds[((st && st.ct.lan) || 0) % Math.max(1, ds.length)] || { tinhHuong: "Viết một câu của bạn có dùng “" + m.tu + "”.", goiY: [m.tu] }; }
  function cauMauCua(m) { return [cauGap(m)].concat((m.hoTu || []).map(function (h) { return h.viDu; }), (m.cumTu || []).map(function (c) { return c.viDu; })); }
  function dongOng(v, m) {
    return K.ongKiem(v, m, cauMauCua(m)).map(function (k) { return '<li class="' + (!v.trim() ? "cho" : k.dat ? "" : "thieu") + '"><i>' + (!v.trim() ? "" : k.dat ? "✓" : "?") + "</i><span>" + esc(k.chu) + "</span></li>"; }).join("");
  }
  function duGui(v, m) { return K.ongKiem(v, m, cauMauCua(m)).filter(function (k) { return k.ma !== "hoa-cham"; }).every(function (k) { return k.dat; }); }
  function manCau(x) {
    var m = S.muc[x.tu], sm = S.m, de = deCau(m), v = sm.viet || "";
    sm.soat = sm.soat || {};
    var s = '<div class="khung">' + tien() + '<div class="luoi2"><div class="the"><div class="nho">Câu của bạn</div><h2 style="margin-top:4px">' + esc(de.tinhHuong) + "</h2>" +
      (de.goiY && de.goiY.length ? '<div class="goi-y">' + de.goiY.map(function (g) { return "<span>" + esc(g) + "</span>"; }).join("") + "</div>" : "");
    if (sm.daGui) {
      s += '<p class="doan">' + esc(sm.viet) + "</p>" + loiOng(S.khach ? "Đây là bài mẫu nên câu chưa gửi đi. Khi học thật, Ong Vàng mang câu của bạn đến cô Nguyên, buổi sau bạn mở thư của cô nhé!"
        : "Ong Vàng đã mang câu của bạn đến cô Nguyên. Cô đọc trong ngày, buổi sau bạn mở thư của cô nhé!") + nutTiep();
      return s + "</div><div>" + theTu(m, sm.theMo) + "</div></div></div>";
    }
    s += '<textarea id="o-cau" ' + O_GO + ' aria-label="Câu của bạn" placeholder="Viết câu tiếng Anh của bạn ở đây">' + esc(v) + "</textarea>" +
      '<div class="nho" style="margin-top:10px">Ong Vàng kiểm tra nhanh:</div><ul class="kiem" id="ong-kiem">' + dongOng(v, m) + "</ul>" +
      '<div class="nho" style="margin-top:12px">Mình đã tự kiểm tra (đánh dấu điều bạn đã xem lại):</div><ul class="soat">' +
      SOAT.map(function (c) { return '<li><button type="button" data-h="soat" data-c="' + c[0] + '" aria-pressed="' + (sm.soat[c[0]] ? "true" : "false") + '"><i>' + (sm.soat[c[0]] ? "✓" : "") + "</i>" + (c[0] === "nghia" ? "“" + esc(m.tu) + "” " : "") + esc(c[1]) + "</button></li>"; }).join("") + "</ul>" +
      '<div class="nho" style="margin-top:12px">Muốn hỏi cô Nguyên điều gì không? (không bắt buộc)</div><input class="hoi" id="o-hoi" maxlength="300" placeholder="Ví dụ: Em chưa chắc cụm này dùng được không ạ?" value="' + esc(sm.hoi || "") + '">' +
      '<div class="hang-nut"><button type="button" class="nut" id="nut-gui" data-h="gui-cau" data-gui' + (duGui(v, m) ? "" : " disabled") + ">Gửi cô Nguyên</button>" +
      '<button type="button" class="nut phu" data-h="viet-lai">Viết lại</button></div>' + phim("<kbd>Ctrl</kbd> + <kbd>Enter</kbd> (trên Mac: <kbd>⌘</kbd> + <kbd>Enter</kbd>) để gửi cô") +
      '<div class="nho" style="margin-top:10px">Chỉ cô của lớp đọc câu này, không gửi đi nơi nào khác. Đừng viết họ tên thật hay địa chỉ vào câu nhé.</div>' + (S.khach ? '<div class="loi-nho">Bài mẫu: câu chưa gửi cho cô.</div>' : "") + "</div>" +
      "<div>" + loiKien("Trước khi gửi cô, bạn tra thẻ từ nhé: câu của bạn dùng “" + esc(m.tu) + "” có giống các câu ví dụ không?", KIEN, 110) + theTu(m, sm.theMo) + "</div></div></div>";
    return s;
  }
  function guiCau() {
    var cur = manHien(), m = S.muc[cur.tu], o = document.getElementById("o-cau"), v = o ? o.value.trim() : "";
    if (!duGui(v, m)) return;
    var h = document.getElementById("o-hoi"), hoi = h ? h.value.trim() : "";
    S.m.viet = v; S.m.hoi = hoi; S.m.daGui = true;
    if (!S.khach) {
      hop.cau.push({ id: uuid(), tu: m.id, tuan: m._tuan, loai: "tu-dung", de: deCau(m).tinhHuong, cau: v, hoi: hoi,
        tuKiem: Object.keys(S.m.soat || {}).filter(function (k) { return S.m.soat[k]; }) });
      S.buoi.cauGui++;
      if (S.ds[m.id]) { S.ds[m.id].ct.soCau = (S.ds[m.id].ct.soCau || 0) + 1; hop.tu[m.id] = S.ds[m.id]; }
      luuHop();
    }
    luuBuoi(); hien();
  }
  function guiDungCau() {
    var cur = manHien(), m = S.muc[cur.tu], bt = baiTap(m, cur.bt);
    if (S.khach || S.m.daGui) return;
    hop.cau.push({ id: uuid(), tu: m.id, tuan: m._tuan, loai: "dung-cau", de: "Dựng câu từ: " + bt.goiY.join(" / "), cau: S.m.viet, hoi: "Câu của em khác câu mẫu, em thấy cũng đúng ạ?", tuKiem: [] });
    S.m.daGui = true; S.buoi.cauGui++; luuHop(); luuBuoi(); hien();
  }

  // Thư của cô Nguyên
  function manThu(x) {
    var t = S.thu.filter(function (y) { return y.id === x.id; })[0];
    if (!t) return manTrong();
    var m = S.muc[t.tuId] || { id: t.tuId, tu: t.tuId, cumTu: [], hoTu: [] }, sm = S.m;
    if (!sm.daMo) {
      sm.daMo = true;
      // thư khen: đọc là xong; thư nhắc viết lại: chỉ xong khi bạn gửi câu viết lại ("Để buổi sau" thì buổi sau thư hiện lại)
      if (!S.khach && t.danhGia === "dung" && hop.doc.indexOf(t.id) < 0) { hop.doc.push(t.id); }
      // cô thấy bạn dùng đúng từ đích: "Đúng rồi", hoặc "Gần đúng" mà lỗi không nằm ở từ đích (không chọn lỗi hay gặp của từ)
      if ((t.danhGia === "dung" || (t.danhGia === "gan" && !t.maLoi)) && S.ds[t.tuId] && (S.ds[t.tuId].ct.tuDung || []).indexOf(ngayVN(t.chamLuc)) < 0) {
        var truoc = S.ds[t.tuId].bac; S.ds[t.tuId] = L.coDuyet(S.ds[t.tuId], ngayVN(t.chamLuc)); hop.tu[t.tuId] = S.ds[t.tuId];
        if (S.ds[t.tuId].bac > truoc) S.buoi.len[t.tuId] = S.ds[t.tuId].bac;
      }
      luuHop();
    }
    var macDinh = { dung: "Câu của bạn dùng “" + m.tu + "” đúng rồi. Cô khen bạn!", gan: "Câu gần đúng rồi! Bạn đọc gợi ý, xem câu ví dụ rồi viết lại nhé.", chua: "Mình cùng thử lại nhé: bạn mở thẻ từ, đọc câu ví dụ rồi viết lại." }[t.danhGia];
    var viDu = t.viDu || (t.danhGia === "dung" ? ((m.cumTu || [])[1] || (m.cumTu || [])[0] || {}).viDu : "");
    var s = '<div class="khung">' + tien() + '<div class="luoi2"><div class="the"><div class="nho">Thư của cô Nguyên · về câu bạn gửi ' + esc(nhanNgay(ngayVN(t.guiLuc))) + "</div>" +
      '<p class="doan" style="margin:6px 0 0">' + esc(t.cau) + "</p>" + (t.hoi ? '<div class="nho" style="margin-top:6px">Bạn hỏi cô: “' + esc(t.hoi) + "”</div>" : "") +
      '<div class="thu-co"><h3>Cô Nguyên trả lời</h3><div>' + esc(t.loiNhan || macDinh) + '</div><div class="nho" style="margin-top:8px">Cô Nguyên · ' + esc(nhanNgay(ngayVN(t.chamLuc))) + "</div></div>";
    if (viDu) s += '<div class="vi-du"><div class="co-av nho"><img class="av" src="' + KIEN_AV + '" alt="Kiên">' + (t.danhGia === "dung" ? "Kiên mách thêm một cách dùng nữa" : "Kiên mách câu ví dụ trong bài vừa học") + "</div>" +
      '<p class="cau-vd"><b>' + danh(viDu) + "</b></p>" + nutNghe(m.id, "vd:" + bo(viDu), "Nghe câu") + AI + "</div>";
    if (t.danhGia !== "dung") {
      if (sm.daGui) s += loiOng("Ong Vàng đã mang câu viết lại của bạn đến cô Nguyên rồi!") + nutTiep();
      else s += '<textarea id="o-cau" ' + O_GO + ' style="min-height:90px;margin-top:14px" aria-label="Viết lại câu" placeholder="Viết lại câu của bạn ở đây">' + esc(sm.viet || "") + "</textarea>" +
        (sm.hoiThem ? '<input class="hoi" id="o-hoi" maxlength="300" placeholder="Bạn muốn hỏi cô điều gì?">' : "") +
        '<div class="hang-nut"><button type="button" class="nut" data-h="gui-lai" data-gui>Gửi lại cô Nguyên</button>' + (sm.hoiThem ? "" : '<button type="button" class="nut phu" data-h="hoi-them">Hỏi cô thêm</button>') +
        '<button type="button" class="nut phu" data-h="tiep">Để buổi sau</button></div>' + phim("<kbd>Ctrl</kbd> + <kbd>Enter</kbd> để gửi lại");
    } else s += nutTiep();
    s += "</div><div>" + (t.danhGia === "dung" ? loiKien("Cô Nguyên khen câu của bạn đấy! Mỗi câu đúng là một bước để “" + esc(m.tu) + "” thành người bạn chữ bạn tự dùng được.", H + "kien-khen-340.webp", 120) : theTu(m, sm.theMo)) + "</div></div></div>";
    return s;
  }
  function guiLai() {
    var cur = manHien(), t = S.thu.filter(function (y) { return y.id === cur.id; })[0], o = document.getElementById("o-cau"), v = o ? o.value.trim() : "";
    if (!v || !t) { if (o) o.focus(); return; }
    var h = document.getElementById("o-hoi"), m = S.muc[t.tuId] || {};
    hop.cau.push({ id: uuid(), tu: t.tuId, tuan: m._tuan || null, loai: "viet-lai", gocId: t.id, de: t.de, cau: v, hoi: h ? h.value.trim() : "", tuKiem: [] });
    if (hop.doc.indexOf(t.id) < 0) hop.doc.push(t.id);
    S.m.viet = v; S.m.daGui = true; S.buoi.cauGui++; luuHop(); luuBuoi(); hien();
  }

  function tiepSauDich() {        // sau khi về đích: bài đang dở, rồi ngày còn từ chưa gặp; không bắt buộc
    var con = ngayConLai(), s = buoiCho() ? '<button type="button" class="nut" data-h="mo-cho" data-enter>Đi tiếp bài đang dở</button>' : con.length ? nutNgay(con[0], false, true) : "";
    return s + (con.length > 1 || s && con.length && buoiCho() ? '<button type="button" class="nut phu" data-h="ve">Chọn ngày khác</button>' : "") + '<a class="nut' + (s ? " phu" : "") + '" href="/phong-hoc/">Về Phòng học</a>';
  }
  function manXong() {
    var b = S.buoi, dem = [[], [], [], [], []];
    Object.keys(S.ds).forEach(function (id) { if (S.muc[id]) dem[S.ds[id].bac].push(id); });
    var chipCua = function (ds) {
      ds = ds.slice().sort(function (a, c) { return (b.len[c] ? 1 : 0) - (b.len[a] ? 1 : 0) || (b.moi.indexOf(c) >= 0) - (b.moi.indexOf(a) >= 0); });
      return ds.slice(0, 5).map(function (id) { return '<span class="chip' + (b.len[id] || b.moi.indexOf(id) >= 0 ? " moi" : "") + '">' + esc(S.muc[id].tu) + "</span>"; }).join("");
    };
    var o = function (ds) { return '<div class="o">' + ds.slice(0, 60).map(function (id) { return '<i class="' + (b.len[id] || b.moi.indexOf(id) >= 0 ? "moi" : "") + '"></i>'; }).join("") + "</div>"; };
    var phut = Math.max(1, Math.round(b.giay / 60)), ctDung = 0, ctTong = 0, doanTrung = null;
    b.moi.forEach(function (id) { var k = b.kq[id]; if (k && k.dung && !doanTrung) doanTrung = id; });
    (S.khach ? [] : []).length;
    Object.keys(b.ct || {}).forEach(function () {});
    b.moi.forEach(function (id) { var st = S.ds[id]; if (st) { ctTong++; if ((st.ct.chinhTaDung || []).indexOf(S.ngay) >= 0) ctDung++; } });
    var dong = phut + " phút" + (b.moi.length ? " · " + b.moi.length + " từ mới, viết đúng " + ctDung + " trên " + ctTong : "") + (b.soOn ? " · " + b.soOn + " lần gặp lại" : "") + (b.cauGui ? " · " + b.cauGui + " câu đã gửi cô" : "");
    var khen = doanTrung ? "Hôm nay bạn đoán đúng “" + esc(S.muc[doanTrung].tu) + "” nhờ đọc câu xung quanh, rồi tự viết lại từng chữ. Đó đúng là cách học nhớ lâu đấy!"
      : "Hôm nay bạn đoán trước, xem kỹ câu ví dụ rồi tự viết lại từng chữ. Đó đúng là cách học nhớ lâu đấy!";
    var dong4 = Object.keys(b.len).filter(function (id) { return b.len[id] === 4; });
    var giam = matchMedia("(prefers-reduced-motion:reduce)").matches;
    var s = '<div class="khung"><div class="luoi2" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)"><div><h1>Về đích rồi! Bạn đã học trọn bài hôm nay</h1><div class="nho">' + esc(dong) + "</div>" +
      '<div class="thang" style="margin-top:18px">' + [1, 2, 3, 4].map(function (k) { return '<div class="bac"><h4>' + BAC[k] + " · " + dem[k].length + "</h4>" + o(dem[k]) + "<div>" + chipCua(dem[k]) + "</div></div>"; }).join("") + "</div>" +
      '<div class="nho" style="margin-top:8px">Ô vàng là người bạn chữ mới hoặc vừa lên bậc hôm nay. Một từ vào “Tự dùng” khi cô Nguyên thấy bạn dùng đúng trong câu của mình, và bạn viết đúng chữ ở một ngày khác.</div>' +
      (dong4.length ? '<div class="loi-nho" style="background:var(--mint);color:var(--xanh)">“' + esc(dong4.map(function (id) { return S.muc[id].tu; }).join("”, “")) + "” vừa thành người bạn chữ bạn tự dùng được!</div>" : "") +
      '<h2 style="margin-top:22px">Hẹn gặp lại các bạn chữ</h2>' + (S.khach ? '<div class="nho">Khi học thật, Ong Vàng hẹn ngày gặp lại cho từng bạn chữ.</div>' : henGap()) +
      '<div style="margin-top:14px">' + loiOng(S.khach ? (S.buoiKhach < 5 ? "Buổi " + S.buoiKhach + " xong rồi! Còn " + (5 - S.buoiKhach) + " buổi nữa của tuần 1, bạn học tiếp nhé." : "Bạn đã học trọn 5 buổi từ vựng của tuần 1. Giỏi quá!") : (b.cauGui ? "Ong Vàng đã mang câu mới của bạn đến cô Nguyên. " : "") + "Đến hẹn, mình sẽ nhắc bạn. Nghỉ ngơi thật vui nhé!") + "</div>" +
      (S.khach ? '<div class="hang-nut">' + (S.buoiKhach < 5 ? '<a class="nut" href="?khach=1&amp;buoi=' + (S.buoiKhach + 1) + '">Sang buổi ' + (S.buoiKhach + 1) + "</a>" : "") +
        '<a class="nut' + (S.buoiKhach < 5 ? " phu" : "") + '" href="/trai-nghiem/">Về Phòng trải nghiệm</a></div>' + chonBuoiKhach() + "</div>"
        : '<div class="hang-nut">' + tiepSauDich() + "</div></div>") +
      '<div class="loi-kien" style="flex-direction:column;align-items:center"><div class="bong"><span class="ten-nv">Kiên</span>' + khen + '</div><img src="' + H + (giam ? "kien-khen-340.webp" : "kien-mung-canva.webp") + '" alt="Kiên nhảy mừng" style="width:220px"></div></div></div>';
    return s;
  }
  function manTrong() { return '<div class="khung">' + nutTiep() + "</div>"; }

  // ===== nút quay lại của trình duyệt =====
  // Phòng từ vựng và bài học là cùng một trang. Vào bài thì ghi thêm đúng một mục lịch sử, nên bấm quay lại ở bất kỳ màn nào trong bài đều về phòng từ vựng, rồi mới ra Phòng học.
  var dangLui = false, giuMan = null;
  function oMucBai() { return !!(history.state && history.state.tv === "bai"); }
  function luiMuc() { dangLui = true; history.back(); }
  function ghiMucBai() { if (S.trongBuoi && S.buoi && !dangLui && !oMucBai()) history.pushState({ tv: "bai" }, ""); }
  function hocTiepDuoc() {
    if (S.loiMa || !S.buoi || S.buoi.xong) return false;
    var x = manHien(); return x.l !== "xong" && (x.l === "thu" || !!S.muc[x.tu]);
  }
  // Vào lại đúng màn vừa rời thì giữ nguyên chữ đang viết và câu đã trả lời
  function vaoBai() {
    S.m = giuMan && giuMan.buoi === S.buoi && giuMan.buoc === S.buoi.buoc ? giuMan.m : {};
    S.m.t0 = Date.now(); giuMan = null; S.trongBuoi = true; hien(true);
  }
  function roiBai() {
    luuNhap(); if (S.buoi) { giuMan = { buoi: S.buoi, buoc: S.buoi.buoc, m: S.m }; if (manHien().l === "xong") S.buoi.xong = true; }
    if (amDang) { try { amDang.pause(); } catch (e) {} amDang = null; }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    S.trongBuoi = false; luuBuoi(); hien(true);
  }
  addEventListener("popstate", function () {
    if (dangLui) { dangLui = false; ghiMucBai(); return; }
    if (!oMucBai()) { if (S.trongBuoi) roiBai(); return; }
    if (S.trongBuoi) return;
    if (hocTiepDuoc()) vaoBai(); else luiMuc();
  });

  // ===== vẽ =====
  var manTruoc = -1;
  function hien(cuon) {
    ghiMucBai();
    veThanh();
    var html;
    if (!S.trongBuoi || !S.buoi) html = manHomNay();
    else {
      var x = manHien();
      if (!S.m.t0) S.m.t0 = Date.now();
      if (x.l !== "thu" && x.l !== "xong" && !S.muc[x.tu]) { S.buoi.buoc++; return hien(cuon); }
      html = x.l === "thu" ? manThu(x) : x.l === "on" ? manOn(x, false) : x.l === "chot" ? manOn(x, true) : x.l === "moi" ? manMoi(x) : x.l === "moi-xong" ? manMoiXong(x)
        : x.l === "chinh-ta" ? manChinhTa(x, S.muc[x.tu], "", "") : x.l === "cau" ? manCau(x) : manXong();
    }
    var rayCu = document.getElementById("ray"), cho = rayCu ? [rayCu.scrollLeft, rayCu.scrollTop] : null;
    APP.innerHTML = html;
    var ray = document.getElementById("ray"), chon = ray && ray.querySelector(".dang-xem");
    if (cho && ray) { ray.scrollLeft = cho[0]; ray.scrollTop = cho[1]; }
    else if (chon) { ray.scrollLeft = chon.offsetLeft - ray.clientWidth / 2 + chon.offsetWidth / 2; ray.scrollTop = chon.offsetTop - ray.clientHeight / 2 + chon.offsetHeight / 2; }
    var dau = S.trongBuoi && S.buoi ? S.buoi.buoc : -1;
    if (cuon || dau !== manTruoc) { window.scrollTo(0, 0); manTruoc = dau; }
    var o = document.getElementById("o-go");
    if (o && document.documentElement.dataset.nen === "mt") o.focus();
  }

  // ===== thao tác =====
  var HANH = {
    "xem-tuan": function (b) {
      S.xemTuan = +b.dataset.t; hien();
      var the = document.getElementById("cac-ngay"), r = the.getBoundingClientRect();
      if (r.top < 64 || r.top > innerHeight * 0.6) window.scrollTo({ top: Math.max(0, r.top + scrollY - (matchMedia("(max-width:767px)").matches ? 150 : 84)), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      var n = document.querySelector("#ray .dang-xem"); if (n) n.focus({ preventScroll: true });
    },
    "bat-dau": function () { taoBuoi(false); S.trongBuoi = true; S.m = { t0: Date.now() }; hien(true); },
    "ngan": function () { taoBuoi(true); S.trongBuoi = true; S.m = { t0: Date.now() }; hien(true); },
    "tiep-buoi": function () { vaoBai(); },
    "hoc-ngay": function (b) {
      var t = +b.dataset.tuan, k = +b.dataset.k, n = cacNgay(t).filter(function (x) { return x.k === k; })[0];
      if (!n || !n.mo || !n.con.length) return;
      taoBuoi(false, n); S.trongBuoi = true; S.m = { t0: Date.now() }; hien(true);
    },
    "mo-cho": function () {
      var c = buoiCho(); if (!c) return;
      var cu = S.buoi, cho = cu.cho.slice(0, -1), moi = Object.assign({}, c); cu.cho = [];
      moBuoi(moi, cu); S.buoi.cho = cho; luuBuoi(); S.trongBuoi = true; S.m = { t0: Date.now() }; hien(true);
    },
    "lam-lai": function () { S.buoi = null; try { localStorage.removeItem("tv-buoi-" + S.ma + "-" + S.ngay); } catch (e) {} S.trongBuoi = false; hien(true); if (oMucBai() && !dangLui) luiMuc(); },
    "ve": function () { roiBai(); if (oMucBai() && !dangLui) luiMuc(); },
    "tiep": function () { diTiep(); },
    "chon": function (b) {
      if (S.m.xong) return; var cur = manHien(), i = +b.dataset.i; S.m.chon = i;
      var hoiChac = cur.l === "moi" || cur.l === "on";
      if (i === -1 || !hoiChac || S.m.chac) { chamChon(); return; }
      hien();
    },
    "chac": function (b) { if (S.m.xong) return; S.m.chac = b.dataset.c; if (S.m.chon != null) chamChon(); else hien(); },
    "nghe": function (b) { phat(S.muc[b.dataset.tu], b.dataset.k, !!b.dataset.cham); },
    "kiem": function () { kiemGo(); },
    "che": function () { S.m.che = true; hien(); var o = document.getElementById("o-go"); if (o) o.focus(); },
    "kiem-dc": function () { kiemDungCau(); },
    "gui-dc": function () { guiDungCau(); },
    "gui-cau": function () { guiCau(); },
    "soat": function (b) { S.m.soat = S.m.soat || {}; S.m.soat[b.dataset.c] = !S.m.soat[b.dataset.c]; luuNhap(); hien(); },
    "viet-lai": function () { S.m.viet = ""; hien(); var o = document.getElementById("o-cau"); if (o) o.focus(); },
    "mo-the": function () { luuNhap(); S.m.theMo = !S.m.theMo; hien(); },
    "gui-lai": function () { guiLai(); },
    "hoi-them": function () { luuNhap(); S.m.hoiThem = true; hien(); }
  };
  function luuNhap() { var o = document.getElementById("o-cau"), h = document.getElementById("o-hoi"); if (o && !o.readOnly) S.m.viet = o.value; if (h) S.m.hoi = h.value; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-h]"); if (!b || b.disabled || !HANH[b.dataset.h]) return;
    if (!APP.contains(b) && !THANH.contains(b)) return;
    HANH[b.dataset.h](b, e);
  });
  APP.addEventListener("input", function (e) {
    if (e.target.id !== "o-cau") return;
    var cur = S.trongBuoi && S.buoi ? manHien() : null; if (!cur || cur.l !== "cau") return;
    var m = S.muc[cur.tu], v = e.target.value, ul = document.getElementById("ong-kiem"), nut = document.getElementById("nut-gui");
    S.m.viet = v; if (ul) ul.innerHTML = dongOng(v, m); if (nut) nut.disabled = !duGui(v, m);
  });
  function bam(sel) { var b = APP.querySelector(sel); if (b && !b.disabled) { b.click(); return true; } return false; }
  addEventListener("keydown", function (e) {
    document.documentElement.setAttribute("data-phim", "1");
    var t = e.target, tag = t && t.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") {
      if (e.key === "Enter" && tag === "INPUT" && t.type !== "date") { e.preventDefault(); bam("[data-enter]"); }
      else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && tag === "TEXTAREA") { e.preventDefault(); bam("[data-gui]") || bam("[data-enter]"); }
      return;
    }
    if (tag === "BUTTON" && e.key === "Enter") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = (e.key || "").toLowerCase();
    if (k.length === 1 && "abcd".indexOf(k) >= 0) bam('[data-h=chon][data-i="' + "abcd".indexOf(k) + '"]');
    else if (k === "?") bam('[data-h=chon][data-i="-1"]');
    else if (k.length === 1 && "123".indexOf(k) >= 0) bam('[data-h=chac][data-c="' + ["chac", "hoi", "doan"][+k - 1] + '"]');
    else if (k === "enter") { if (bam("[data-enter]")) e.preventDefault(); }
    else if (k === "n") bam("[data-h=nghe]");
  });

  // ===== mở trang =====
  function layMa() {
    var q = Q.get("ma") || "", m = "";
    try { if (HOP.test(q)) { localStorage.setItem("tuvung-ma", q); m = q; } else m = localStorage.getItem("tuvung-ma") || localStorage.getItem("luyende-ma") || ""; } catch (e) { m = q; }
    if (!HOP.test(m)) { var c = document.cookie.match(/(?:^|;\s*)ttd-ma=([0-9a-z]{24,64})/); if (c) m = c[1]; }
    return HOP.test(m) ? m : "";
  }
  function veXemTruoc() {
    if (!S.xemTruoc) return;
    XT.hidden = false;
    XT.innerHTML = "<span>Bản xem trước của cô: coi hôm nay là</span><input type=\"date\" id=\"ngay-xem\" value=\"" + esc(S.ngay) + "\"><span>(học sinh luôn học đúng ngày thật)</span>";
    document.getElementById("ngay-xem").addEventListener("change", function (e) {
      if (!/^\d{4}-\d\d-\d\d$/.test(e.target.value)) return;
      ghi("tv-ngay-xem", e.target.value); var u = new URL(location.href); u.searchParams.set("ngay", e.target.value); location.href = u.toString();
    });
  }
  function batDau() {
    S.ma = layMa(); S.khach = !S.ma || Q.has("khach"); S.mayLa = !S.ma && !Q.has("khach"); S.ngay = homNayVN();
    S.buoiKhach = Math.min(5, Math.max(1, parseInt(Q.get("buoi"), 10) || 1));
    var p;
    if (S.khach) { S.ngay = homNayVN(); p = Promise.resolve(); }
    else {
      hop = doc(khoaHop()) || hop; hop.luot = hop.luot || []; hop.tu = hop.tu || {}; hop.cau = hop.cau || []; hop.doc = hop.doc || []; hop.buoiV = hop.buoiV || 0;
      var ngayXem = Q.get("ngay") || doc("tv-ngay-xem") || "";
      p = goi("tv_vao", { p_ma: S.ma, p_ngay: /^\d{4}-\d\d-\d\d$/.test(ngayXem) ? ngayXem : null })
        .then(function (v) { ghi("tv-vao-" + S.ma, v); if (v) v._tuoi = 1; return v; }, function (e) {
          if (e.mayChu) { S.loiMa = e.message; return null; }
          S.matMang = true; return doc("tv-vao-" + S.ma);
        }).then(function (v) {
          if (!v) { if (!S.loiMa) S.loiMa = "Chưa kết nối được. Bạn kiểm tra mạng rồi mở lại trang nhé."; return; }
          S.ten = v.ten || ""; S.xemTruoc = !!v.xemTruoc;
          // ngày học theo máy chủ (giờ Việt Nam); mất mạng thì theo đồng hồ của thiết bị
          S.ngay = v._tuoi && v.ngay ? v.ngay : S.xemTruoc ? (/^\d{4}-\d\d-\d\d$/.test(ngayXem) ? ngayXem : v.ngay) : homNayVN();
          (v.tu || []).forEach(function (t) { S.ds[t.id] = { id: t.id, bac: t.bac, hen: t.hen, kc: t.kc, ct: Object.assign(L.moi(t.id).ct, t.ct || {}) }; });
          Object.keys(hop.tu).forEach(function (id) { S.ds[id] = hop.tu[id]; });
          S.thu = (v.thu || []).filter(function (t) { return hop.doc.indexOf(t.id) < 0; });
          S.cauCho = v.cauCho || 0; S.ngayHoc = v.ngayHoc || [];
          S.buoiMayChu = v.buoi && v.buoi.trangThai && v.buoi.trangThai.v ? v.buoi.trangThai : null;
        });
    }
    return p.then(function () {
      S.tuan = tuanCua(S.ngay);
      if (S.loiMa) return;
      return fetch("du-lieu/danh-sach.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }, function () { return doc("tv-danh-sach"); })
        .then(function (d) {
          d = d || { tuan: [] }; ghi("tv-danh-sach", d); S.dsTuan = d.tuan || [];
          var cur = S.khach ? 1 : Math.max(S.tuan.tuan || 0, S.xemTruoc ? 1 : 0);
          return Promise.all(S.dsTuan.filter(function (n) { return n <= Math.max(cur, 1); }).map(taiTuan));
        });
    }).then(function () {
      // buổi hôm nay: bản trên máy hay bản trên máy chủ, lấy bản đi xa hơn
      var tai = doc("tv-buoi-" + (S.khach ? "khach" : S.ma) + "-" + S.ngay), mc = S.buoiMayChu;
      var b = tai && tai.ngay === S.ngay ? tai : null;
      if (mc && mc.ngay === S.ngay && (!b || (mc.lan || 0) > (b.lan || 0) || (mc.lan || 0) === (b.lan || 0) && (mc.buoc || 0) > (b.buoc || 0))) b = mc;
      if (S.khach) b = null;
      S.buoi = b;
      veXemTruoc();
      // tải lại trang khi đang học: mở lại đúng bài; bài không còn học được thì về mục của phòng từ vựng
      if (oMucBai() && hocTiepDuoc()) vaoBai(); else { hien(true); if (oMucBai()) luiMuc(); }
      if (!S.khach) gui();
    }).catch(function (e) {
      APP.innerHTML = '<div class="khung"><div class="the">' + loiKien("Kiên chưa mở được sổ từ. Bạn tải lại trang nhé!", H + "kien-chao.webp", 120) + "</div></div>";
      if (window.console) console.error(e);
    });
  }
  batDau();
  window.__tv = S;   // để thử máy (Playwright) đọc trạng thái
})();
