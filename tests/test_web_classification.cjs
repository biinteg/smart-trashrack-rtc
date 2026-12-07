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
assert.equal(mapClass("book", { ...stats, colorfulRatio: 0.1 }), "kertas_kardus");

console.log("Pemetaan kelas web: 13 pemeriksaan lulus");
