// Thử Gỡ điểm bằng bộ gọn 5 câu (cô chọn 28/12): ba câu làm lại, một thử thách, một hỏi lại; không có lượt 2.
// TUAN=1: chỉ thử máy chủ với các điểm của tuần 1 (mọi câu, đáp án đúng đều được tính đúng).
// Chạy: node thu_go_diem_bo_gon.mjs <REPO cổng> <thư mục dự án> <thư mục luyende> <thư mục ảnh> [chi-may-chu]
import { createRequire } from "module"; import { spawn } from "child_process"; import fs from "fs"; import path from "path"; import os from "os"; import { fileURLToPath } from "url";
import { soPhongThi } from "../ho-so/tinh-phong-thi.mjs";
const require = createRequire("/Users/duongthithuytrang/.local/node/lib/node_modules/@playwright/cli/node_modules/playwright-core/package.json");
const { chromium } = require("playwright-core");
const [, , REPO, DA, WEB, OUT, CHI] = process.argv, CONG = process.env.CONG || 8797, GOC = "http://localhost:" + CONG;
// Đề tuần 1 trên máy chưa gắn mã điểm kiến thức (kho thật có từ 20261221000002): ghép danhMuc và diemKT vào bản sao tạm.
function thuTuan1() {
  const goc = path.join(DA, "08 CHỜ ĐĂNG WEB/TUẦN 1"), tam = fs.mkdtempSync(path.join(os.tmpdir(), "tuan-1-")); fs.cpSync(goc, tam, { recursive: true });
  for (const [de, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(DA, "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN DE HOC SINH/do-phu-tang3/ma-diem-kt/tuan-1.json"), "utf8")))) {
    const t = path.join(tam, de + ".dapan.json"), a = JSON.parse(fs.readFileSync(t, "utf8")); a.danhMuc = v.danhMuc;
    for (const [c, m] of Object.entries(v.cau)) a.cau[c].diemKT = m; fs.writeFileSync(t, JSON.stringify(a));
    const u = path.join(tam, de + ".json"), d = JSON.parse(fs.readFileSync(u, "utf8")); d.diemKT = v.danhMuc.map(({ ma, ten, trongTam }) => ({ ma, ten, trongTam })); fs.writeFileSync(u, JSON.stringify(d)); }
  return tam;
}
const TUAN = Number(process.env.TUAN || 2), THU = TUAN === 1 ? thuTuan1() : path.join(DA, "08 CHỜ ĐĂNG WEB/TUẦN " + TUAN), GD = path.join(DA, "07 ĐỀ THI VÀ MỐC/GỠ ĐIỂM"), docT = (t) => JSON.parse(fs.readFileSync(t, "utf8")), doc = (t) => docT(path.join(THU, t));
const MA = (n) => "thu0hocsinh000000000000000" + n, DE = (m) => "tang3-tuan-" + TUAN + "-" + m;
fs.mkdirSync(OUT, { recursive: true });
let dat = 0; const loi = [];
const ok = (dk, mo) => { if (dk) dat++; else { loi.push(mo); console.log("HỎNG: " + mo); } };
// Nạp cả hai đợt như kho thật: điểm 9 câu và điểm 5 câu nằm cạnh nhau.
const NAP = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "go-diem-")), "nap.sql"); fs.writeFileSync(NAP, [1, 2].map((d) => fs.readFileSync(path.join(GD, `nap-go-diem-dot-${d}.sql`), "utf8")).join("\n"));
const mc = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "may_chu.mjs"), REPO, DA, WEB], { env: { ...process.env, CONG, T3_MOI: THU, GO_DIEM: NAP } });
process.on("exit", () => mc.kill());
await new Promise((x, h) => { let ra = ""; const n = (d) => { ra += d; if (ra.includes("san sang")) x(); }; mc.stdout.on("data", n); mc.stderr.on("data", n); mc.on("exit", () => h(new Error("Máy chủ thử dừng: " + ra.slice(-600)))); });
const goi = async (u, than) => { const r = await fetch(GOC + u, { method: "POST", body: JSON.stringify(than) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(u + ": " + d.message); return d; };
const rpc = (ham, than) => goi("/rest/v1/rpc/" + ham, than), lui = (ngay) => goi("/thu/lui", { ngay });

const CAU = [1, 2].flatMap((d) => docT(path.join(GD, `go-diem-dot-${d}.json`)).cau), DAP = Object.assign({}, ...[1, 2].map((d) => docT(path.join(GD, `go-diem-dot-${d}.dapan.json`)).cau));
const dung = (id) => DAP[id].loai === "chon" ? String(DAP[id].dung) : String(DAP[id].dapAn[0]), sai = (id) => DAP[id].loai === "chon" ? String((DAP[id].dung + 1) % 4) : "987654";
const cuaVai = (kt, vai) => CAU.filter((c) => c.vai === vai && DAP[c.id].diemKT[0] === kt).map((c) => c.id);
const cac = (de, kt) => Object.fromEntries(Object.entries(doc(DE(de) + ".dapan.json").cau).map(([id, d]) => { const s = (d.diemKT || []).some((k) => kt.includes(k));
  return [id, { chac: "chac", giay: 25, ...(d.loai === "chon" ? { chon: s ? (d.dung + 1) % 4 : d.dung } : { dien: s ? "987654" : String((d.dapAn || d.chapNhan)[0]) }) }]; }));
const nop = async (n, de, kt) => { await rpc("ld_t3_bat_dau", { p_ma: MA(n), p_de: DE(de) }); await rpc("ld_t3_nop", { p_ma: MA(n), p_de: DE(de), p_cac: cac(de, kt), p_tu_nop: false }); };
const PHIEU = TUAN === 1 ? { "toan-1": [], "toan-2": [], "tieng-viet-1": [], "tieng-viet-2": [] } : { "toan-1": ["TO03.2", "TO03.3"], "tieng-viet-1": ["TV02.4"], "tieng-viet-2": ["TV22.1"], "dia-ly-1": ["DL01.2", "DL02.2", "DL02.3"], "khoa-hoc-1": ["KH03.3", "KH03.4", "KH03.6"], "tieng-anh-1": ["TA02.2", "TA02.3", "TA02.8"] };
if (TUAN === 1) for (const k of new Set(CAU.map((c) => DAP[c.id].diemKT[0]))) { const de = Object.keys(PHIEU).find((d) => Object.values(doc(DE(d) + ".dapan.json").cau).some((x) => (x.diemKT || []).includes(k))); if (de && !cuaVai(k, "luot2").length) PHIEU[de].push(k); }
const deCua = (kt) => DE(Object.keys(PHIEU).find((d) => PHIEU[d].includes(kt)));
for (const [de, kt] of Object.entries(PHIEU)) for (const n of [1, 2, 3]) await nop(n, de, kt);

const xem = (n, kt) => rpc("ld_go_diem", { p_ma: MA(n), p_de: deCua(kt), p_kt: kt });
const tra = (n, kt, dot, cau, lan, t) => rpc("ld_go_tra_loi", { p_ma: MA(n), p_de: deCua(kt), p_kt: kt, p_dot: dot, p_cau: cau, p_lan: lan, p_tra: t });
// Mỗi lần xem Hồ sơ đều tính lại như hàm đối chiếu (doi-chieu-ho-so) rồi so: kho và đối chiếu phải khớp ở mọi chặng gỡ.
let soLanSo = 0; const doiChieu = async (n) => soPhongThi(await rpc("ld_ho_so_diem", { p_ma: MA(n) }), await goi("/thu/doi-chieu", { ma: MA(n) }));
const hoSo = async (n, kt) => { const h = await rpc("ld_ho_so_diem", { p_ma: MA(n) }), l = await doiChieu(n); soLanSo++; if (l.length) ok(false, `đối chiếu Hồ sơ lệch (bạn ${n}, ${kt}): ` + JSON.stringify(l).slice(0, 300)); return h.diemKT.flatMap((b) => b.diem).find((d) => d.ma === kt); };
const luot = async (n, kt, dot, vai, saiO = []) => { let r; for (const id of cuaVai(kt, vai)) { if (saiO.includes(id)) { await tra(n, kt, dot, id, 1, sai(id)); r = await tra(n, kt, dot, id, 2, sai(id)); } else r = await tra(n, kt, dot, id, 1, dung(id)); } return r; };

// ---------- 1. Máy chủ ----------
const GON = Object.values(PHIEU).flat().filter((k) => !cuaVai(k, "luot2").length); ok(GON.length === (TUAN === 1 ? 8 : 12), `tuần ${TUAN}: số điểm bộ gọn ${GON.length}: ${GON}`);
if (TUAN !== 1) { const K = "TO03.2", L1 = cuaVai(K, "luot1"), T = cuaVai(K, "thuThach"), g = await xem(1, K), h = await hoSo(1, K);
  ok(g.co && g.buoc === "lam" && g.dot === 1 && g.vong === 1 && g.cau.map((c) => c.id).join() === L1.join() && L1.length === 3 && g.thuThach.length === 1, "mở điểm: ba câu làm lại, một câu thử thách");
  ok(!/"(dapAn|giaiThich|meo|bay|goiMo)"/.test(JSON.stringify(g)), "chưa làm thì không lộ đáp án, gợi ý"); ok(h.tt === "can" && !h.go && !h.gapCo, "hồ sơ: đang Cần gỡ");
  let r = await luot(1, K, 1, "luot1", [L1[1]]), h2 = await hoSo(1, K); ok(r.moi.buoc === "gapCo" && r.moi.vong === 1 && h2.gapCo && !h2.go, "sai một câu: hẹn cô ngay, không mở lượt rỗng");
  r = await tra(1, K, 1, L1[0], 1, dung(L1[0])).catch((e) => ({ e })); ok(r.e || r.doi || r.moi.buoc === "gapCo", "đang hẹn cô thì không làm thêm trong ngày");
  await tra(1, K, 0, T[0], 1, dung(T[0])); ok(!(await hoSo(1, K)).go, "thử thách đúng không đổi nhãn");
  await lui(1); r = await xem(1, K); ok(r.buoc === "lam" && r.dot === 2 && r.lamLai && r.cau.map((c) => c.id).join() === L1.join() && r.cau.every((c) => !c.lan), "hôm sau: làm lại từ đầu đúng ba câu ấy");
  ok(!/"(dapAn|giaiThich|meo|bay|goiMo)"/.test(JSON.stringify(r.cau)), "đợt mới: không lộ đáp án đợt trước");
  // Sai thêm lần nữa vẫn hẹn cô, rồi hôm sau đúng cả ba
  r = await luot(1, K, 2, "luot1", [L1[0]]); ok(r.moi.buoc === "gapCo" && r.moi.dot === 2, "đợt hai còn sai: lại hẹn cô"); await hoSo(1, K);
  await lui(1); r = await luot(1, K, 3, "luot1"); h2 = await hoSo(1, K); ok(r.moi.buoc === "xong" && h2.go && !h2.gapCo && r.moi.ngayHoi, "đúng cả ba: Đã gỡ, có ngày hỏi lại");
  await lui(6); ok((await xem(1, K)).buoc === "xong", "sáu ngày: chưa tới hẹn"); await lui(1); r = await xem(1, K); ok(r.buoc === "hoiLai" && r.cau.length === 1 && r.cau[0].id === cuaVai(K, "hoiLai")[0], "bảy ngày: hỏi lại một câu");
  r = await luot(1, K, r.dot, "hoiLai", cuaVai(K, "hoiLai")); h2 = await hoSo(1, K); ok(r.moi.buoc === "lam" && r.moi.hoiSai && r.moi.cau.map((c) => c.id).join() === L1.join() && r.moi.cau.every((c) => !c.lan) && !h2.go, "hỏi lại sai: về Cần gỡ, làm lại ba câu ấy, không rỗng");
  r = await luot(1, K, r.moi.dot, "luot1"); ok(r.moi.buoc === "xong" && (await hoSo(1, K)).go, "làm lại đúng cả ba: Đã gỡ"); }
{ let n = 0; for (const K of GON) { const h = cuaVai(K, "hoiLai"), t = cuaVai(K, "thuThach"); let r = await tra(3, K, 0, t[0], 1, dung(t[0])); n += !r.cau.dung; r = await luot(3, K, 1, "luot1"); n += r.moi.buoc !== "xong"; }
  await lui(7); for (const K of GON) { const r = await xem(3, K), q = await luot(3, K, r.dot, "hoiLai"); n += r.buoc !== "hoiLai" || q.moi.buoc !== "xong"; await hoSo(3, K); }
  ok(!n, `${GON.length} điểm: cả ${GON.length * 5} câu, đáp án đúng đều được tính đúng — hỏng ${n}`); }
if (TUAN !== 1) { const K = "TO03.3", r = await luot(2, K, 1, "luot1", [cuaVai(K, "luot1")[0]]); ok(r.moi.vong === 2 && r.moi.cau.map((c) => c.id).join() === cuaVai(K, "luot2").join(), "điểm 9 câu vẫn có lượt hai như cũ"); }
console.log(`Máy chủ: đạt ${dat}, hỏng ${loi.length}; so đối chiếu ${soLanSo} lần`);
if (TUAN === 1) console.log("Đã thử: " + GON);
if (CHI || TUAN === 1) process.exit(loi.length ? 1 : 0);

// ---------- Phần trang: học sinh và ba mẹ bấm thật trên ba cỡ màn ----------
let b; try { b = await chromium.launch({ channel: "chrome" }); } catch { b = await chromium.launch(); }
const CO = { "may-tinh": [1280, 800, false], "ipad-doc": [768, 1024, true], "dien-thoai": [360, 740, true] };
async function mo(co, n, kt, them = "", chan) {
  const [w, h, cham] = CO[co], ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: cham }), p = await ctx.newPage();
  p.on("pageerror", (e) => ok(false, `${co} ${kt}: lỗi JS ${e.message}`));
  await p.route((u) => u.origin !== GOC, (r) => r.abort());
  if (chan) await chan(p);
  p.goi = []; p.on("request", (r) => { const m = r.url().match(/rpc\/(\w+)/); if (m) p.goi.push(m[1]); });
  await p.goto(`${GOC}/tang3.html?de=${deCua(kt)}&ma=${MA(n)}&diem=${kt}${them}`); await p.waitForSelector("#man-go");
  await p.waitForFunction(() => !/Đang lấy|đang lấy/.test(document.querySelector("#man-go").innerText)); await p.waitForTimeout(250); return p;
}
const chu = (p, s = "body") => p.innerText(s), chup = (p, ten) => p.screenshot({ path: path.join(OUT, ten + ".png"), fullPage: true });
async function hinhThuc(p, t) {
  const r = await p.evaluate(() => ({ tran: document.documentElement.scrollWidth - innerWidth,
    nho: [...document.querySelectorAll("#man-go button, #man-go a, #man-go summary")].map((e) => [e.innerText.trim().slice(0, 20), e.getBoundingClientRect()]).filter(([, k]) => k.width && (k.height < 43.5 || k.width < 43.5)).map(([n, k]) => `${n} ${Math.round(k.width)}×${Math.round(k.height)}`) }));
  ok(r.tran <= 0, `${t}: không tràn ngang`); ok(!r.nho.length, `${t}: ô chạm đủ 44px — ${r.nho.join(", ")}`);
  const c = await chu(p, "#man-go"); ok(!/undefined|NaN|null|\[object|lệnh đề|kẹt|%/.test(c), `${t}: lời sạch — ${(c.match(/.{0,30}(undefined|NaN|null|\[object|lệnh đề|kẹt|%).{0,20}/) || [""])[0]}`);
}
const sang = (p, n) => p.locator(`[data-buoc="${n}"]`).first().click();
const idCau = (p) => p.getAttribute("#cau-moi", "data-cau");
async function dien(p, t) { const id = await idCau(p); if (DAP[id].loai === "chon") await p.locator(`[data-moi-pa="${t}"]`).click(); else await p.fill("#moi-o", t); }
async function traTrang(p, dungKhong) { const id = await idCau(p); await dien(p, dungKhong ? dung(id) : sai(id)); await p.click("#moi-tra-loi"); await p.waitForFunction(() => { const n = document.querySelector("#moi-tra-loi"); return !n || !n.disabled; }); return id; }
const RIENG = { "may-tinh": ["DL02.2", "TO03.2"], "ipad-doc": ["KH03.4", "DL02.3"], "dien-thoai": ["TV22.1", "TA02.2"] }, N = 2;
await Promise.all(Object.entries(RIENG).map(async ([co, [K, X]]) => {
  const T = (x) => `${co} ${K} · ${x}`, L1 = cuaVai(K, "luot1"); let p = await mo(co, N, K), t = await chu(p, "#man-go");
  ok(co === "dien-thoai" || /Tự làm 3 câu mới/.test(t) && /1 câu thử thách/.test(t), T("thanh ba bước nói đúng số câu")); await hinhThuc(p, T("bước 1"));
  await sang(p, 2); await p.waitForSelector("#cau-moi"); ok(await idCau(p) === L1[0], T("mở câu đầu")); await hinhThuc(p, T("câu 1")); await chup(p, `${co}-1-cau-moi`);
  for (let i = 0; i < 3; i++) { await traTrang(p, true); await p.click("#moi-tiep"); } t = await chu(p, "#man-go"); ok(/đúng cả 3 câu mới/.test(t) && /Đã gỡ/.test(t), T("Đã gỡ")); await hinhThuc(p, T("Đã gỡ"));
  await sang(p, 3); await p.waitForSelector("#cau-moi"); t = await chu(p, "#man-go"); ok(/Câu này khó hơn một chút/.test(t) && !/Hai câu|Các câu/.test(t), T("Mở rộng: lời cho một câu")); await hinhThuc(p, T("Mở rộng")); await chup(p, `${co}-2-mo-rong`);
  await traTrang(p, true); await p.click("#moi-tiep"); t = await chu(p, "#man-go"); ok(/Bạn chinh phục câu thử thách, tuyệt vời!/.test(t), T("xong thử thách")); await hinhThuc(p, T("xong thử thách")); await chup(p, `${co}-3-xong-thu-thach`); await p.context().close();
  const T2 = (x) => `${co} ${X} · ${x}`; p = await mo(co, N, X); await sang(p, 2); await p.waitForSelector("#cau-moi");
  for (let i = 0; i < 3; i++) { const c = await idCau(p); await traTrang(p, false); await p.waitForSelector("#moi-bao .go-bao.s"); await dien(p, DAP[c].loai === "chon" ? String((DAP[c].dung + 2) % 4) : "987"); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-tiep"); await p.click("#moi-tiep"); }
  t = await chu(p, "#man-go"); ok(/cô Nguyên giải cùng bạn/.test(t) && /làm lại được/.test(t) && !/hai lượt|câu khác/.test(t), T2("còn câu sai: hẹn cô Nguyên, không nhắc hai lượt")); await hinhThuc(p, T2("hẹn cô")); await chup(p, `${co}-4-hen-co`);
  console.log(`${co} hẹn cô: ` + t.replace(/\s+/g, " ").slice(0, 700)); await p.context().close();
  for (const k of [K, X]) { p = await mo(co, N, k, "&xem=ba-me"); await sang(p, 2); await p.waitForTimeout(150); t = await chu(p, "#go-than"); if (k === X) { ok(/Con đã làm 3 câu mới, còn câu chưa đúng/.test(t) && !/hai lượt/.test(t), T2("ba mẹ: lời đúng bộ gọn")); await chup(p, `${co}-5-ba-me`); }
    ok(!(await p.locator("#moi-tra-loi, #moi-o, [data-moi-pa]").count()) && !/\bbạn\b/i.test(t), `${co} ${k} ba mẹ: chỉ xem, gọi con`); await hinhThuc(p, `${co} ${k} ba mẹ`); await p.context().close(); }
}));
{ await lui(7); let p = await mo("may-tinh", N, "DL02.2"); await p.waitForSelector("#cau-moi"); const c = await traTrang(p, false); await p.waitForSelector("#moi-bao .go-bao.s"); await dien(p, DAP[c].loai === "chon" ? String((DAP[c].dung + 2) % 4) : "987"); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-tiep"); await p.click("#moi-tiep");
  const t = await chu(p, "#man-go"); ok(/Câu hỏi lại chưa đúng/.test(t) && !(await hoSo(N, "DL02.2")).go, "hỏi lại sai trên trang"); console.log("hỏi lại sai: " + t.replace(/\s+/g, " ").slice(0, 700)); await chup(p, "may-tinh-6-hoi-lai-sai"); await p.context().close();
  p = await mo("dien-thoai", N, "TA02.2"); await sang(p, 2); await p.waitForSelector("#cau-moi"); const u = await chu(p, "#man-go"); ok(await idCau(p) === cuaVai("TA02.2", "luot1")[0], "sau hẹn cô: làm lại được từ câu đầu"); console.log("sau hẹn cô: " + u.replace(/\s+/g, " ").slice(0, 500)); await chup(p, "dien-thoai-7-lam-lai"); await p.context().close(); }
await b.close(); console.log(`Tất cả: đạt ${dat}, hỏng ${loi.length}`); process.exit(loi.length ? 1 : 0);
