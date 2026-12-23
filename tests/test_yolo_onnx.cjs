const assert = require("node:assert/strict");
const Y = require("../public/js/yolo-onnx.js");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

// letterbox: 1280x720 -> skala 0.5, tinggi 360, padding atas/bawah 140
const lb = Y.letterboxParams(1280, 720);
near(lb.r, 0.5); assert.equal(lb.nw, 640); assert.equal(lb.nh, 360);
assert.equal(lb.padX, 0); assert.equal(lb.padY, 140);
const sq = Y.letterboxParams(640, 640);
near(sq.r, 1); assert.equal(sq.padX, 0); assert.equal(sq.padY, 0);

// IoU
near(Y.boxIou([0, 0, 10, 10], [0, 0, 10, 10]), 1);
near(Y.boxIou([0, 0, 10, 10], [20, 20, 10, 10]), 0);
near(Y.boxIou([0, 0, 10, 10], [5, 0, 10, 10]), 1 / 3);

// NMS per kelas: sekelas tumpang tindih dibuang, beda kelas dipertahankan
const dets = [
  { bbox: [0, 0, 10, 10], class: "kaca", score: 0.9 },
  { bbox: [1, 1, 10, 10], class: "kaca", score: 0.8 },
  { bbox: [1, 1, 10, 10], class: "styrofoam", score: 0.7 },
];
const kept = Y.nms(dets, 0.5);
assert.equal(kept.length, 2);
assert.deepEqual(kept.map(d => d.class), ["kaca", "styrofoam"]);

// decode: 3 anchor, 10 kelas, layout [4+nc][N]; satu anchor sah, satu di bawah ambang, satu duplikat
const N = 3, NC = 10;
const data = new Float32Array((4 + NC) * N);
const setBox = (i, cx, cy, w, h) => { data[i] = cx; data[N + i] = cy; data[2 * N + i] = w; data[3 * N + i] = h; };
const setScore = (i, c, s) => { data[(4 + c) * N + i] = s; };
setBox(0, 320, 320, 100, 60); setScore(0, 2, 0.8);          // styrofoam, tengah
setBox(1, 100, 100, 40, 40); setScore(1, 0, 0.1);           // di bawah ambang
setBox(2, 322, 320, 100, 60); setScore(2, 2, 0.6);          // duplikat anchor 0
let out = Y.decode(data, N, NC, Y.letterboxParams(640, 640), 640, 640, 0.25, 0.5, 20);
assert.equal(out.length, 1);
assert.equal(out[0].class, "styrofoam");
near(out[0].score, 0.8, 1e-6);
assert.deepEqual(out[0].bbox.map(Math.round), [270, 290, 100, 60]);

// koordinat dikembalikan ke gambar asli (1280x720: skala 0.5, padY 140)
out = Y.decode(data, N, NC, lb, 1280, 720, 0.25, 0.5, 20);
assert.deepEqual(out[0].bbox.map(Math.round), [540, 300, 200, 120]);

// kotak dipotong ke batas gambar
const edge = new Float32Array((4 + NC) * 1);
edge[0] = 5; edge[1] = 5; edge[2] = 100; edge[3] = 100; edge[(4 + 7) * 1] = 0.9;
out = Y.decode(edge, 1, NC, Y.letterboxParams(640, 640), 640, 640, 0.25, 0.5, 20);
assert.equal(out[0].class, "kaca");
assert.equal(out[0].bbox[0], 0); assert.equal(out[0].bbox[1], 0);

// maxDet membatasi jumlah hasil
const many = new Float32Array((4 + NC) * 5);
for (let i = 0; i < 5; i++) { many[i] = 50 + i * 100; many[5 + i] = 50; many[10 + i] = 20; many[15 + i] = 20; many[(4 + 3) * 5 + i] = 0.9 - i * 0.1; }
out = Y.decode(many, 5, NC, Y.letterboxParams(640, 640), 640, 640, 0.25, 0.5, 2);
assert.equal(out.length, 2);

// Skor tinggi tidak membebaskan kandidat kaleng dari pemeriksaan bentuk.
const can = {class: "kaleng_logam", score: 0.32, bbox: [100, 100, 160, 160]};
const pixels = new Uint8ClampedArray(640 * 640 * 4);
const keep = changes => Y.keepCan({...can, ...changes}, sq, pixels);
assert.equal(keep({}), false);
for (const score of [0.25, 0.4, 0.77, 1]) {
  assert.equal(keep({score, bbox: [100, 100, 160, 188]}), false);
}
assert.ok(keep({class: "kemasan_sachet"}));
for (const bbox of [[100,100,120,240], [100,100,240,120], [100,100,40,40], [0,0,160,160]]) {
  assert.ok(keep({bbox}));
}
// Kandidat persegi tidak boleh menekan kaleng memanjang sebelum NMS/maxDet.
const pair = new Float32Array((4 + NC) * 2);
pair.set([180, 180, 180, 180, 160, 130, 160, 208]);
const firstBox = px => Y.decode(pair, 2, NC, sq, 640, 640, 0.25, 0.5, 1, px)[0].bbox;
for (const scores of [[0.36, 0.32], [0.77, 0.72]]) {
  pair.set(scores, (4 + 3) * 2);
  assert.deepEqual(firstBox(), can.bbox);
  assert.deepEqual(firstBox(pixels), [115, 76, 130, 208]);
}
// Kaleng dari atas: pinggir bundar walau kotaknya persegi.
for (let x = 100; x < 260; x++) for (let y = 100; y < 260; y++) {
  if (Math.hypot(x - 180, y - 180) < 72) pixels.fill(255, (640*y+x)*4, (640*y+x+1)*4);
}
assert.ok(keep({}));
assert.ok(keep({score: 0.99}));
for (const [width, height, bbox] of [[640, 480, [100, 20, 160, 160]], [480, 640, [20, 100, 160, 160]]]) {
  assert.ok(Y.keepCan({...can, score: 0.77, bbox}, Y.letterboxParams(width, height), pixels));
}

assert.equal(Y.CLASS_NAMES.length, 10);
console.log("YOLO ONNX decode/NMS/letterbox: semua pemeriksaan lulus");
