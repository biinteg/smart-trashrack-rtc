"""Jalankan dengan uv run --with playwright python tests/test_foto_browser.py FOTO."""
import functools
import sys
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

def check(photo, model=None):
    from browser_publik import Routes
    from playwright.sync_api import sync_playwright, expect

    root = Path(__file__).resolve().parents[1] / 'public'
    handler = functools.partial(Routes, directory=root)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 320, 'height': 720})
        if model is not None:
            candidate = Path(model).resolve(strict=True)
            url = f'http://127.0.0.1:{server.server_port}/models/best_sampah.onnx'
            page.route(url, lambda route: route.fulfill(path=candidate))
        response = page.goto(f'http://127.0.0.1:{server.server_port}/foto')
        assert response.ok, response.status
        run = page.get_by_role('button', name='Analisis foto')
        expect(run).to_be_disabled()
        page.locator('input[type=file]').set_input_files(photo)
        run.click()
        expect(page.get_by_role('status')).to_contain_text('Selesai', timeout=180000)
        print(page.get_by_role('status').inner_text(), page.locator('tbody').inner_text())
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.get_by_role('button', name='Reset').click()
        expect(run).to_be_disabled()
        expect(page.locator('tbody')).to_be_empty()
        page.locator('input[type=file]').set_input_files({'name': 'rusak.png', 'mimeType': 'image/png', 'buffer': b'bad'})
        expect(page.get_by_role('status')).to_contain_text('tidak dapat dibaca')
        expect(run).to_be_disabled()
        page.reload()
        page.route('**/models/best_sampah.onnx', lambda route: route.abort())
        page.evaluate('''() => document.querySelector('#file').addEventListener('change', event => {
          event.stopImmediatePropagation(); const dt = new DataTransfer(); dt.items.add(event.target.files[0]);
          document.querySelector('#drop').dispatchEvent(new DragEvent('drop', {dataTransfer:dt}));
        }, {capture:true, once:true})''')
        page.locator('input[type=file]').set_input_files(photo)
        run.click()
        expect(page.get_by_role('status')).to_contain_text('Analisis gagal', timeout=60000)
        expect(page.locator('tbody')).to_be_empty()
        expect(run).to_be_enabled()
        browser.close()
        server.shutdown()


def check_labels(base_url, output):
    """Prediksi terkontrol untuk menguji SVG, bukan akurasi model."""
    from playwright.sync_api import sync_playwright, expect

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1440, 'height': 900})
        assert page.goto(base_url + '/foto').ok
        page.evaluate('''() => {
          YoloOnnx.load = async () => ({backend:'fixture', detect:async () => [
            {bbox:[0,0,420,320], class:'botol_plastik', score:0.916},
            {bbox:[1650,810,270,270], class:'kemasan_sachet', score:0.743}
          ]});
          const canvas = document.createElement('canvas');
          canvas.width = 1920; canvas.height = 1080;
          canvas.getContext('2d').fillRect(0,0,1920,1080);
          canvas.toBlob(blob => {
            const dt = new DataTransfer(); dt.items.add(new File([blob], 'fixture.png', {type:'image/png'}));
            document.querySelector('#file').files = dt.files;
            document.querySelector('#file').dispatchEvent(new Event('change'));
          });
        }''')
        page.locator('#run').click()
        expect(page.locator('#status')).to_contain_text('fixture')
        labels = page.locator('#overlay text')
        assert labels.all_text_contents() == ['botol plastik 92%', 'kemasan sachet 74%']
        assert labels.all_text_contents() == page.locator('tbody tr').evaluate_all(
            'rows => rows.map(r => r.cells[1].textContent + " " + r.cells[2].textContent)')
        for width, height in [(1440, 900), (320, 640)]:
            page.set_viewport_size({'width': width, 'height': height})
            page.evaluate('document.fonts.ready')
            frame = page.locator('.frame')
            frame.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
            frame.screenshot(path=output / f'foto-label-{width}.png')
            assert labels.evaluate_all('''nodes => nodes.every(node => {
              const frame = node.ownerSVGElement.getBoundingClientRect(), t = node.getBoundingClientRect();
              return t.height >= 12 && t.left >= frame.left && t.right <= frame.right &&
                     t.top >= frame.top && t.bottom <= frame.bottom;
            })''')
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.locator('#boxes').uncheck()
        expect(labels.first).to_be_hidden()
        page.locator('#boxes').check()
        expect(labels.first).to_be_visible()
        page.locator('#reset').click()
        expect(page.locator('#overlay')).to_be_empty()
        expect(page.locator('tbody')).to_be_empty()
        browser.close()


if __name__ == '__main__':
    if sys.argv[1] == '--fixture':
        check_labels(sys.argv[2], Path(sys.argv[3]))
    else:
        check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
