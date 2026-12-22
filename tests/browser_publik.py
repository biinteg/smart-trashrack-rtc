"""uv run --no-project --with playwright python tests/browser_publik.py [foto-kontrol]
Chrome dan ffmpeg (bila memakai foto) harus terpasang. Tidak memakai kamera fisik.
"""
import functools
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Routes(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path)
        if path.path == '/legacy':
            self.send_response(302)
            self.send_header('Location', '/publik?' + path.query)
            self.end_headers()
            return
        self.path = {'/': '/monitor.html', '/publik': '/publik.html', '/monitor': '/monitor.html', '/foto': '/foto.html'}.get(path.path, path.path)
        super().do_GET()


def check(tmp, photo, model=None):
    public = tmp / 'public'
    for name in ['models/best_sampah.onnx']:
        dest = public / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open('wb') as out:
            subprocess.run(['git', 'show', 'HEAD:public/' + name], cwd=ROOT, stdout=out, check=True)
    for name in ['js/yolo-onnx.js', 'publik.html', 'monitor.html', 'css/dashboard-components.css', 'css/mobile.css', 'css/mobile-monitor.png', 'css/mobile-publik.png', 'css/fonts/inter.ttf', 'css/fonts/jetbrains-mono.ttf', 'css/fonts/symbols.ttf', 'js/publik.js', 'stitch_smart_trashrack_monitor/logo_smart_trashrack/screen.jpeg']:
        (public / name).parent.mkdir(parents=True, exist_ok=True)
        source = ROOT / 'public' / name
        if source.exists():
            shutil.copyfile(source, public / name)
    flags = ['--use-fake-device-for-media-stream']
    if photo:
        movie = tmp / 'control.y4m'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', photo, '-vf',
                        'scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2',
                        '-pix_fmt', 'yuv420p', '-frames:v', '1', str(movie)], check=True)
        flags.append('--use-file-for-fake-video-capture=' + str(movie))
    with ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Routes, directory=public)) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = 'http://127.0.0.1:' + str(server.server_port)
        browser = pw.chromium.launch(channel='chrome', args=flags)
        page = browser.new_page(viewport={'width': 320, 'height': 720})
        if model is not None:
            candidate = Path(model).resolve(strict=True)
            url = f'http://127.0.0.1:{server.server_port}/models/best_sampah.onnx'
            page.route(url, lambda route: route.fulfill(path=candidate))
        page.goto(origin + '/monitor')
        expect(page.get_by_role('heading', name='Monitor Rumah Pompa')).to_be_visible()
        expect(page.get_by_text('Kamera belum terhubung', exact=True)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        page.goto(origin + '/legacy?asal=lama#report-section')
        expect(page).to_have_url(origin + '/publik?asal=lama')
        page.go_back()
        expect(page).to_have_url(origin + '/monitor')
        page.goto(origin + '/publik?asal=baru#lain')
        expect(page).to_have_url(origin + '/publik?asal=baru#lain')
        cam = page.get_by_role('button', name='Aktifkan kamera')
        status = page.get_by_role('status')
        assert page.locator('video').evaluate('v => v.srcObject === null')
        page.evaluate('''() => { navigator.mediaDevices.getUserMedia = () =>
            Promise.reject(new DOMException('No device', 'NotFoundError')); }''')
        cam.click()
        expect(status).to_contain_text('Kamera tidak bisa dibuka')
        page.evaluate('delete navigator.mediaDevices.getUserMedia')
        cdp = page.context.new_cdp_session(page)
        for setting in ['denied', 'granted']:
            cdp.send('Browser.setPermission', {'permission': {'name': 'camera'}, 'setting': setting, 'origin': origin,
                                               'browserContextId': cdp.send('Target.getTargetInfo')['targetInfo']['browserContextId']})
            cam.click()
            if setting == 'denied':
                expect(status).to_contain_text('ditolak')
        expect(status).to_contain_text('YOLO ONNX aktif', timeout=180000)
        expect(page.locator('#result')).not_to_be_empty(timeout=60000)
        print(status.inner_text(), page.locator('#result').inner_text(), flush=True)
        if photo:
            assert page.locator('canvas').evaluate('(c) => c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((n,i)=>i%4===3 && n>0)')
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        track = page.locator('video').evaluate_handle('v => v.srcObject.getVideoTracks()[0]')
        page.get_by_role('button', name='Hentikan kamera').click()
        assert track.evaluate('t => t.readyState') == 'ended'
        expect(page.locator('#result')).to_be_empty()
        page.get_by_role('link', name='Pompa').click()
        expect(page).to_have_url(origin + '/monitor')
        expect(page.get_by_role('heading', name='Monitor Rumah Pompa')).to_be_visible()
        expect(page.get_by_text('Kamera belum terhubung', exact=True)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth')
        browser.close()
        server.shutdown()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        check(Path(directory), sys.argv[1] if len(sys.argv) > 1 else None, sys.argv[2] if len(sys.argv) > 2 else None)
