"""Exercise the production tutor UI with the network boundary replaced in Chrome.

Use --base with a built classroom site. No real AI or credentials are used.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base', required=True)
parser.add_argument('--channel', default='chrome')
parser.add_argument('--screens', type=Path)
parser.add_argument('--dual', action='store_true', help='Test the Pages and Workers endpoints together')
args = parser.parse_args()
if args.screens:
    args.screens.mkdir(parents=True, exist_ok=True)


def verify(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            locale='zh-CN', service_workers='block')
    page.set_default_timeout(15000)
    checks, calls, errors = [], [], []
    online = False
    use_backup = args.dual and width in (390, 740)
    replies = [(503, ''), (200, ''), (503, 'BUSY'), (429, 'MINUTE_LIMIT'), (200, '')]
    page.on('pageerror', lambda exc: errors.append(str(exc)[:140]))

    def intercept(route):
        request = route.request
        if 'api.deepseek.com' in request.url or 'authorization' in request.headers:
            errors.append('Unexpected direct request or credentials')
            route.abort()
            return
        if '/api/ai/' not in request.url:
            if request.method == 'POST':
                errors.append('Unexpected POST')
                route.abort()
            else:
                route.continue_()
            return
        headers = {'Access-Control-Allow-Origin': '*',
                   'Access-Control-Allow-Headers': 'Content-Type',
                   'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
                   'Access-Control-Expose-Headers': 'X-Tutor-Error, Retry-After'}
        if request.method == 'OPTIONS':
            route.fulfill(status=204, headers=headers)
        elif request.method == 'GET':
            checks.append(request.url)
            if online and use_backup and width == 740 and '.pages.dev/' in request.url:
                route.fulfill(status=404, headers=headers)
            elif not online or (use_backup and '.pages.dev/' in request.url):
                route.abort()
            else:
                route.fulfill(json={'ready': True, 'proxyUrl': 'https://unexpected.invalid'}, headers=headers)
        else:
            if args.dual:
                expected = '.workers.dev/' if use_backup else '.pages.dev/'
                assert expected in request.url
            body = request.post_data_json['messages']
            content = body[-1]['content']
            current = json.loads(content[0]['text'] if isinstance(content, list) else content)
            calls.append((current, len(body)))
            if not replies:
                errors.append('Unexpected repeat POST')
                route.abort()
                return
            status, reason = replies.pop(0)
            if status == 200:
                answer = dict(targetId=current['context']['targetId'], changes=[], summary='示例答复')
                data = {'choices': [dict(finish_reason='stop',
                        message=dict(role='assistant', content=json.dumps(answer)))]}
            else:
                data = {'error': {'message': 'NEVER_RENDER_THE_BODY'}}
                headers.update({'X-Tutor-Error': reason, 'Retry-After': '2'})
            route.fulfill(status=status, json=data, headers=headers)

    def snap(name):
        if args.screens:
            panel.screenshot(path=args.screens / f'{name}-{width}.png')
        assert panel.evaluate('(node) => node.scrollWidth <= node.clientWidth + 1')
        for button in panel.locator('.ai-edit-request-row button:visible').all():
            box = button.bounding_box()
            assert box and box['y'] >= 0 and box['y'] + box['height'] <= height + 1
            assert box['x'] >= -1 and box['x'] + box['width'] <= width + 1
        assert 'NEVER_RENDER_THE_BODY' not in panel.inner_text()
        assert '高级设置' not in panel.inner_text()

    page.route('**/*', intercept)
    base = args.base.rstrip('/') + '/'
    page.goto(base + '?mode=compound&model=textbook51&stage=3&face=1&ai=1',
              wait_until='domcontentloaded', timeout=55000)
    panel = page.locator('#ai-edit-panel[open]')
    el = lambda key: panel.locator(f'[data-ai="{key}"]')
    ask = panel.locator('textarea')
    go = el('generate')
    expect(panel).to_have_attribute('data-service', 'unavailable', timeout=25000)
    expect(el('retry-service')).to_be_visible()
    expect(go).to_be_hidden()
    assert len(checks) == (3 if args.dual else 2) and not calls
    if args.dual:
        assert '.pages.dev/' in checks[0] and any('.workers.dev/' in url for url in checks)
    before = len(checks)
    ask.fill('请解释这个面')
    ask.press('Control+Enter')
    expect(el('status')).to_contain_text('重新连接')
    assert not calls
    snap('offline')
    el('local-hint').click()
    expect(panel.locator('.tutor-facts')).to_have_attribute('open', '')
    expect(panel.locator('.tutor-facts')).to_contain_text('肋板')
    online = True
    el('retry-service').click()
    expect(go).to_be_enabled()
    expect(el('status')).to_be_empty()
    assert len(checks) == before + (3 if use_backup else 1) and not calls
    assert not panel.locator('.tutor-facts').evaluate('(el) => el.open')
    expect(ask).to_be_in_viewport()
    go.click()
    expect(el('retry-text')).to_be_visible()
    expect(go).to_have_text('重新发送')
    expect(ask).to_have_value('请解释这个面')
    assert len(calls) == 1 and calls[0][0].get('imageLabels')
    snap('failed')
    el('retry-text').press('Control+Enter')
    el('retry-text').press('Meta+Enter')
    expect(el('retry-text')).to_be_visible()
    assert len(calls) == 1
    el('retry-text').press('Enter')
    expect(panel.locator('.ai-edit-message-assistant')).to_have_count(1)
    assert len(calls) == 2 and 'imageLabels' not in calls[1][0]
    assert calls[0][0]['context'] == calls[1][0]['context']
    assert calls[0][0]['instruction'] == calls[1][0]['instruction']
    expect(el('include-views')).not_to_be_checked()
    ask.fill('继续讲解')
    go.click()
    expect(el('status')).to_contain_text('正忙')
    expect(el('retry-text')).to_be_hidden()
    assert len(calls) == 3
    go.click()
    expect(el('status')).to_contain_text('本分钟')
    expect(go).to_be_disabled()
    ask.press('Control+Enter')
    expect(go).to_be_enabled(timeout=5000)
    assert len(calls) == 4
    go.click()
    expect(panel.locator('.ai-edit-message-assistant')).to_have_count(2)
    assert len(calls) == 5 and calls[-1][1] == 4
    assert not errors, errors
    print(f'PASS {width}x{height}, {len(checks)} health checks, {len(calls)} intercepted messages')
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=args.channel, headless=True,
                                         args=['--enable-unsafe-swiftshader'])
    try:
        for size in [(1366, 768), (390, 844), (320, 568), (740, 360)]:
            verify(browser, *size)
    finally:
        browser.close()
