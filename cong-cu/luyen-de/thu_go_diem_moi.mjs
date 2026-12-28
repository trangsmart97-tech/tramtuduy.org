// Thử Gỡ điểm bằng câu mới (QĐ-119, 28/12): máy chủ chấm và lưu, lượt 1, lượt 2, thử thách, hỏi lại sau một tuần.
// Chạy: node thu_go_diem_moi.mjs <REPO cổng> <thư mục dự án> <thư mục luyende> <thư mục ảnh> [chi-may-chu]
import { createRequire } from "module"; import { spawn } from "child_process"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
import { soPhongThi } from "../ho-so/tinh-phong-thi.mjs";
const require = createRequire("/Users/duongthithuytrang/.local/node/lib/node_modules/@playwright/cli/node_modules/playwright-core/package.json");
const { chromium } = require("playwright-core");
const [, , REPO, DA, WEB, OUT, CHI] = process.argv, CONG = process.env.CONG || 8793, GOC = "http://localhost:" + CONG;
const THU = "08 CHỜ ĐĂNG WEB/TUẦN 2", GD = path.join(DA, "07 ĐỀ THI VÀ MỐC/GỠ ĐIỂM"), docT = (t) => JSON.parse(fs.readFileSync(t, "utf8")), doc = (t) => docT(path.join(DA, THU, t));
const MA = (n) => "thu0hocsinh000000000000000" + n, DE = (m) => "tang3-tuan-2-" + m;
fs.mkdirSync(OUT, { recursive: true });
let dat = 0; const loi = [];
const ok = (dk, mo) => { if (dk) dat++; else { loi.push(mo); console.log("HỎNG: " + mo); } };
const mc = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "may_chu.mjs"), REPO, DA, WEB], { env: { ...process.env, CONG, T3_MOI: THU, GO_DIEM: path.join(GD, "nap-go-diem-dot-1.sql") } });
process.on("exit", () => mc.kill());
await new Promise((x, h) => { let ra = ""; const n = (d) => { ra += d; if (ra.includes("san sang")) x(); }; mc.stdout.on("data", n); mc.stderr.on("data", n); mc.on("exit", () => h(new Error("Máy chủ thử dừng: " + ra.slice(-600)))); });
const goi = async (u, than) => { const r = await fetch(GOC + u, { method: "POST", body: JSON.stringify(than) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(u + ": " + d.message); return d; };
const rpc = (ham, than) => goi("/rest/v1/rpc/" + ham, than), lui = (ngay) => goi("/thu/lui", { ngay });

const CAU = docT(path.join(GD, "go-diem-dot-1.json")).cau, DAP = docT(path.join(GD, "go-diem-dot-1.dapan.json")).cau;
const dung = (id) => DAP[id].loai === "chon" ? String(DAP[id].dung) : String(DAP[id].dapAn[0]), sai = (id) => DAP[id].loai === "chon" ? String((DAP[id].dung + 1) % 4) : "987654";
const cuaVai = (kt, vai) => CAU.filter((c) => c.vai === vai && DAP[c.id].diemKT[0] === kt).map((c) => c.id);
const cac = (de, kt) => Object.fromEntries(Object.entries(doc(DE(de) + ".dapan.json").cau).map(([id, d]) => { const s = (d.diemKT || []).some((k) => kt.includes(k));
  return [id, { chac: "chac", giay: 25, ...(d.loai === "chon" ? { chon: s ? (d.dung + 1) % 4 : d.dung } : { dien: s ? "987654" : String((d.dapAn || d.chapNhan)[0]) }) }]; }));
const nop = async (n, de, kt) => { await rpc("ld_t3_bat_dau", { p_ma: MA(n), p_de: DE(de) }); await rpc("ld_t3_nop", { p_ma: MA(n), p_de: DE(de), p_cac: cac(de, kt), p_tu_nop: false }); };
const PHIEU = { "toan-1": ["TO03.3", "TO03.4", "TO03.7"], "tieng-viet-2": ["TV22.3", "TV22.6"], "toan-2": ["TO04.6"], "khoa-hoc-1": ["KH03.5"] };
const deCua = (kt) => DE(Object.keys(PHIEU).find((d) => PHIEU[d].includes(kt)));
for (const [de, kt] of Object.entries(PHIEU)) for (const n of [1, 2, 3]) await nop(n, de, kt);

const xem = (n, kt) => rpc("ld_go_diem", { p_ma: MA(n), p_de: deCua(kt), p_kt: kt });
const tra = (n, kt, dot, cau, lan, t) => rpc("ld_go_tra_loi", { p_ma: MA(n), p_de: deCua(kt), p_kt: kt, p_dot: dot, p_cau: cau, p_lan: lan, p_tra: t });
// Mỗi lần xem Hồ sơ đều tính lại như hàm đối chiếu (doi-chieu-ho-so) rồi so: kho và đối chiếu phải khớp ở mọi chặng gỡ.
let soLanSo = 0; const doiChieu = async (n) => soPhongThi(await rpc("ld_ho_so_diem", { p_ma: MA(n) }), await goi("/thu/doi-chieu", { ma: MA(n) }));
const hoSo = async (n, kt) => { const h = await rpc("ld_ho_so_diem", { p_ma: MA(n) }), l = await doiChieu(n); soLanSo++; if (l.length) ok(false, `đối chiếu Hồ sơ lệch (bạn ${n}, ${kt}): ` + JSON.stringify(l).slice(0, 300)); return h.diemKT.flatMap((b) => b.diem).find((d) => d.ma === kt); };
const luot = async (n, kt, dot, vai, saiO = []) => { let r; for (const id of cuaVai(kt, vai)) { if (saiO.includes(id)) { await tra(n, kt, dot, id, 1, sai(id)); r = await tra(n, kt, dot, id, 2, sai(id)); } else r = await tra(n, kt, dot, id, 1, dung(id)); } return r; };

// ---------- 1. Máy chủ ----------
{ const K = "TO03.3", L1 = cuaVai(K, "luot1"), L2 = cuaVai(K, "luot2");
  let g = await xem(1, K), h = await hoSo(1, K);
  ok(g.co && g.buoc === "lam" && g.dot === 1 && g.cau.map((c) => c.id).join() === L1.join() && g.thuThach.length === 2, "mở điểm: ba câu lượt 1, hai câu thử thách");
  ok(!/"(dapAn|giaiThich|meo|bay|goiMo)"/.test(JSON.stringify(g)), "chưa làm thì không lộ đáp án, gợi ý");
  ok(h.tt === "can" && !h.go && !h.hoi && !h.gapCo, "hồ sơ: đang Cần gỡ");
  let r = await tra(1, K, 1, L1[0], 1, sai(L1[0]));
  ok(!r.cau.dung && !r.cau.xong && r.cau.goiMo && !("dapAn" in r.cau), "sai lần một: có gợi ý, chưa có đáp án");
  r = await tra(1, K, 1, L1[0], 1, sai(L1[0])); ok(r.cau.lan === 1 && !r.cau.xong, "gửi lại cùng lần thử: không tính thành lần hai");
  r = await tra(1, K, 1, L1[0], 1, dung(L1[0])); ok(!r.cau.dung, "không sửa được lần thử đã lưu");
  r = await tra(1, K, 1, L1[0], 2, dung(L1[0])); ok(r.cau.dung && r.cau.xong && r.cau.dapAn && r.cau.giaiThich, "đúng ở lần hai vẫn tính, hiện đáp án và giải thích");
  r = await tra(1, K, 1, L1[0], 3, "1").catch((e) => ({ e })); ok(r.doi || r.e, "không có lần thứ ba");
  r = await tra(1, K, 1, L2[0], 1, dung(L2[0])); ok(r.doi && !r.cau, "chưa tới lượt 2 thì không làm được câu lượt 2");
  await tra(1, K, 1, L1[1], 1, dung(L1[1])); r = await tra(1, K, 1, L1[2], 1, dung(L1[2]));
  ok(r.moi.buoc === "xong" && r.moi.ngayXong && r.moi.ngayHoi, "đúng cả ba: xong, có ngày hỏi lại");
  h = await hoSo(1, K); ok(h.go && h.go.ma === "go-diem" && h.tt === "can" && h.dung === 0 && h.hoi === r.moi.ngayHoi, "hồ sơ: Đã gỡ, kết quả lần đầu giữ nguyên");
  await lui(6); ok((await xem(1, K)).buoc === "xong", "sáu ngày: chưa hỏi lại");
  await lui(1); g = await xem(1, K); ok(g.buoc === "hoiLai" && g.cau.length === 1 && g.cau[0].id === cuaVai(K, "hoiLai")[0], "bảy ngày: hỏi lại một câu");
  ok(!/"(dapAn|giaiThich)"/.test(JSON.stringify(g)), "câu hỏi lại không lộ đáp án");
  const H = g.cau[0].id; await tra(1, K, 1, H, 1, sai(H)); r = await tra(1, K, 1, H, 2, sai(H));
  ok(r.moi.buoc === "lam" && r.moi.dot === 2 && r.moi.hoiSai && r.moi.cau.map((c) => c.id).join() === L2.join(), "hỏi lại chưa đúng: đợt 2, bắt đầu bằng ba câu của lượt kia");
  h = await hoSo(1, K); ok(!h.go && h.hoiSai && !h.hoi, "hồ sơ: về Cần gỡ");
  r = await luot(1, K, 2, "luot2"); h = await hoSo(1, K); ok(r.moi.buoc === "xong" && h.go && !h.hoiSai, "đợt 2 đúng cả ba: lại Đã gỡ");
  await lui(7); r = await tra(1, K, 2, H, 1, dung(H)); ok(r.moi.buoc === "xong" && !r.moi.ngayHoi, "hỏi lại đúng: giữ nhãn, không hỏi nữa");
  h = await hoSo(1, K); ok(h.go && !h.hoi, "hồ sơ: vẫn Đã gỡ"); }
{ const K = "TV22.3", L1 = cuaVai(K, "luot1"), L2 = cuaVai(K, "luot2"), T = cuaVai(K, "thuThach");
  let r = await tra(2, K, 0, T[0], 1, sai(T[0])); r = await tra(2, K, 0, T[0], 2, sai(T[0]));
  let h = await hoSo(2, K); ok(r.cau.xong && r.cau.dapAn !== undefined && !h.go && !h.gapCo && r.moi.dot === 1 && r.moi.buoc === "lam", "thử thách chưa đúng: không đổi nhãn");
  r = await luot(2, K, 1, "luot1", [L1[1]]); ok(r.moi.buoc === "lam" && r.moi.vong === 2 && r.moi.cau.map((c) => c.id).join() === L2.join(), "lượt 1 còn sai: mở ba câu khác");
  ok(!(await hoSo(2, K)).go, "chưa gỡ xong thì hồ sơ vẫn Cần gỡ");
  r = await luot(2, K, 1, "luot2", [L2[2]]); h = await hoSo(2, K); ok(r.moi.buoc === "gapCo" && h.gapCo && !h.go, "sai cả hai lượt: hẹn cô giải cùng");
  r = await tra(2, K, 1, L2[0], 1, dung(L2[0])); ok(r.moi.buoc === "gapCo", "đang hẹn cô thì không làm thêm trong ngày");
  await lui(1); r = await xem(2, K); ok(r.buoc === "lam" && r.dot === 2 && r.lamLai && r.cau[0].id === L2[0] && r.cau[0].lan === 0, "hôm sau: làm được đợt mới");
  await tra(2, K, 0, T[1], 1, dung(T[1])); ok(!(await hoSo(2, K)).go, "thử thách đúng cũng không đổi nhãn"); }
ok(!(await hoSo(3, "TO03.3")).go, "bài của bạn này không lẫn sang bạn khác");
{ const x = await rpc("ld_go_diem", { p_ma: MA(1), p_de: DE("toan-1"), p_kt: "TV22.3" }); ok(x.co === false, "điểm không thuộc phiếu thì không mở");
  const e = await rpc("ld_go_diem", { p_ma: "sai", p_de: DE("toan-1"), p_kt: "TO03.3" }).catch((e) => e); ok(e instanceof Error, "mã sai thì không xem được"); }
{ // Mọi đáp án của 99 câu đều được chấm đúng, qua đúng đường học sinh dùng (câu thử thách đại diện cho bộ chấm)
  let n = 0; for (const kt of ["TO03.4", "TO03.7", "TV22.6", "TO04.6", "KH03.5"]) { for (const id of cuaVai(kt, "thuThach")) { const r = await tra(3, kt, 0, id, 1, dung(id)); n += !r.cau.dung; } const r = await luot(3, kt, 1, "luot1"); n += r.moi.buoc !== "xong"; }
  ok(!n, "năm điểm khác: đáp án đúng được tính đúng, đủ ba câu thì xong"); }
{ // Đối chiếu: bỏ các đợt gỡ khỏi dữ liệu gốc thì phải báo lệch (bài thử đúng là đang so nhãn gỡ)
  const w = await rpc("ld_ho_so_diem", { p_ma: MA(1) }), g = await goi("/thu/doi-chieu", { ma: MA(1) });
  ok(soLanSo >= 9 && g.goDiem.length === 2 && !soPhongThi(w, g).length, `đối chiếu Hồ sơ khớp ở ${soLanSo} chặng gỡ`);
  ok(soPhongThi(w, { ...g, goDiem: [] }).length > 0, "thiếu đợt gỡ thì đối chiếu bắt được"); }
console.log(`Máy chủ: đạt ${dat}, hỏng ${loi.length}`);
if (CHI) process.exit(loi.length ? 1 : 0);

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
// Mỗi cỡ màn một điểm và một bạn riêng nên chạy song song được; việc lùi ngày làm chung sau cùng.
const RIENG = { "may-tinh": ["TO03.7", "TV22.6"], "ipad-doc": ["TV22.3", "TO03.4"], "dien-thoai": ["KH03.5", "TO04.6"] };
const N = 1;
await rpc("ld_go_diem", { p_ma: MA(N), p_de: deCua("TO03.7"), p_kt: "TO03.7" });
await Promise.all(Object.entries(RIENG).map(async ([co, [K, X]]) => {
  const T = (x) => `${co} ${K} · ${x}`;
  let p = await mo(co, N, K); let t = await chu(p, "#man-go");
  ok(co === "dien-thoai" ? /Làm lại/.test(t) && /Mở rộng/.test(t) : /Tự làm 3 câu mới/.test(t) && /2 câu thử thách/.test(t), T("thanh ba bước nói đúng số câu mới")); await hinhThuc(p, T("bước 1")); await chup(p, `${co}-1-xem-lai`);
  await sang(p, 2); await p.waitForSelector("#cau-moi"); const L1 = cuaVai(K, "luot1");
  ok(await idCau(p) === L1[0], T("mở đúng câu đầu của lượt 1")); await hinhThuc(p, T("câu 1")); await chup(p, `${co}-2-cau-moi`);
  await p.click("#moi-tra-loi"); ok(await p.isVisible("#moi-nhac") && !p.goi.includes("ld_go_tra_loi"), T("chưa trả lời thì chỉ nhắc, không gửi"));
  // Bản nháp: đổi bước, rồi tải lại trang, câu đang làm vẫn còn
  await dien(p, sai(L1[0])); await sang(p, 1); await sang(p, 2);
  const con = async () => DAP[L1[0]].loai === "chon" ? await p.getAttribute(`[data-moi-pa="${sai(L1[0])}"]`, "aria-pressed") === "true" : await p.inputValue("#moi-o") === sai(L1[0]);
  ok(await con(), T("đổi bước không mất câu đang làm")); await p.reload(); await p.waitForSelector("#cau-moi"); ok(await con(), T("tải lại trang vẫn còn câu đang làm"));
  // Sai lần 1, đúng lần 2
  await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-bao .go-bao.s"); t = await chu(p, "#cau-moi");
  ok(/còn một lần thử nữa/.test(t) && /Gợi ý: /.test(t) && !/Đáp án/.test(t), T("sai lần 1: có gợi ý, chưa hiện đáp án")); await hinhThuc(p, T("sai lần 1")); await chup(p, `${co}-3-sai-lan-1`);
  await traTrang(p, true); await p.waitForSelector("#moi-bao .go-bao.d"); ok(/Câu tiếp theo/.test(await chu(p, "#cau-moi")), T("đúng lần 2: khen, có nút câu tiếp")); await hinhThuc(p, T("đúng lần 2")); await chup(p, `${co}-4-dung-lan-2`);
  // Tải lại lúc đang đọc lời giải: đi tiếp đúng câu 2
  await p.reload(); await p.waitForSelector("#cau-moi"); ok(await idCau(p) === L1[1], T("tải lại trang thì đi tiếp câu 2, không làm lại câu 1"));
  await traTrang(p, true); await p.click("#moi-tiep"); ok(await idCau(p) === L1[2], T("bấm Câu tiếp theo tới câu 3"));
  await traTrang(p, true); await p.click("#moi-tiep"); t = await chu(p, "#man-go");
  ok(/đúng cả 3 câu mới/.test(t) && /Đã gỡ/.test(t) && /Kiên hỏi lại bạn 1 câu/.test(t), T("đúng cả ba: màn Đã gỡ, có ngày hỏi lại")); await hinhThuc(p, T("Đã gỡ")); await chup(p, `${co}-5-da-go`);
  ok(!!(await hoSo(N, K)).go, T("hồ sơ đã đổi sang Đã gỡ"));
  // Mở rộng: sai một câu thử thách
  await sang(p, 3); await p.waitForSelector("#cau-moi"); t = await chu(p, "#man-go"); ok(!/nếu thích/i.test(t) && /Thử trong một bài khác/.test(t) && await p.locator("#man-go .nut.chinh").count() === 1, T("Mở rộng: thử thách trước, một nút chính")); await hinhThuc(p, T("Mở rộng")); await chup(p, `${co}-6-thu-thach`);
  await traTrang(p, false); const id = await idCau(p); await dien(p, DAP[id].loai === "chon" ? String((DAP[id].dung + 2) % 4) : "987"); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-bao .go-bao.g");
  ok(/Đáp án/.test(await chu(p, "#cau-moi")), T("sai hai lần: hiện đáp án và lời giải")); await hinhThuc(p, T("sai lần 2")); await chup(p, `${co}-7-sai-hai-lan`);
  await p.click("#moi-tiep"); await traTrang(p, true); await p.click("#moi-tiep"); ok(/đã làm xong thử thách/.test(await chu(p, "#man-go")) && !!(await hoSo(N, K)).go, T("thử thách sai một câu: vẫn Đã gỡ")); await chup(p, `${co}-8-xong-thu-thach`); await p.context().close();
  // Điểm thứ hai: mất mạng một lần rồi sai hai lượt
  let hong = true; p = await mo(co, N, X, "", (q) => q.route("**/rpc/ld_go_tra_loi", (r) => hong ? r.abort() : r.continue())); const T2 = (x) => `${co} ${X} · ${x}`;
  await sang(p, 2); await p.waitForSelector("#cau-moi"); const d0 = await idCau(p); await dien(p, sai(d0)); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-nhac:not([hidden])");
  const giu = DAP[d0].loai === "chon" ? await p.getAttribute(`[data-moi-pa="${sai(d0)}"]`, "aria-pressed") === "true" : await p.inputValue("#moi-o") === sai(d0);
  ok(/vẫn còn đây/.test(await chu(p, "#moi-nhac")) && giu, T2("mất mạng: nói rõ, giữ câu trả lời")); await chup(p, `${co}-9-mat-mang`); hong = false;
  const saiCa = async () => { for (let i = 0; i < 3; i++) { const c = await idCau(p); await traTrang(p, false); await p.waitForSelector("#moi-bao .go-bao.s"); await dien(p, DAP[c].loai === "chon" ? String((DAP[c].dung + 2) % 4) : "987"); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-tiep"); await p.click("#moi-tiep"); } };
  await saiCa(); ok(await idCau(p) === cuaVai(X, "luot2")[0] && /câu khác/.test(await chu(p, "#man-go")), T2("lượt 1 sai: mở ba câu khác")); await chup(p, `${co}-10-luot-hai`);
  await saiCa(); t = await chu(p, "#man-go"); ok(/cô Nguyên giải cùng bạn/.test(t) && /làm lại được/.test(t), T2("sai hai lượt: hẹn cô Nguyên")); await hinhThuc(p, T2("hẹn cô")); await chup(p, `${co}-11-hen-co`); await p.context().close();
  // Ba mẹ: xem được, không ghi, không nút trả lời
  for (const [k, ten] of [[K, "da-go"], [X, "hen-co"]]) { p = await mo(co, N, k, "&xem=ba-me");
    for (const n of [1, 2, 3]) { await sang(p, n); await p.waitForTimeout(150); ok(!(await p.locator("#moi-tra-loi, #moi-o, [data-moi-pa], #go-tra-loi").count()), `${co} ${k} ba mẹ bước ${n}: không nút trả lời`); await hinhThuc(p, `${co} ${k} ba mẹ bước ${n}`); if (n === 2) await chup(p, `${co}-12-ba-me-${ten}`); }
    ok(!/\bbạn\b/i.test((await chu(p, "#go-than")).replace(/Trạm Tư Duy/g, "")) && !p.goi.includes("ld_go_tra_loi"), `${co} ${k} ba mẹ: lời gọi con, không ghi gì`); await p.context().close(); }
}));
{ // Một tuần sau: hỏi lại. Máy tính trả lời đúng, điện thoại trả lời sai.
  await lui(7);
  let p = await mo("may-tinh", N, "TO03.7"), t; await p.waitForSelector("#cau-moi"); t = await chu(p, "#man-go"); ok(/Đến hẹn hỏi lại 1 câu/.test(t) && /Kiên hỏi lại 1 câu/.test(t), "một tuần sau: tự mở câu hỏi lại"); await hinhThuc(p, "hỏi lại"); await chup(p, "may-tinh-13-hoi-lai");
  await traTrang(p, true); await p.click("#moi-tiep"); ok(/vẫn nhớ cách làm/.test(await chu(p, "#man-go")), "hỏi lại đúng: khen, giữ Đã gỡ"); await chup(p, "may-tinh-14-hoi-lai-dung"); await p.context().close();
  p = await mo("dien-thoai", N, "KH03.5"); await p.waitForSelector("#cau-moi"); const c = await traTrang(p, false); await p.waitForSelector("#moi-bao .go-bao.s"); await dien(p, DAP[c].loai === "chon" ? String((DAP[c].dung + 2) % 4) : "987"); await p.click("#moi-tra-loi"); await p.waitForSelector("#moi-tiep"); await p.click("#moi-tiep");
  ok(/Câu hỏi lại chưa đúng/.test(await chu(p, "#man-go")) && !(await hoSo(N, "KH03.5")).go, "hỏi lại sai: về Cần gỡ, ba câu khác"); await chup(p, "dien-thoai-15-hoi-lai-sai"); await p.context().close();
  // Kho chưa có hàm mới, và lấy câu mới bị mất mạng
  p = await mo("may-tinh", 2, "TO03.4", "", (q) => q.route("**/rpc/ld_go_diem", (r) => r.fulfill({ status: 404, contentType: "application/json", body: '{"code":"PGRST202","message":"x"}' }))); await sang(p, 2); ok(await p.locator("#go-tra-loi").count() === 1, "kho chưa có câu mới: vẫn làm lại theo cách cũ"); await p.context().close();
  let h = true; p = await mo("may-tinh", 2, "TO03.4", "", (q) => q.route("**/rpc/ld_go_diem", (r) => h ? r.abort() : r.continue())); await sang(p, 2); ok(/chưa lấy được câu mới/.test(await chu(p, "#man-go")), "chưa lấy được câu mới: nói rõ"); h = false; await p.click("#go-tai-moi"); await p.waitForSelector("#cau-moi"); ok(true, "Thử lại thì lấy được"); await p.context().close(); }
{ // Câu điền: giữ phím Enter hoặc bấm lại đúng câu trả lời vừa sai thì không mất lần thử thứ hai
  const p = await mo("may-tinh", 2, "TO03.3"); await sang(p, 2); await p.waitForSelector("#moi-o"); const id = await idCau(p), lanGui = () => p.goi.filter((x) => x === "ld_go_tra_loi").length;
  await p.fill("#moi-o", "987654"); await p.focus("#moi-o"); await p.keyboard.down("Enter"); await p.waitForSelector("#moi-bao .go-bao.s"); await p.focus("#moi-o");
  for (let i = 0; i < 5; i++) await p.keyboard.down("Enter"); await p.keyboard.up("Enter"); await p.waitForTimeout(300);
  ok(lanGui() === 1 && await idCau(p) === id && await p.locator("#moi-o").count() === 1, "giữ phím Enter: chỉ gửi một lần");
  if (await p.inputValue("#moi-o") !== "987654") await p.fill("#moi-o", "987654"); await p.click("#moi-tra-loi"); await p.waitForTimeout(300);
  ok(lanGui() === 1 && /vừa thử rồi/.test(await p.innerText("#moi-nhac")), "bấm lại câu trả lời cũ: được nhắc, không mất lần thử");
  await p.fill("#moi-o", dung(id)); ok(!(await p.isVisible("#moi-nhac")), "sửa chữ thì lời nhắc ẩn đi"); await p.press("#moi-o", "Enter"); await p.waitForSelector("#moi-tiep");
  ok(lanGui() === 2 && await p.locator("#moi-bao .go-bao.d").count() === 1, "sửa lại rồi gửi được, đúng ở lần hai"); await p.context().close(); }
await b.close(); console.log(`Tất cả: đạt ${dat}, hỏng ${loi.length}`); process.exit(loi.length ? 1 : 0);

