"""Verify lesson snapshots from a built classroom site without spending AI quota.

Use a build with VITE_AI_PROXY_URL configured. Intercept the status check and
chat in the browser. Never set a credential or forward a chat request.
"""
import argparse
import json
from playwright.sync_api import sync_playwright

opts = argparse.ArgumentParser()
opts.add_argument('--base', default='http://127.0.0.1:5187/')
opts.add_argument('--channel', default='chrome')
opts.add_argument('--only', default='')
args = opts.parse_args()
base = args.base.rstrip('/') + '/'
seen, errors = [], []


def intercept(route):
    req = route.request
    if 'api.deepseek.com' in req.url or 'authorization' in req.headers:
        errors.append('Unexpected direct request')
        route.abort()
        return
    response = {'ready': True}
    if req.method == 'POST':
        messages = req.post_data_json['messages']
        content = messages[-1]['content']
        payload = json.loads(content if isinstance(content, str) else content[0]['text'])
        seen.append((payload, len(messages)))
        result = {'targetId': payload['context']['targetId'], 'changes': [],
                  'summary': '回到图样核对。<b>这里必须是纯文本。</b>'}
        response = {'choices': [{'finish_reason': 'stop',
                    'message': {'role': 'assistant', 'content': json.dumps(result)}}]}
    route.fulfill(json=response, headers={'Access-Control-Allow-Origin': '*',
                  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                  'Access-Control-Allow-Headers': 'Content-Type'})


def go(path):
    p.goto(base + path, wait_until='domcontentloaded', timeout=60000)


def ask(selector, expected, *, first=True, attached=False, challenge=None):
    before = len(seen)
    opener = p.locator(selector).first
    if not opener.is_visible():
        opener.wait_for()
    assert opener.inner_text().strip(), 'Empty entry ' + selector
    opener.click()
    panel = p.locator('#ai-edit-panel[open]')
    panel.wait_for()
    panel.locator('.tutor-facts summary').click()
    assert expected in panel.inner_text(), (expected, panel.inner_text()[:290])
    panel.locator('.tutor-facts summary').click()
    p.locator('#ai-edit-panel[data-service=ready]').wait_for()
    assert len(seen) == before, 'Question sent without consent'
    question = panel.locator('#ai-edit-instruction')
    question.fill('只问当前步骤')
    question.press('Space')
    assert question.input_value() == '只问当前步骤 ', 'A global shortcut intercepted the text'
    if not attached:
        check = panel.locator('[data-ai=include-views]')
        if check.is_visible():
            check.uncheck()
    else:
        panel.locator('[data-ai=include-views]').check()
    count = panel.locator('.ai-edit-message-assistant').count()
    panel.locator('[data-ai=generate]').click()
    panel.locator('.ai-edit-message-assistant').nth(count).wait_for()
    assert not panel.locator('.ai-edit-message-assistant b').count()
    assert len(seen) == before+1
    data, n = seen[-1]
    context = data['context']
    if first:
        assert n == 2, 'Unrelated history sent'
    if challenge is not None:
        assert ('未提交的练习' in context['description']) == challenge
    assert context['modelFacts']['currentStep']['label'] in panel.inner_text()
    assert not set(data) - {'instruction', 'context', 'imageLabels'}
    assert bool(data.get('imageLabels')) == attached, (selector, data.get('imageLabels'))
    p.keyboard.press('Escape')
    panel.wait_for(state='hidden')
    return context


def drawing():
    go('?mode=compound&model=textbook51&stage=3&face=1')
    p.locator('.rd-selected-name').wait_for()
    a = ask('#ai-edit-launcher', '肋板侧面', attached=True)
    assert '左视图：反映实形' in a['modelFacts']['summary']
    assert '先遇到肋板近侧' in a['modelFacts']['summary']
    assert '主视图：积聚为线 · 竖直线段' in a['modelFacts']['summary']
    assert '肋板侧面' in p.locator('.rd-selected-name').inner_text()
    p.locator('[data-r=face-next]').click()
    b = ask('#ai-edit-launcher', '观察面', first=False)
    assert b['modelFacts']['selectedComponent'] != a['modelFacts']['selectedComponent']
    assert '找 P 点' in p.locator('[data-r=drill]').first.inner_text()
    p.locator('[data-r=drill]').first.click()
    assert '在左视图里点出 P 的位置' in p.locator('.rd-lesson').inner_text()
    ask('#ai-edit-launcher', '找 P 点', challenge=True)
    p.locator('[data-r=stop-drill]').click()
    go('?mode=compound&model=textbook51&stage=4&cut=1')
    field = p.locator('[data-cut-number]').first
    field.wait_for()
    field.press('ArrowUp')
    field.press('Enter')
    changed = field.input_value()
    c = ask('#ai-edit-launcher', '移动切刀', attached=True)
    assert changed+' mm' in c['modelFacts']['summary']
    assert field.input_value() == changed
    p.locator('[data-r=cut-preview]').click()
    p.locator('#read-desk.rd-cut-after').wait_for()
    ask('#ai-edit-launcher', '切后预览', attached=True)


def chapters():
    go('?mode=lab&lesson=point&chapter=1')
    book = p.locator('#chapter-book')
    book.wait_for()
    trigger = '#chapter-book header .ask-tutor'
    for i in range(1, 14):
        p.set_viewport_size({'width': 390 if i % 2 else 1280, 'height': 844})
        if book.locator('header select').is_visible():
            book.locator('header select').select_option(str(i))
        else:
            book.locator(f'[data-cmd=chapter][data-n="{i}"]').click()
        for variant in ['A', 'B']:
            if variant == 'B':
                book.locator('[data-cmd=alt]').click()
            a = ask(trigger, '第 '+str(i)+' 章', challenge=True, attached=True)
            assert variant+' 题' in a['label']
            assert book.is_visible()
    ask_review = '#chapter-review header .ask-tutor'
    book.locator('[data-cmd=review]').click()
    ask(ask_review, '练习记录')
    p.locator('#chapter-review [data-dismiss]').click()
    book.locator('header select').select_option('5')
    book.locator('[data-cmd=hint]').click()
    book.locator('[data-cmd=hint]').click()
    book.locator('[data-cmd=demo]').click()
    ask(trigger, '演示', challenge=False)
    book.locator('[data-cmd=compare]').click()
    p.locator('#case-view[data-ready=yes]').wait_for()
    ask('#case-view .ask-tutor', '三视图对照', attached=True)
    assert p.locator('#case-view').is_visible()


def assembly():
    go('?mode=assembly&kit=hinge')
    entry = '#pl-assembly .pl-actions .ask-tutor'
    p.locator('.asm-instruction').first.wait_for()
    ask(entry, '活动页片', attached=True)
    p.locator('#pl-assembly .primary[data-action=place]').click()
    p.locator('.asm-instruction h3').filter(has_text='销轴').wait_for()
    b = ask(entry, '销轴')
    assert '已安装' in b['modelFacts']['summary']
    p.locator('#pl-assembly [data-action=mode][data-mode=operate]').click()
    ask(entry, '折转角', attached=True)
    p.locator('#pl-assembly [data-action=help]:visible').first.click()
    ask('#pl-assembly dialog .ask-tutor', '当前窗口')
    assert p.locator('#pl-assembly dialog').is_visible()


def engine():
    entry = '#pl-assembly .pl-actions .ask-tutor'
    go('?mode=assembly&kit=leap1c&part=fire')
    p.locator('.jet-part[data-value=fire][aria-pressed=true]').wait_for()
    ask(entry, '环形燃烧室', attached=True)
    p.locator('[data-jet=view][data-value=views]').click()
    p.locator('.jet-sheet:visible').wait_for()
    # Pick a visible surface in the isolated view, then verify that the
    # projection and the selected region both reach the opt-in context.
    p.locator('[data-jet=solo]').click()
    p.locator('.jet-solo .jet-sheet:visible').wait_for()
    front = p.locator('.jet-sheet span').first.bounding_box()
    field = p.locator('.jet-field')
    field.click(position={'x': front['width'] * .5, 'y': front['height'] * .35})
    assert p.locator('.jet-mark').count() == 4
    context = ask(entry, '第一角画法', attached=True)
    assert '橙点在环形燃烧室' in context['modelFacts']['summary']
    p.locator('[data-jet=solo]').click()
    p.locator('[data-jet=view][data-value=explode]').click()
    slider = p.locator('.jet-range input')
    slider.focus()
    slider.press('Home')
    for _ in range(3):
        slider.press('ArrowRight')
    ask(entry, '已分开 3%')
    p.locator('[data-jet=exercise]').click()
    p.locator('.jet-target').wait_for()
    ask(entry, '已装 1 / 6')
    p.locator('[data-jet=view][data-value=views]').click()
    p.locator('.jet-sheet:visible').wait_for()
    assert not p.locator('.jet-target').is_visible()
    assert not p.locator('.jet-flight').is_visible()
    p.locator('[data-jet=view][data-value=section]').click()
    p.locator('[data-jet=rotors]').click()
    p.locator('[data-jet=rotors][aria-pressed=true]').wait_for()
    ask(entry, '高压转子')
    assert p.locator('[data-jet=play]').inner_text() == '运转'


def printing():
    go('?mode=print&model=textbook13B')
    entry = '#print-lab [data-action=ai]'
    p.locator('#print-lab h1').filter(has_text='耳板').wait_for()
    a = ask(entry, '孔轴水平', attached=True)
    assert '23–31 mm' in a['modelFacts']['summary']
    p.locator('#print-lab [data-action=devices]').first.click()
    p.locator('#print-lab [data-action=brand][data-brand=prusa]').click()
    ask('#print-lab dialog .ask-tutor', 'Prusa')
    p.locator('#print-lab dialog [data-action=dismiss]').click()
    p.locator('#print-lab [data-action=challenge]:visible').first.click()
    prompt = ask('#print-lab dialog .ask-tutor', '先预测', challenge=True)
    assert 'mm²' not in prompt['modelFacts']['summary']
    p.locator('#print-lab [data-action=answer][data-id=base]').click()
    explained = ask('#print-lab dialog .ask-tutor', '核对预测', challenge=False)
    assert 'mm²' in explained['modelFacts']['summary']
    p.locator('#print-lab dialog [data-action=dismiss]').click()
    for i, name in enumerate(['支撑', '切片', '导出'], 1):
        p.locator(f'#print-lab [data-action=step][data-i="{i}"]').click()
        ask(entry, name, attached=True)
    p.locator('#print-lab [data-action=expand]').click()
    ask('.stage-actions .ask-tutor', '导出', first=False)


def privacy():
    go('?mode=print&model=textbook13B')
    p.locator('#print-lab h1').filter(has_text='耳板').wait_for()
    for height in [10, 20]:
        data = f'v 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 {height}\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 3 1 4\n'
        p.locator('#pl-model-file').set_input_files(
            {'name': f'Private{height}.obj', 'mimeType': 'model/obj', 'buffer': data.encode()})
        p.locator('#print-lab dialog[open] [data-action=dismiss]').first.click()
        p.locator('#print-lab [data-action=ai]').click()
        p.locator('#ai-edit-panel[data-service=ready]').wait_for()
        assert not p.locator('[data-ai=include-views]').is_checked()
        assert not p.locator('.ai-edit-message').count()
        p.locator('#ai-edit-instruction').fill('检查导入件')
        p.locator('[data-ai=generate]').click()
        p.locator('.ai-edit-message-assistant').wait_for()
        assert 'Private' not in json.dumps(seen[-1]) and seen[-1][1] == 2
        if height == 20:
            import base64
            image = base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')
            p.locator('[data-ai=upload]').set_input_files(
                {'name': 'Private.gif', 'mimeType': 'image/gif', 'buffer': image})
            p.locator('[data-ai=images] figure').wait_for()
            p.locator('[data-ai=clear-history]').click()
            assert not p.locator('[data-ai=images] figure,.ai-edit-message').count()
        p.keyboard.press('Escape')


def standalone():
    for path, n in [('worksheet.html', 4), ('projection-sheet.html', 3)]:
        for teacher in [False, True]:
            go('course/'+path+('?teacher=1' if teacher else ''))
            for i in range(1, n+1):
                card = ask(f'main > section:nth-of-type({i}) .ask-tutor', f'第 {i} / {n} 题', challenge=not teacher)
                assert '姓名' not in json.dumps(card, ensure_ascii=False)
    go('course/index.html?film=projection&part=6')
    p.wait_for_function('document.querySelector("video").readyState>=2')
    p.locator('#play').click()
    ask('#ai-edit-launcher', '第 6 / 13 段', attached=True)
    assert p.locator('video').evaluate('v=>v.paused')
    p.locator('#forward').click()
    ask('#ai-edit-launcher', '第 7 / 13 段')
    go('assets/vice-lab/index.html')
    p.locator('#loadingPanel.is-hidden').wait_for(state='attached')
    ask('#ai-edit-launcher', '夹紧原理', attached=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, headless=True, args=['--enable-unsafe-swiftshader'])
    try:
        for test in [drawing, chapters, assembly, engine, printing, privacy, standalone]:
            if args.only and test.__name__ not in args.only.split(','):
                continue
            p = browser.new_page(viewport={'width': 1366, 'height': 768})
            p.set_default_timeout(20000)
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.route('**/api/ai/**', intercept)
            p.route('https://api.deepseek.com/**', intercept)
            test()
            assert not errors, errors
            p.close()
            print('PASS', test.__name__, flush=True)
        print('Validated', len(seen), 'intercepted chats')
    finally:
        browser.close()
