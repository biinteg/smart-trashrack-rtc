const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("public/js/app.js", "utf8");
const start = source.indexOf("function mapCocoToProposalClass(");
const end = source.indexOf("function isSlenderComponent", start);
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
