const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const routes = ['/monitor', '/publik', '/foto'];
for (const route of routes) {
  const html = fs.readFileSync(path.join(__dirname, '../public', route.slice(1) + '.html'), 'utf8');
  assert.ok(html.includes('href="/css/dashboard-components.css"'), `CSS komponen bersama di ${route}`);
  const nav = html.match(/<nav[^>]*aria-label="Pilih mode"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(nav, `Navigasi tiga mode tersedia di ${route}`);
  const links = [...nav[1].matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
  assert.deepEqual(links.map(link => link[1]), routes);
  assert.deepEqual(links.map(link => link[3]), ['Monitor', 'Publik', 'Upload Foto']);
  assert.deepEqual(links.filter(link => link[2].includes('aria-current="page"')).map(link => link[1]), [route]);
}
assert.equal(require('../vercel.json').redirects.find(r => r.source === '/').destination, '/monitor');
