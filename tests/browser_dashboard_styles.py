"""uv run --offline --no-project --with playwright python tests/browser_dashboard_styles.py OUTPUT_DIR"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    page = browser.new_page()
    for width in (1440, 320, 390):
        page.set_viewport_size({'width': width, 'height': 900})
        shared = {}
        for route in ('monitor', 'publik', 'foto'):
            assert page.goto(f'http://127.0.0.1:8766/{route}', wait_until='domcontentloaded').ok
            page.evaluate('document.fonts.ready')
            page.screenshot(path=out / f'{route}-{width}.png', full_page=True, timeout=60000)
            assert page.evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'), route
            assert page.locator('.brand img').evaluate('e => e.naturalWidth > 0')
            nav = page.locator('nav[aria-label="Navigasi Mobile"]')
            assert nav.is_visible() == (width < 768)
            if width < 768:
                assert nav.locator('a').all_text_contents() == ['monitoringPompa', 'photo_camera_frontKamera', 'upload_fileUpload', 'historyRiwayat']
                assert nav.locator('[aria-current]').get_attribute('href') == '/' + route
                assert nav.evaluate('n => n.getBoundingClientRect().bottom === innerHeight')
                links = ('nav[aria-label="Navigasi Mobile"] [aria-current]',)
            else:
                links = ('.mode-tabs [aria-current]', '.feature-nav a[aria-current]')
            for selector in ('.brand :last-child', *links, '.header-cta', '.preview-badge', '.preview-title'):
                el = page.locator(selector).first
                if not el.count():
                    assert route == 'monitor' and selector in ('.header-cta', '.preview-badge', '.preview-title')
                    continue
                assert el.is_visible()
                style = el.evaluate('e => { const s = getComputedStyle(e); return [s.fontFamily,s.fontSize,s.lineHeight,s.fontWeight,s.backgroundColor,s.borderRadius,s.padding] }')
                print(width, route, selector, style, flush=True)
                assert shared.setdefault(selector, style) == style
                assert ('JetBrains Mono' if selector == '.preview-badge' else 'Inter') in style[0]
    browser.close()
