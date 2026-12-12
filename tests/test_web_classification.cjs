const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");

const source = fs.readFileSync("public/js/app.js", "utf8");
const start = source.indexOf("function mapCocoToProposalClass(");
const end = source.indexOf("\n}", source.indexOf("function hasClearLabeledBody", start)) + 2;
assert.ok(start >= 0 && end > start);
const mapClass = vm.runInNewContext(`${source.slice(start, end)}; mapCocoToProposalClass`);

const stats = {
  fgRatio: 0.8, blueRatio: 0, coolTintRatio: 0,
  greyMetallicRatio: 0, aspectRatio: 1.6, whiteRatio: 0,
  meanSat: 0.4, greenRatio: 0, colorfulRatio: 0.2
};

assert.equal(mapClass("bottle", stats), null, "bahan botol yang tidak jelas tidak boleh disebut plastik");
assert.equal(mapClass("bottle", { ...stats, blueRatio: 0.3 }), "botol_plastik");
assert.equal(mapClass("wine glass", stats), "kaca", "gelas kaca masuk kelas kaca, bukan botol plastik");
assert.equal(mapClass("banana", stats), "sampah_organik", "pisang termasuk sampah organik");
assert.equal(mapClass("book", { ...stats, colorfulRatio: 0.8 }), null, "buku bukan sachet");
assert.equal(mapClass("handbag", stats), null, "tas tidak otomatis kantong plastik");
assert.equal(mapClass("potted plant", stats), "sampah_organik");

const clearGrey = { ...stats, greyMetallicRatio: 0.55, coolTintRatio: 0.45 };
assert.equal(mapClass("cup", clearGrey), "gelas_plastik", "gelas plastik bening bukan kaleng");
assert.equal(mapClass("cup", { ...stats, greyMetallicRatio: 0.55 }), "gelas_plastik", "abu-abu sedang belum cukup untuk kaleng");
assert.equal(mapClass("cup", { ...stats, greyMetallicRatio: 0.8, colorfulRatio: 0.05 }), "kaleng_logam");
assert.equal(mapClass("cup", { ...stats, whiteRatio: 0.7, meanSat: 0.05 }), "styrofoam");
assert.equal(mapClass("bowl", stats), "wadah_makanan");
// Diubah: kertas_kardus kini butuh bukti cokelat/krem dominan (brownRatio), bukan sekadar tidak mencolok
assert.equal(mapClass("book", { ...stats, colorfulRatio: 0.1, brownRatio: 0.7 }), "kertas_kardus");

// cabang baru / diperketat
assert.equal(mapClass("book", { ...stats, colorfulRatio: 0.1 }), null, "buku tanpa dominan cokelat bukan kardus");
assert.equal(mapClass("book", { ...stats, colorfulRatio: 0.5, brownRatio: 0.7 }), null, "cokelat tapi mencolok bukan kardus");
assert.equal(mapClass("bottle", { ...stats, greenRatio: 0.6, meanVal: 0.4 }), "kaca", "botol hijau tua = kaca");
assert.equal(mapClass("bottle", { ...stats, greenRatio: 0.6, meanVal: 0.8 }), null, "hijau terang bukan bukti kaca");
assert.equal(mapClass("bottle", { ...stats, brownRatio: 0.8, meanVal: 0.4 }), "kaca", "botol cokelat tua = kaca");
assert.equal(mapClass("bottle", { ...stats, brownRatio: 0.8, meanVal: 0.7 }), null);
assert.equal(mapClass("bottle", { ...stats, greenRatio: 0.6, meanVal: 0.4, blueRatio: 0.3 }), "botol_plastik", "tanda plastik menang atas kaca");
assert.equal(mapClass("cup", { ...stats, blackRatio: 0.7, meanVal: 0.15, coolTintRatio: 0.5 }), null, "gelas gelap solid bukan sampah");
assert.equal(mapClass("cup", { ...stats, meanVal: 0.2 }), null);
assert.equal(mapClass("cup", { ...stats, fgRatio: 0.97, colorfulRatio: 0.05 }), null, "mug keramik tebal");
assert.equal(mapClass("cup", { ...stats, fgRatio: 0.97, coolTintRatio: 0.5 }), "gelas_plastik", "semburat dingin tetap plastik bening");
assert.equal(mapClass("cup", { ...stats, colorfulRatio: 0.05, meanSat: 0.1 }), null, "tanpa bukti plastik");
assert.equal(mapClass("cup", { ...stats, colorfulRatio: 0.3, meanSat: 0.5, fgRatio: 0.1 }), null, "fgRatio terlalu kecil");
assert.equal(mapClass("bowl", { ...stats, fgRatio: 0.4 }), null, "mangkuk tanpa bukti wadah");
assert.equal(mapClass("bowl", { ...stats, fgRatio: 0.5, whiteRatio: 0.3, meanSat: 0.2 }), "wadah_makanan", "putih/krem pucat");
assert.equal(mapClass("bowl", { ...stats, fgRatio: 0.5, whiteRatio: 0.3, meanSat: 0.5 }), null, "putih tapi jenuh");
assert.equal(mapClass("bowl", { ...stats, whiteRatio: 0.6, meanSat: 0.1 }), "styrofoam");

console.log("Pemetaan kelas web: semua pemeriksaan lulus");

const w = 320, h = 240;
const background = [150, 100, 50];

async function analyzePhoto(paint, kind, predictions = []) {
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) pixels.set([...paint(x, y), 255], (y * w + x) * 4);
  }
  const labels = [];
  const ctx = {
    drawImage() {}, fillRect() {}, strokeRect() {},
    measureText: text => ({ width: text.length * 8 }),
    fillText: text => labels.push(text),
    getImageData: () => ({ data: pixels })
  };
  const elements = new Map();
  const document = {
    addEventListener() {},
    createElement: () => ({ getContext: () => ctx }),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        getContext: () => ctx, style: {}, classList: { add() {}, remove() {} }, scrollIntoView() {}
      });
      return elements.get(id);
    }
  };
  const result = await vm.runInNewContext(`${source}
    currentImage = { width: ${w}, height: ${h} };
    aiModelKind = kind;
    aiModel = kind ? { detect: async () => predictions } : null;
    runAnalysis().then(() => lastAnalysisResult);
  `, { document, window: {}, kind, predictions, console, alert: assert.fail });
  return { ...result, counts: result.classCounts, labels, breakdown: elements.get("classBreakdownContainer").innerHTML };
}

test("CV tidak menamai dua gumpalan piksel tersambung sebagai kaleng atau botol", async () => {
  const { counts } = await analyzePhoto((x, y) => {
    // Dua pasangan bidang yang bersentuhan; tidak ada bukti bentuk botol atau kaleng.
    if (x >= 28 && x < 112 && y >= 24 && y < 78) return x < 45 ? [240, 240, 240] : x < 70 ? [25, 25, 25] : [130, 130, 130];
    if (x >= 138 && x < 294 && y >= 134 && y < 194) return x < 200 ? [25, 75, 220] : [235, 235, 235];
    return background;
  });
  assert.deepEqual([counts.kaleng_logam, counts.botol_plastik, counts.kemasan_sachet], [0, 0, 0]);
});

test("foto memilih skor model tertinggi untuk duplikat lintas label tanpa membuang kotak kecil atau tetangga", async () => {
  const { counts } = await analyzePhoto(() => background, "yolo", [
    { bbox: [21, 20, 80, 80], class: "botol_plastik", score: 0.60 },
    { bbox: [20, 20, 80, 80], class: "kemasan_sachet", score: 0.95 },
    { bbox: [35, 35, 24, 24], class: "kemasan_sachet", score: 0.75 },
    { bbox: [95, 20, 80, 80], class: "wadah_makanan", score: 0.85 }
  ]);
  assert.deepEqual([counts.botol_plastik, counts.kemasan_sachet, counts.wadah_makanan], [0, 2, 1]);
});

test("dua kotak bersarang tetap terhitung, tetapi luas foto hanya dihitung sekali", async () => {
  const photo = await analyzePhoto(() => background, "yolo", [
    { bbox: [21, 22, 160, 120], class: "wadah_makanan", score: 0.95 },
    { bbox: [33, 34, 118, 80], class: "kemasan_sachet", score: 0.75 }
  ]);
  assert.deepEqual([photo.counts.wadah_makanan, photo.counts.kemasan_sachet], [1, 1]);
  assert.equal(photo.totalPct, 25);
  assert.deepEqual([photo.organicPct, photo.inorganicPct, photo.status], [0, 25, "NORMAL"]);
});

test("irisan beda kategori masuk kategori kotak prioritas, hanya dalam batas foto", async () => {
  const photo = await analyzePhoto(() => background, "yolo", [
    { bbox: [220, 20, 120, 100], class: "sampah_organik", score: 0.95 },
    { bbox: [200, 70, 100, 100], class: "wadah_makanan", score: 0.85 }
  ]);
  assert.deepEqual([photo.organicPct, photo.inorganicPct, photo.totalPct], [13, 7.8, 20.8]);
});

test("kotak model kecil tidak menghapus blob bersebelahan yang kotaknya lebih besar", async () => {
  const { counts } = await analyzePhoto((x, y) => {
    return x >= 35 && x < 130 && y >= 25 && y < 115 ? [220, 23, 132] : background;
  }, "yolo", [{ bbox: [35, 25, 24, 24], class: "wadah_makanan", score: 0.85 }]);
  assert.deepEqual([counts.wadah_makanan, counts.kantong_plastik], [1, 1]);
});

test("foto menampilkan bungkus snack dan wadah kaku sebagai kelas berbeda", async () => {
  const { counts, labels, breakdown } = await analyzePhoto(() => background, "yolo", [
    { bbox: [20, 20, 80, 80], class: "kelas_tidak_dikenal", score: 0.99 },
    { bbox: [20, 20, 80, 80], class: "kemasan_sachet", score: 0.70 },
    { bbox: [30, 20, 80, 80], class: "wadah_makanan", score: 0.85 }
  ]);
  assert.deepEqual([counts.kemasan_sachet, counts.wadah_makanan], [1, 1]);
  assert.ok(labels.includes("Bungkus makanan (sachet/snack)"));
  assert.ok(labels.includes("Wadah makanan (kaku)"));
  assert.match(breakdown, /Bungkus makanan \(sachet\/snack\)/);
});

test("kartu statis membedakan bungkus, wadah kaku, dan kresek", () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  assert.match(html, />Bungkus makanan \(sachet\/snack\)<\/h3>/);
  assert.match(html, />Wadah makanan \(kaku\)<\/h3>/);
  assert.match(html, />Kantong Plastik<\/h3>\s*<p[^>]*>[^<]*film lepas[^<]*bukan bungkus produk/);
});

test("foto COCO masih menerima botol dan kaleng dengan dukungan prediksi model", async () => {
  const { counts } = await analyzePhoto((x, y) => {
    if (x >= 28 && x < 55 && y >= 25 && y < 91) return [25, 75, 220];
    if (x >= 108 && x < 158 && y >= 25 && y < 72) return [130, 130, 130];
    return background;
  }, "coco", [
    { bbox: [28, 25, 27, 66], class: "bottle", score: 0.80 },
    { bbox: [108, 25, 50, 47], class: "cup", score: 0.82 }
  ]);
  assert.deepEqual([counts.botol_plastik, counts.kaleng_logam], [1, 1]);
});
