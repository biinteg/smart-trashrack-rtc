const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const page = name => fs.readFileSync(path.join(__dirname, '../public', name), 'utf8');
assert.ok(fs.existsSync(path.join(__dirname, '../public/publik.html')), 'Halaman kamera publik tersedia');
assert.match(page('publik.html'), /href="\/monitor"/);
assert.match(page('publik.html'), /src="\/js\/yolo-onnx.js"/);
assert.match(page('monitor.html'), /<body>\s*<\/body>/);
assert.doesNotMatch(page('monitor.html'), /<(script|link|iframe|meta[^>]+http-equiv)\b/i);
