const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname, '../public/stitch_smart_trashrack_monitor/riwayat_deteksi_sampah');
const html = fs.readFileSync(path.join(dir, 'code.html'), 'utf8');
assert.ok(!html.includes('data-row-id="log-1"'), 'Hapus baris contoh');
const routes = require('../vercel.json').rewrites;
for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
  const target = routes.find(route => route.source === href)?.destination ?? href;
  assert.ok(fs.existsSync(target.startsWith('/') ? path.join(dir, '../..', target) : path.resolve(dir, target)), href);
}
const vm = require('node:vm');
const link = { setAttribute(k,v){ this[k]=v; }, click(){} };
const document = {getElementById(){return null},addEventListener(){},createElement(){return link},body:{appendChild(){},removeChild(){}}};
const fixture = [{timestamp:'pagi',filename:'=foto.jpg',photoSource:'contoh buatan',classCounts:{botol_plastik:2},note:'a,"b"'}];
assert.ok(html.includes('src="../../js/app.js"'));
vm.runInNewContext(fs.readFileSync(path.resolve(dir,'../../js/app.js'),'utf8')+';exportCSV()', {document,localStorage:{getItem:()=>JSON.stringify(fixture)}});
const result = decodeURIComponent(link.href.split(',').slice(1).join(','));
assert.ok(result.includes(`"'=foto.jpg"`));
assert.ok(result.includes('"a,""b""","contoh buatan"'));
assert.equal(result.split(String.fromCharCode(13,10))[1].split(',')[8], '2');
console.log('Riwayat: navigasi, data contoh, kolom dan escaping CSV lulus.');
