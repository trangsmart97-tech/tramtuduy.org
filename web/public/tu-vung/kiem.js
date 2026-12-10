/* Ong Vàng kiểm tra nhanh: luật cố định, chạy ngay trên trang, không cần mạng, không phải trí tuệ nhân tạo (cô Trang 10/12).
   Dùng ở trang (window.TvKiem) và trong thử máy (Node). */
(function (goc) {
  "use strict";
  function chuan(s) {
    return String(s || "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ")
      .replace(/^[\s"'.,!?;:()-]+|[\s"'.,!?;:()-]+$/g, "").trim();
  }
  // Câu tự viết: tên riêng gõ có dấu hay không dấu đều như nhau ("Hà Nội" = "Ha Noi")
  function boDau(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D"); }
  function chuanCau(s) { return " " + chuan(boDau(s)).replace(/[.,!?;:"()]/g, " ").replace(/\s+/g, " ").trim() + " "; }
  function boDanh(s) { return String(s || "").replace(/\[\[|\]\]/g, ""); }

  // Khoảng cách sửa chữ (thêm, bớt, đổi một chữ cái)
  function khoangCach(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  // So chữ bạn viết với các cách viết được nhận. Trả { dung, gan, dich (cách viết gần nhất), doi: [vị trí chữ cần đổi trong dich] }
  function soChu(viet, dsDapAn) {
    var v = chuan(viet), ds = [].concat(dsDapAn || []).map(chuan), tot = null, kc = 99;
    if (!v) return { dung: false, gan: false, dich: ds[0] || "", doi: [] };
    for (var i = 0; i < ds.length; i++) { var k = khoangCach(v, ds[i]); if (k < kc) { kc = k; tot = ds[i]; } }
    if (kc === 0) return { dung: true, gan: false, dich: tot, doi: [] };
    var gan = kc === 1 && tot.length >= 3 || kc === 2 && tot.length >= 9;
    return { dung: false, gan: gan, dich: tot, doi: viTriKhac(v, tot) };
  }
  function viTriKhac(v, d) {
    var doi = [], i;
    if (v.length === d.length) { for (i = 0; i < d.length; i++) if (v[i] !== d[i]) doi.push(i); return doi; }
    var dau = 0; while (dau < Math.min(v.length, d.length) && v[dau] === d[dau]) dau++;
    var cuoiV = v.length - 1, cuoiD = d.length - 1;
    while (cuoiV >= dau && cuoiD >= dau && v[cuoiV] === d[cuoiD]) { cuoiV--; cuoiD--; }
    for (i = dau; i <= Math.max(dau, cuoiD); i++) if (i < d.length) doi.push(i);
    return doi;
  }

  // Động từ bất quy tắc hay gặp ở lớp 5–6 (dạng quá khứ, quá khứ phân từ)
  var BQT = { be: "am is are was were been being", have: "has had having", do: "does did done doing", go: "goes went gone going",
    take: "took taken", make: "made", get: "got gotten", give: "gave given", come: "came", find: "found", throw: "threw thrown",
    grow: "grew grown", keep: "kept", tell: "told", say: "said", see: "saw seen", run: "ran", write: "wrote written", eat: "ate eaten",
    buy: "bought", bring: "brought", think: "thought", teach: "taught", catch: "caught", fly: "flew flown flies", break: "broke broken",
    choose: "chose chosen", lay: "laid", lie: "lay lain lying", hurt: "hurt", put: "put", cut: "cut", set: "set", let: "let", read: "read",
    feel: "felt", leave: "left", lose: "lost", meet: "met", pay: "paid", sell: "sold", send: "sent", spend: "spent", build: "built",
    hold: "held", stand: "stood", understand: "understood", win: "won", wear: "wore worn", speak: "spoke spoken", begin: "began begun",
    swim: "swam swum", sing: "sang sung", drink: "drank drunk", know: "knew known", draw: "drew drawn", blow: "blew blown",
    fall: "fell fallen", forget: "forgot forgotten", hide: "hid hidden", ride: "rode ridden", rise: "rose risen", shake: "shook shaken",
    steal: "stole stolen", wake: "woke woken", become: "became", sit: "sat", sleep: "slept", fight: "fought", feed: "fed", hear: "heard",
    mean: "meant", show: "showed shown", hit: "hit", light: "lit", lead: "led", learn: "learnt learned", draw2: "" };
  // Các dạng chia của một từ: damage → damages, damaged, damaging; carry → carries, carried; stop → stopped; take → took
  function dangChia(w) {
    w = chuan(w); var ds = [w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "er", w + "ly"];
    if (/[^aeiou]y$/.test(w)) { var g = w.slice(0, -1); ds.push(g + "ies", g + "ied", g + "ier", g + "ily"); }
    if (/e$/.test(w)) ds.push(w.slice(0, -1) + "ing");
    if (/[^aeiou][aeiou][bdgklmnprt]$/.test(w)) { var c = w.slice(-1); ds.push(w + c + "ed", w + c + "ing", w + c + "er"); }
    if (BQT[w]) ds = ds.concat(BQT[w].split(" "));
    return ds;
  }
  // Câu có dùng từ (hay cụm) cần dùng không: chấp nhận dạng chia của chữ đầu cụm, mọi chữ của họ từ,
  // và tối đa 2 chữ chen giữa các chữ của cụm ("take good care of").
  // Mục có "…", "(True or False)" hay hai cách "must / have to": bỏ phần không viết, tách hai cách thành hai lựa chọn
  function cachDung(tu) {
    var p = String(tu || "").replace(/\([^)]*\)/g, " ").replace(/…|\.\.\./g, " ").split("/")
      .map(function (x) { return x.replace(/\s+/g, " ").replace(/\s+([?.!,])/g, "$1").trim(); }).filter(function (x) { return /[A-Za-z]/.test(x); });
    // "What does the sign say / mean?": chữ sau "/" thay chữ cuối của vế trước
    if (p.length === 2 && p[0].split(" ").length > 1 && p[1].split(" ").length === 1) {
      var dau = p[0].split(" "), duoi = (p[0].match(/[?.!]$/) || [""])[0];
      p = [p[0].replace(/[?.!]$/, "") + (/[?.!]$/.test(p[1]) ? p[1].slice(-1) : duoi), dau.slice(0, -1).join(" ") + " " + p[1]];
    }
    return p;
  }
  // Mẫu câu "go + V-ing": chỉ cần chữ trước dấu "+" (go, goes, went…)
  function coTu(cau, muc) {
    var toks = chuanCau(cau).trim().split(" "), tus = cachDung(muc.tu).concat((muc.hoTu || []).map(function (h) { return h.tu; }));
    return tus.some(function (t) {
      var chu = chuan(String(t).split("+")[0]).replace(/[.,!?;:"()]/g, " ").replace(/\s+/g, " ").trim().split(" "), dau = dangChia(chu[0]);
      for (var i = 0; i < toks.length; i++) {
        if (dau.indexOf(toks[i]) < 0) continue;
        var k = i, du = true;
        for (var j = 1; j < chu.length && du; j++) {
          var thay = -1;
          for (var x = k + 1; x <= Math.min(toks.length - 1, k + 3); x++) if (toks[x] === chu[j]) { thay = x; break; }
          if (thay < 0) { if (!/^(the|a|an|this|that|these|those|my|your|his|her|its|our|their|some)$/.test(chu[j])) du = false; }   // mạo từ, từ chỉ định trong cụm: bạn đổi được
          else k = thay;
        }
        if (du) return true;
      }
      return false;
    });
  }
  var CHU_CAN_XEM = /(\b(kill|killed|die|died|dead|hate|hit|hits|hitting|punch|kick|fight|stupid|idiot|ugly|fat|bully|bullied|bullies|suicide|knife|gun|blood|steal|stole)\b|hurt myself|shut up|[0-9]{6,}|@|\bstreet\b|phone number)/i;

  // Ong Vàng kiểm tra nhanh câu tự viết. Trả danh sách { ma, dat, chu } để hiện.
  function ongKiem(cau, muc, cauMau) {
    var raw = String(cau || "").trim(), chu = raw ? raw.split(/\s+/).filter(function (x) { return /[A-Za-z]/.test(x); }) : [];
    var cach = cachDung(muc.tu), ten = cach.length > 1 ? "“" + cach.join("” hoặc “") + "”" : "“" + (cach[0] || muc.tu) + "”", kq = [];
    kq.push({ ma: "co-tu", dat: !!raw && coTu(raw, muc), chu: "Có " + ten + (raw && !coTu(raw, muc) ? ": bạn thêm vào câu nhé" : "") });
    kq.push({ ma: "do-dai", dat: chu.length >= 4 && chu.length <= 15,
      chu: chu.length < 4 ? "Câu cần ít nhất 4 từ (bạn đang có " + chu.length + ")" : chu.length > 15 ? "Câu dài " + chu.length + " từ: bạn viết gọn trong 15 từ nhé" : chu.length + " từ, không quá 15 từ" });
    var hoa = /^[“"']?\p{Lu}/u.test(raw), cham = /[.!?]["”’']?$/.test(raw);
    kq.push({ ma: "hoa-cham", dat: hoa && cham, chu: hoa && cham ? "Viết hoa đầu câu, có dấu chấm cuối câu" : !hoa && !cham ? "Bạn viết hoa chữ đầu câu và thêm dấu chấm cuối câu nhé" : !hoa ? "Bạn viết hoa chữ đầu câu nhé" : "Bạn thêm dấu chấm cuối câu nhé" });
    var chep = (cauMau || []).some(function (m) { return chuan(boDau(boDanh(m))) === chuan(boDau(raw)); });
    if (chep) kq.push({ ma: "khong-chep", dat: false, chu: "Câu này giống hệt câu ví dụ. Bạn đổi thành câu của riêng bạn nhé" });
    return kq;
  }
  function canXem(s) { return CHU_CAN_XEM.test(String(s || "")); }

  // Dựng câu từ chữ gợi ý (dạng 13): mỗi dòng "kiem" đạt khi câu có một trong các cụm "co"
  function dungCauKiem(cau, bt) {
    var c = chuanCau(cau), kq = (bt.kiem || []).map(function (k) {
      var dat = [].concat(k.co || []).some(function (p) { return c.indexOf(chuanCau(p)) >= 0 || c.indexOf(" " + chuan(p) + " ") >= 0; });
      return { dat: dat, chu: dat ? (k.dat || "“" + [].concat(k.co)[0] + "”: đúng rồi") : k.goiY };
    });
    var raw = String(cau || "").trim(), hoa = /^["“]?\p{Lu}/u.test(raw), cham = /[.!?]["”’]?$/.test(raw);
    if (!(hoa && cham)) kq.push({ dat: false, chu: !hoa ? "Bạn viết hoa chữ đầu câu nhé" : "Bạn thêm dấu chấm cuối câu nhé" });
    var giong = (bt.cauMau || []).some(function (m) { return chuan(boDau(m)) === chuan(boDau(raw)); });
    return { dat: kq.every(function (k) { return k.dat; }), giongMau: giong, dong: kq };
  }

  var api = { chuan: chuan, soChu: soChu, khoangCach: khoangCach, coTu: coTu, dangChia: dangChia, ongKiem: ongKiem,
    dungCauKiem: dungCauKiem, canXem: canXem, boDanh: boDanh, cachDung: cachDung };
  if (typeof module === "object" && module.exports) module.exports = api; else goc.TvKiem = api;
})(this);
