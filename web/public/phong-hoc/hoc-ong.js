/* Ong chăm chỉ bay đi hút mật để xây dựng hành trình tri thức (cô 05/12, skill scroll-craft).
   Cuộn là thanh thời gian: ong rời ô “hôm nay” trên con đường tuần, ghé từng việc hôm nay
   (Toán → Luyện nghe → Từ vựng) rồi từng phòng học. Ong bay MỀM: không bám sát tay cuộn mà
   lượn theo chậm rãi (đuổi dần vị trí đích), đậu lâu ở mỗi ô, lơ lửng nhẹ khi hút mật.
   Ô chỉ bừng sáng khi ong đã thật sự đậu tới; ô đã ghé giữ một vòng mật nhẹ.
   Máy đặt giảm chuyển động: ong đứng yên ở con đường tuần, không bừng sáng. */
(function () {
  var giam = window.matchMedia('(prefers-reduced-motion: reduce)');
  var NGUONG_GIO = 0.8, NGUONG_DIEM = 70;                    // LUẬT GIỌT MẬT (cô duyệt 05/12), xem coMat() bên dưới
  var tenEl = document.querySelector('[data-ten-hoc-sinh]');
  var ten = (tenEl && tenEl.textContent.trim()) || 'bạn';
  var CHAO = 'Chào ' + ten + '! ' + ten + ' đi cùng mình nhé.';
  // Ngày bỏ dở trên con đường tuần (cô 05/12): ngày trước hôm nay mà chưa học. Ong vàng bay tới nhắc và khích lệ.
  var TEN_NGAY = { T2: 'thứ Hai', T3: 'thứ Ba', T4: 'thứ Tư', T5: 'thứ Năm', T6: 'thứ Sáu', T7: 'thứ Bảy', CN: 'Chủ nhật' };
  var ngayBoDo = [], quaHomNay = false;
  var chuaSo = !!document.querySelector('.duong-tuan[data-chua-so]');   // Phòng học số thật (08/12): chưa có số từng ngày thì không gán "bỏ dở"
  [].forEach.call(document.querySelectorAll('.duong-tuan li'), function (li) {
    if (li.classList.contains('hom-nay')) quaHomNay = true;
    if (!quaHomNay && !li.classList.contains('da-di') && !chuaSo) { li.classList.add('bo-do'); ngayBoDo.push(li); }
  });
  function loiNhac(li) {
    var b = li.querySelector('b'), ngay = TEN_NGAY[b ? b.textContent.trim() : ''] || 'hôm ấy';
    return ngay.charAt(0).toUpperCase() + ngay.slice(1) + ' mình còn để dở. Hôm nay ' + ten + ' học bù cùng mình nhé!';
  }
  if (giam.matches) {                                        // giảm chuyển động: lời chào đứng yên cạnh ong nhỏ
    var homNay = document.querySelector('.duong-tuan .hom-nay');
    if (homNay) {
      var l = document.createElement('span');
      l.className = 'ong-noi ben-trai hien'; l.setAttribute('aria-hidden', 'true'); l.textContent = ngayBoDo.length ? 'Chào ' + ten + '! ' + loiNhac(ngayBoDo[0]) : CHAO;
      homNay.appendChild(l);
      setTimeout(function () { l.classList.remove('hien'); }, 6000);
    }
    var toG = document.querySelector('.to-mat');               // cảnh cuối vẫn diễn ra, chỉ hiện dần khi tổ vào giữa màn hình
    if (toG && 'IntersectionObserver' in window) {
      document.documentElement.classList.add('giam-dong');
      var oG = [].slice.call(toG.querySelectorAll('.o-mat')), gocG = toG.querySelector('.to-mat__goc');
      var viecG = [].slice.call(document.querySelectorAll('.viec__muc, .phong__luoi a')).filter(function (el) {
        return !(document.documentElement.classList.contains('hs-that') && (el.hasAttribute('data-sap-mo') || el.hasAttribute('data-chua-mat'))); });
      var soG = viecG.filter(coMat).length, demG = toG.querySelector('[data-giot]'), tongG = toG.querySelector('[data-giot-tong]');
      if (tongG) tongG.textContent = viecG.length;
      var xem = new IntersectionObserver(function (ds) {
        if (!ds[0].isIntersecting) return; xem.disconnect();
        for (var k = 0; k < soG && k < oG.length; k++) (function (k) {
          setTimeout(function () {
            oG[k].classList.add('day'); if (demG) demG.textContent = k + 1;
            gocG.style.setProperty('--sang', ((k + 1) / viecG.length).toFixed(3));
            if (k + 1 >= viecG.length) setTimeout(function () { gocG.classList.add('tron'); }, 1300);
          }, 400 + k * 450);
        })(k);
      }, { threshold: 0.6 });
      xem.observe(toG.querySelector('.to-mat__to'));
    }
    return;
  }

  var ongNho = document.querySelector('.ong-nho');
  var dich = [].slice.call(document.querySelectorAll('.viec__muc, .phong__luoi a, .to-mat'));
  if (!ongNho || !dich.length) return;

  // vỏ di chuyển > lớp quay đầu > ảnh ong lơ lửng
  var ong = document.createElement('div');
  ong.className = 'ong-bay';
  ong.setAttribute('aria-hidden', 'true');
  ong.innerHTML = '<span class="ong-bay__lat"><img src="' + ongNho.getAttribute('src') + '" alt=""></span>';
  var lat = ong.firstChild;
  var loi = document.createElement('span'); loi.className = 'ong-noi'; ong.appendChild(loi);
  var to = document.querySelector('.to-mat'), toHinh = to && to.querySelector('.to-mat__to');
  var demGiot = document.querySelector('[data-giot]'), tongGiot = document.querySelector('[data-giot-tong]');
  // Học sinh thật (cô 09/12): phòng "Sắp mở" chưa có bài thì chưa tính vào tổ, để tổ đầy được và cây Trạm, Nơ-ron Nhí hiện ra thật.
  function tinhMat(el) { return !(document.documentElement.classList.contains('hs-that') && (el.hasAttribute('data-sap-mo') || el.hasAttribute('data-chua-mat'))); }
  var nViec = dich.filter(function (el) { return el !== to && tinhMat(el); }).length, daGhe = 0, daDo = 0, daChao = false, henTat = null;
  if (tongGiot) tongGiot.textContent = nViec;
  var oMat = to ? [].slice.call(to.querySelectorAll('.o-mat')) : [];
  // Ong, hạt pháo hoa, giọt mật bay trong một lớp phủ đúng bằng trang (cắt mép): ong bay sát đáy không làm trang dài ra rồi giật ngược (thử trên mạng 05/12)
  var tang = document.createElement('div'); tang.className = 'ong-tang'; tang.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tang);
  tang.appendChild(ong);
  document.documentElement.classList.add('co-ong-bay');

  // LUẬT GIỌT MẬT (cô chốt 05/12, tệp 05): mật đo bằng việc học THẬT. Một ô có mật khi
  // phút học thật ≥ NGUONG_GIO × phút dự kiến VÀ điểm ≥ NGUONG_DIEM (bài không chấm điểm: đã nộp đủ).
  // Ong bay qua ô chưa đủ chỉ là chuyến thăm: không đổ mật, cây không sáng thêm.
  function coMat(el) {
    var phut = parseFloat(el.getAttribute('data-phut')) || 0, can = parseFloat(el.getAttribute('data-phut-can')) || 0;
    var d = el.getAttribute('data-diem'), diem = d === null || d === '' ? null : parseFloat(d);
    return can > 0 && phut >= can * NGUONG_GIO && (diem === null || diem >= NGUONG_DIEM);
  }
  var CO = 48, DUNG = 0.55, VONG = 26, MEM = 0.045;   // cỡ · phần đậu hút mật · độ cong · độ mềm (nhỏ = chậm, êm)
  var diem = [], dang = null, dich0 = null, huong = 1, chay = false, tuDau = true;

  function doViTri() {
    var vh = window.innerHeight, sx = window.scrollX, sy = window.scrollY;
    var maxS = Math.max(1, document.documentElement.scrollHeight - vh);
    var r0 = ongNho.getBoundingClientRect();
    diem = [{ x: r0.left + sx, y: r0.top + sy, s: 0, el: null }];
    dich.forEach(function (el) {
      var top = el.getBoundingClientRect().top + sy, x, y;
      var nut = el.classList.contains('viec__muc') ? el.querySelector('.nut') : null;
      if (el === to) {                                      // tổ mật: ong đậu ngay trên cửa tổ
        var rt = toHinh.getBoundingClientRect();
        x = rt.left + sx + rt.width * 0.5 - CO / 2; y = rt.top + sy + rt.width * 0.24 - CO * 0.75;   // ong đậu trên đỉnh tổ sáp, sát nhánh cây
      } else if (nut) {                                            // việc hôm nay: ong đậu lên nút bấm
        var rn = nut.getBoundingClientRect();
        x = rn.right + sx - CO * 0.8; y = rn.top + sy - CO * 0.62;
      } else {                                              // phòng học: ong đậu trên bông hoa
        var anh = el.querySelector('img').getBoundingClientRect();
        x = anh.right + sx - CO * 0.45; y = anh.top + sy - CO * 0.45;
      }
      x = Math.min(x, document.documentElement.clientWidth - CO - 6);   // không tràn mép phải màn hình
      diem.push({ x: x, y: y, s: Math.min(maxS, Math.max(0, top - vh * 0.5)), el: el, nut: nut });
    });
    var BUOC = 90;
    for (var i = 1; i < diem.length; i++) diem[i].s = Math.max(diem[i].s, diem[i - 1].s + BUOC);
    var cuoi = diem[diem.length - 1].s;
    if (cuoi > maxS) {
      var dau = Math.min(diem[1].s, maxS * 0.35), goc = diem[1].s;
      for (var j = 1; j < diem.length; j++) diem[j].s = dau + (diem[j].s - goc) * (maxS - dau) / (cuoi - goc);
    }
    var cham = maxS - 6;                                   // phòng cuối luôn tới được ở đáy trang
    for (var m = diem.length - 1; m >= 1; m--) { diem[m].s = Math.min(diem[m].s, cham); cham = diem[m].s - 1; }
    tinhDich();
    if (!dang) dang = { x: dich0.x, y: dich0.y };
    batDau();
  }

  function em(t) { return t * t * (3 - 2 * t); }            // êm hai đầu: cất cánh chậm, hạ cánh chậm

  var ngung = null, nghi = false;
  function tinhDich() {                                      // vị trí ong NÊN tới theo tay cuộn
    var s = window.scrollY, i = 0;
    while (i < diem.length - 1 && s >= diem[i + 1].s) i++;
    var a = diem[i], b = diem[Math.min(i + 1, diem.length - 1)];
    var t = b === a ? 0 : (s - a.s) / (b.s - a.s);
    var k = em(Math.max(0, Math.min(1, (t - DUNG) / (1 - DUNG))));
    if (nghi) k = k < 0.5 ? 0 : 1;                           // tay cuộn dừng giữa chừng: ong chọn bông gần nhất mà đậu
    dich0 = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * VONG, i: k === 1 ? i + 1 : i };
  }

  var toi = 0, xaNhat = 0, giuDen = 0, truoc = 0;                       // chặng ong vừa đậu · chặng xa nhất · đậu tới lúc nào
  var dungYen = false;
  function khung() {
    if (dungYen) { chay = false; return; }
    var bay = performance.now(), dich1 = dich0;
    if (dich0.i < toi) toi = dich0.i;                        // cuộn ngược: ong bay thẳng về, không ghé lại
    var bo = chi === null && dich0.i - toi >= 2;             // cuộn nhanh vượt chặng: ong vẫn ghé lần lượt từng ô
    if (bo) dich1 = bay < giuDen ? diem[toi] : diem[toi + 1];
    if (chi !== null) dich1 = chi;                     // rê chuột / chạm / Tab vào việc hay phòng nào: ong bay tới đậu đúng chỗ đó
    var dx = dich1.x - dang.x, dy = dich1.y - dang.y;
    var dt = truoc ? Math.min(64, bay - truoc) : 16.7; truoc = bay;
    var mem = 1 - Math.pow(1 - (bo ? 0.17 : chi !== null ? 0.13 : MEM), dt / 16.7);   // theo thời gian thật: máy 60 hay 120 hình/giây đều mượt như nhau
    dang.x += dx * mem; dang.y += dy * mem;                  // lượn đuổi theo; bị cuộn vượt thì bay nhanh hơn để kịp
    if (Math.abs(dx) > 1.2) huong = dx > 0 ? 1 : -1;
    ong.style.transform = 'translate(' + dang.x.toFixed(1) + 'px,' + dang.y.toFixed(1) + 'px)';
    lat.style.transform = 'scaleX(' + (-huong) + ')';        // tệp ong vốn nhìn sang trái

    // ô bừng sáng khi ong đã đậu sát ô đó
    var gan = null;
    for (var n = 1; n < diem.length; n++) {
      if (Math.abs(diem[n].x - dang.x) < 14 && Math.abs(diem[n].y - dang.y) < 14) gan = n;
    }
    for (var q = 1; q < diem.length; q++) {
      var el = diem[q].el;
      el.classList.toggle('ong-hut', q === gan);
      el.classList.toggle('da-hut', q !== gan && q <= xaNhat);
    }
    ong.classList.toggle('dang-hut', gan !== null);
    var duoi = chi === null && dich0.i - (gan === null ? toi : gan) >= 2;    // còn bị tay cuộn bỏ xa: chỉ chạm nhẹ hút mật rồi bay tiếp
    if (gan !== null && gan !== ganTruoc && diem[gan].nut && !duoi) phaoHoa(diem[gan].nut);   // ong chạm nút: pháo hoa nhỏ
    if (gan !== null && diem[gan].el !== to && !diem[gan].el.daLayMat && coMat(diem[gan].el)) { diem[gan].el.daLayMat = true; daGhe++; }   // chỉ ô học thật mới có mật
    if (gan !== null && gan !== ganTruoc) {                  // mỗi chặng ong chạm tới: một câu thoại riêng
      if (diem[gan].el === to) doMat();                      // về tới tổ: đổ mật
      else if (!duoi) noi(loiCua(diem[gan].el), 3400);
    }
    if (gan !== null && gan !== toi) { toi = gan; xaNhat = Math.max(xaNhat, gan); giuDen = bay + (duoi ? 140 : 1300); }
    ganTruoc = gan;
    var oNha = chi === null && window.scrollY < 4 && Math.abs(dx) < 2 && Math.abs(dy) < 2;
    ongNho.style.visibility = oNha ? 'visible' : 'hidden';
    ong.style.opacity = oNha ? '0' : '1';
    if (!oNha && !daChao && window.scrollY > 4) { daChao = true; noi(CHAO, 3800); }   // vừa cất cánh: chào học sinh

    if (bo || Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) requestAnimationFrame(khung);
    else { chay = false; truoc = 0; }
  }

  var ganTruoc = null, MAU = ['#D2A06C', '#F28C7A', '#B9A7E8', '#7CC47F', '#ABDCEE', '#F7C873'];
  function phaoHoa(nut) {                                    // pháo hoa mềm: giọt màu toả ra rồi rơi nhẹ, tắt dần
    nut.classList.remove('nut--ong-cham'); void nut.offsetWidth; nut.classList.add('nut--ong-cham');
    var r = nut.getBoundingClientRect(), cx = r.left + r.width / 2 + window.scrollX, cy = r.top + r.height / 2 + window.scrollY;
    for (var p = 0; p < 34; p++) {
      var hat = document.createElement('span');
      hat.className = 'phao-hat' + (p % 3 === 0 ? ' phao-hat--sao' : '');
      hat.style.left = cx + 'px'; hat.style.top = cy + 'px'; hat.style.background = MAU[p % MAU.length];
      tang.appendChild(hat);
      var goc = (p / 34) * Math.PI * 2 + Math.random() * 0.3, xa = 60 + Math.random() * 80;
      var dx = Math.cos(goc) * xa, dy = Math.sin(goc) * xa * 0.8;
      hat.animate([
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
        { transform: 'translate(calc(-50% + ' + dx * 0.7 + 'px), calc(-50% + ' + dy * 0.7 + 'px)) scale(1)', opacity: 1, offset: 0.35 },
        { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + (dy + 26) + 'px)) scale(.6)', opacity: 0 }
      ], { duration: 1500 + Math.random() * 500, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' })
        .onfinish = (function (h) { return function () { h.remove(); }; })(hat);
    }
  }

  function noi(chu, lau) {                                   // bong bóng lời ong, đi theo ong
    loi.textContent = chu;
    loi.classList.toggle('ben-trai', dang.x > document.documentElement.clientWidth / 2);
    loi.classList.add('hien');
    clearTimeout(henTat); henTat = setTimeout(function () { loi.classList.remove('hien'); }, lau);
  }

  function loiCua(el) { return (el.getAttribute('data-loi') || '').replace(/\{ten\}/g, ten); }

  var goc = to && to.querySelector('.to-mat__goc');
  function nhoGiot(soO) {                                    // giọt mật rơi từ đáy tổ xuống, cây sáng dần rễ → thân → não
    if (!goc) return;
    var giot = document.createElement('span'); giot.className = 'giot-roi'; toHinh.appendChild(giot);
    var rt = toHinh.getBoundingClientRect(), rg = goc.getBoundingClientRect();
    var roi = rg.top + rg.height * 0.9 - (rt.top + rt.width * 0.87);   // rơi xuống tưới đúng rễ cây
    giot.style.top = (rt.width * 0.87 - 7) + 'px';           // bắt đầu đúng ở đầu giọt mật đáy tổ
    giot.animate([
      { transform: 'translateY(0) scale(.6)', opacity: 0 },
      { transform: 'translateY(6px) scale(1)', opacity: 1, offset: 0.2 },
      { transform: 'translateY(' + roi + 'px) scale(.8, 1.15)', opacity: 1, offset: 0.82 },
      { transform: 'translateY(' + (roi + 4) + 'px) scale(.15)', opacity: 0.6 }   // thấm trọn vào rễ, không bắn ra ngoài
    ], { duration: 1050, easing: 'cubic-bezier(.55,0,.85,.45)', fill: 'forwards' }).onfinish = function () {
      giot.remove();
      var tham = document.createElement('span'); tham.className = 'tham-re'; goc.appendChild(tham);   // quầng mật lan khắp bộ rễ
      tham.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0.95 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.7, offset: 0.5 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 0 }],
        { duration: 1400, easing: 'ease-out', fill: 'forwards' }).onfinish = function () { tham.remove(); };
      dongChay();                                            // mật thấm vào rễ rồi chảy ngược lên thân, toả lên não
      goc.style.setProperty('--sang', (soO / nViec).toFixed(3));
      if (soO >= nViec) setTimeout(function () { goc.classList.add('tron'); }, 1400);   // đủ chín ô: cả cây bừng sáng
    };
  }

  function dongChay() {                                      // dòng hạt mật sáng: rễ → thân → não
    for (var h = 0; h < 9; h++) (function (h) {
      var hat = document.createElement('span'); hat.className = 'mach-mat'; goc.appendChild(hat);
      var re = (Math.random() - 0.5) * 70, nao = (Math.random() - 0.5) * 120, cao = 14 + Math.random() * 24;
      hat.animate([
        { left: 'calc(50% + ' + re + 'px)', top: '90%', opacity: 0, transform: 'scale(.5)' },
        { left: 'calc(50% + ' + re * 0.3 + 'px)', top: '78%', opacity: 1, transform: 'scale(1)', offset: 0.22 },
        { left: '50%', top: '60%', opacity: 1, offset: 0.48 },
        { left: '50%', top: '46%', opacity: 1, offset: 0.64 },
        { left: 'calc(50% + ' + nao + 'px)', top: cao + '%', opacity: 0, transform: 'scale(1.3)' }
      ], { duration: 1800, delay: h * 110, easing: 'ease-in-out', fill: 'both' }).onfinish = function () { hat.remove(); };
    })(h);
  }

  function doMat() {                                         // ong đổ từng giọt mật đã hái vào cửa tổ
    // LUẬT GIỌT MẬT (sửa 05/12 sau khi cô thử trên mạng): mật = mọi việc học thật trong ngày, không tuỳ tay cuộn nhanh hay chậm.
    // Việc ong chưa kịp bay ngang vẫn được mang mật về ("mang mật của cả hành trình về").
    dich.forEach(function (el) { if (el !== to && !el.daLayMat && coMat(el)) { el.daLayMat = true; daGhe++; } });
    var moi = daGhe - daDo; noi(loiCua(to), 3400); if (moi <= 0) return;   // về tới tổ: chào tổ trước, rồi mới đổ mật
    var cx = dang.x + CO / 2, cy = dang.y + CO * 0.8;
    var goc0 = daDo;                                         // ô đầu tiên còn trống lúc bắt đầu đổ
    for (var g = 0; g < moi; g++) (function (g) {
      setTimeout(function () {
        var o = oMat[goc0 + g] || oMat[oMat.length - 1], ro = o.getBoundingClientRect();
        var tx = ro.left + ro.width / 2 + window.scrollX - cx, ty = ro.top + ro.height / 2 + window.scrollY - cy;
        var giot = document.createElement('span');
        giot.className = 'giot-mat'; giot.style.left = (cx - 5) + 'px'; giot.style.top = (cy - 6) + 'px';
        tang.appendChild(giot);
        giot.animate([                                       // giọt mật lượn từ ong vào đúng ô sáp của nó
          { transform: 'translate(0,0) scale(.5)', opacity: 0 },
          { transform: 'translate(' + tx * 0.35 + 'px,' + (ty * 0.35 - 14) + 'px) scale(1)', opacity: 1, offset: 0.35 },
          { transform: 'translate(' + tx + 'px,' + ty + 'px) scale(.6)', opacity: 0.2 }
        ], { duration: 800, easing: 'ease-in-out', fill: 'forwards' }).onfinish = function () {
          giot.remove(); daDo++;
          if (demGiot) demGiot.textContent = daDo;
          o.classList.add('day', 'vua-day');
          nhoGiot(daDo);                                     // mật đầy ô → nhỏ giọt xuống cây Trạm Tư Duy
          if (daDo === daGhe) noi(daDo >= nViec ? 'Cảm ơn ' + ten + '! Tổ ong tri thức đã đầy mật.' : 'Tổ của ' + ten + ' đã có ' + daDo + ' ô tri thức đầy mật.', 4200);
        };
      }, g * 230);
    })(g);
  }

  function batDau() { if (!chay) { chay = true; requestAnimationFrame(khung); } }

  // Ong theo tay (cô 05/12): rê chuột, chạm hay Tab tới một việc hôm nay hoặc một phòng học thì ong bay tới đậu ở đó.
  // Rời chuột ra thì ong về lại theo tay cuộn. Trên máy chạm, chạm vào phòng/nút thì ong bay tới đậu rồi mới mở bài.
  var chi = null, henBo = null, chamTay = false;
  function chiVao(el) {
    var k = -1; for (var q = 1; q < diem.length; q++) if (diem[q].el === el) k = q;
    if (k < 0 || dungYen) return;
    clearTimeout(henBo); dungNhac(); chi = diem[k]; batDau();
  }
  function boChi(sau) {
    clearTimeout(henBo);
    henBo = setTimeout(function () { if (chi === null) return; chi = null; toi = Math.min(toi, dich0.i); batDau(); }, sau);
  }
  dich.forEach(function (el) {
    if (el === to) return;
    el.addEventListener('mouseenter', function () { if (!chamTay) chiVao(el); });
    el.addEventListener('mouseleave', function () { if (!chamTay) boChi(700); });
    el.addEventListener('focusin', function () { chiVao(el); });
    el.addEventListener('focusout', function () { boChi(700); });
  });
  // Mở trang: ong rời ô hôm nay, bay tới từng ngày bỏ dở, nhắc nhẹ một câu, rồi về lại ô hôm nay.
  var henNhac = [];
  function dungNhac() { henNhac.forEach(clearTimeout); henNhac = []; ngayBoDo.forEach(function (li) { li.classList.remove('ong-nhac'); }); }
  function diemNgay(li) {
    var rh = ongNho.parentNode.getBoundingClientRect(), ro = ongNho.getBoundingClientRect(), rl = li.getBoundingClientRect();
    return { x: rl.left + window.scrollX + (ro.left - rh.left) + (rl.width - rh.width) / 2, y: rl.top + window.scrollY + (ro.top - rh.top) };
  }
  function nhacNgayBoDo() {
    if (!ngayBoDo.length || window.scrollY > 40 || dungYen) return;
    var t = 700;
    ngayBoDo.forEach(function (li) {
      henNhac.push(setTimeout(function () { chi = diemNgay(li); batDau(); }, t));
      henNhac.push(setTimeout(function () { li.classList.add('ong-nhac'); noi(loiNhac(li), 3600); }, t + 1500));
      henNhac.push(setTimeout(function () { li.classList.remove('ong-nhac'); }, t + 5200));
      t += 5000;
    });
    henNhac.push(setTimeout(function () { chi = null; batDau(); }, t));
  }
  window.addEventListener('load', function () { setTimeout(nhacNgayBoDo, 300); });

  document.addEventListener('pointerdown', function (ev) {
    chamTay = ev.pointerType === 'touch' || ev.pointerType === 'pen';
    if (!chamTay) return;
    var el = ev.target.closest && ev.target.closest('.viec__muc, .phong__luoi a');
    if (el) chiVao(el);
  }, { passive: true });
  document.addEventListener('click', function (ev) {      // máy chạm: đợi ong đậu tới (≈ nửa giây) rồi mới mở liên kết
    if (!chamTay || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    var a = ev.target.closest && ev.target.closest('a'); if (!a) return;
    var el = a.closest('.viec__muc, .phong__luoi a'); if (!el || el.classList.contains('ong-hut')) return;
    ev.preventDefault(); chiVao(el);
    setTimeout(function () { location.href = a.href; }, 550);
  });

  window.addEventListener('scroll', function () {
    if (henNhac.length && window.scrollY > 40) { dungNhac(); chi = null; }
    if (chi !== null) boChi(chamTay ? 0 : 900);
    nghi = false; tinhDich(); batDau();
    clearTimeout(ngung);
    ngung = setTimeout(function () { nghi = true; tinhDich(); batDau(); }, 260);
  }, { passive: true });
  window.addEventListener('resize', doViTri);
  window.addEventListener('load', doViTri);
  giam.addEventListener && giam.addEventListener('change', function () { location.reload(); });
  doViTri();

  // ?xem=tron — chỉ để chụp ảnh duyệt: hiện ngay cảnh cuối tuần theo LUẬT GIỌT MẬT (ô học thật mới có mật)
  if (/[?&]xem=tron/.test(location.search)) window.addEventListener('load', function () {
    setTimeout(function () {
      doViTri(); dungYen = true; document.documentElement.classList.add('xem-tron');
      for (var q = 1; q < diem.length; q++) {
        var el = diem[q].el; el.classList.add('da-hut');
        if (el !== to && coMat(el)) daGhe++;
      }
      daDo = daGhe;
      for (var k = 0; k < daDo && k < oMat.length; k++) oMat[k].classList.add('day');
      if (demGiot) demGiot.textContent = daDo;
      goc.style.setProperty('--sang', (daDo / nViec).toFixed(3));
      if (daDo >= nViec) goc.classList.add('tron');
      var c = diem[diem.length - 1]; dang = { x: c.x, y: c.y };
      ong.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)'; ong.style.opacity = '1'; ongNho.style.visibility = 'hidden';
    }, 300);
  });
})();
