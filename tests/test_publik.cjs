const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const page = name => fs.readFileSync(path.join(__dirname, '../public', name), 'utf8');
assert.ok(fs.existsSync(path.join(__dirname, '../public/publik.html')), 'Halaman kamera publik tersedia');
assert.match(page('publik.html'), /href="\/monitor"/);
const sidebar = page('publik.html').match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)[1];
for (const href of ['/foto', '#hasil']) assert.ok(sidebar.includes(`href="${href}"`), `Sidebar Publik memuat ${href}`);
assert.ok(/<a[^>]*href="\/publik"[^>]*aria-current="page"[^>]*>Publik<\/a>/.test(page('publik.html')), 'Mode Publik ditandai sebagai halaman aktif');
assert.match(page('publik.html'), /src="\/js\/yolo-onnx.js"/);
assert.match(page('monitor.html'), /Monitor Rumah Pompa/);
assert.match(page('monitor.html'), /Kamera belum terhubung/);
assert.match(page('monitor.html'), /href="\/publik"/);
assert.doesNotMatch(page('monitor.html').replace('<link rel="stylesheet" href="/css/dashboard-components.css">', ''), /<(script|link|iframe|meta[^>]+http-equiv)\b/i);

const test = require('node:test');
const vm = require('node:vm');
const boxes = [], labels = [], result = {};
const ctx = {
  clearRect() { boxes.length = labels.length = 0; },
  strokeRect(...box) { boxes.push(box); },
  fillText(label) { labels.push(label); },
  measureText: () => ({ width: 80 }), fillRect() {},
};
const element = { addEventListener() {}, getContext: () => ctx, videoWidth: 640, videoHeight: 480 };
const sandbox = vm.createContext({
  document: { querySelector: selector => selector === '#result' ? result : element },
  window: element, location: {}, YoloOnnx: require('../public/js/yolo-onnx.js'),
});
vm.runInContext(page('js/publik.js'), sandbox);
const prediction = (id, x = 0, score = .8) => ({ class: id, bbox: [x, 0, 100, 100], score });

test('Ambang inklusif Publik sebelum voting, kelas lain tetap 0.25', () => {
  const session = {};
  const detections = [prediction('botol_plastik', 0, .399), prediction('kaca', 110, .299)];
  sandbox.draw(detections, session, 0);
  assert.deepEqual(labels, []);
  sandbox.draw([prediction('botol_plastik', 0, .40), prediction('kaca', 110, .30),
    prediction('kaleng_logam', 220, .25)], session, 125);
  assert.deepEqual(labels, ['botol plastik 40%', 'kaca 30%', 'kaleng logam 25%']);
});

test('IoU tertinggi mendapat satu pasangan, kotak lain tetap muncul', () => {
  const session = {};
  sandbox.draw([prediction('botol')], session, 0);
  sandbox.draw([prediction('botol')], session, 125);
  sandbox.draw([prediction('kaca', 25), prediction('kaca', 10)], session, 250);
  assert.deepEqual(labels, ['kaca 80%', 'botol (terakhir)']);
  assert.deepEqual(boxes.map(box => box[0]), [25, 5]);
});

test('Kosong, jeda panjang, atau sesi baru menghapus riwayat', () => {
  for (const reset of ['kosong', 'jeda', 'sesi']) {
    const session = {};
    sandbox.draw([prediction('botol')], session, 0);
    sandbox.draw([prediction('botol')], session, 125);
    if (reset === 'kosong') {
      sandbox.draw([], session, 250);
      assert.deepEqual(boxes, []);
      assert.equal(result.textContent, 'Belum ada sampah terdeteksi.');
    }
    sandbox.draw([prediction('kaca', 10)], reset === 'sesi' ? {} : session, reset === 'jeda' ? 1200 : 375);
    assert.deepEqual(labels, ['kaca 80%'], reset);
    assert.equal(boxes[0][0], 10);
  }
});

test('Satu penyimpangan mempertahankan label tanpa meminjam skor kelas baru', () => {
  const session = {};
  sandbox.draw([prediction('botol')], session, 0);
  sandbox.draw([prediction('botol')], session, 125);
  sandbox.draw([prediction('kaca', 0, .99)], session, 250);
  assert.deepEqual(labels, ['botol (terakhir)']);
  assert.equal(result.textContent, labels[0]);
  sandbox.draw([prediction('kaca', 0, .42)], session, 375);
  assert.deepEqual(labels, ['kaca 42%']);
});
