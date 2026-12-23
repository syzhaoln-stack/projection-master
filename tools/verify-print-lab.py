"""End-to-end check against a built local preview.
Run node tools/print-fixtures.mjs first. Requires Python Playwright and Chrome.
The tests use a fresh browser profile. All files stay on this machine.
"""
import argparse
import io
import json
import math
import re
import sys
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
args = argparse.ArgumentParser()
args.add_argument('--port', type=int, default=5187)
args.add_argument('--output', type=Path, default=Path('.cache/ui-check'))
args.add_argument('--channel', default='chrome')
args.add_argument('--slice', action='store_true', help='Also require the local slicing service')
args.add_argument('--only', default='', help='One or more comma-separated test names')
options = args.parse_args()
out = options.output
out.mkdir(parents=True, exist_ok=True)
base = f'http://127.0.0.1:{options.port}/'
errors = []


def resize(x, y):
    p.set_viewport_size({'width': x, 'height': y})


def go(url=''):
    p.goto(base + url, wait_until='networkidle')


def shot(name, ms=350):
    p.wait_for_timeout(ms)
    p.screenshot(path=out/(name+'.png'))
    sizes = p.evaluate('() => [innerWidth,document.body.scrollWidth,document.documentElement.scrollWidth]')
    assert sizes[1] <= sizes[0] and sizes[2] <= sizes[0], (name, sizes)


def button(action, extra=''):
    return p.locator(f'[data-action="{action}"]{extra}').filter(visible=True).first


def act(action, extra=''):
    button(action, extra).click()


def val(k, v):
    act('set', f'[data-field="{k}"][data-value="{v}"]')


def step(i):
    act('step', f'[data-i="{i}"]')


def inner(selector):
    return p.locator(selector).first.inner_text()


def has(selector, fragment, timeout=20000):
    p.locator(selector).filter(has_text=fragment).first.wait_for(timeout=timeout)


def capture(action, filename):
    with p.expect_download() as d:
        act(action)
    d.value.save_as(out/filename)
    return out/filename


def machine():
    go()
    shot('工作台')
    # A release build only permits the Pages origin. Test export locally
    # without adding loopback to the live Worker or calling a model.
    p.route('**/api/ai/status', lambda route: route.fulfill(
        json={'ready': True}, headers={'Access-Control-Allow-Origin': '*'}))
    act('ai')
    p.locator('#ai-edit-panel[open]').wait_for()
    assert '3D 打印' in inner('[data-ai="target"]')
    assert '准备' in inner('[data-ai="scope"]')
    p.locator('[data-ai="review-sheet"]').click()
    p.unroute('**/api/ai/status')
    p.wait_for_function('document.querySelector("[data-collage]").naturalWidth===1560')
    assert p.locator('[data-collage]').evaluate('a=>a.naturalHeight') == 930
    shot('复核图')
    act('dismiss')
    act('devices')
    for brand,n in [('prusa',2),('creality',2),('bambu',4)]:
        act('brand',f'[data-brand="{brand}"]')
        assert p.locator('.machine-list [data-action=device]').count() == n
    shot('设备')
    act('device','[data-id=mini]')
    val('material','abs')
    step(3)
    has('.pl-scroll','不推荐 ABS')
    assert button('3mf').is_disabled() and button('stl').is_disabled()
    assert '返回调整参数' in button('next-step').inner_text()
    step(0)
    val('material','pla')
    p.locator('.pl-scroll details summary').first.click()
    size=p.locator('.pl-scroll [data-edit=scale]')
    size.fill('500')
    size.press('Enter')
    act('auto-fit')
    has('.pl-status','外廓在成型范围内')
    act('reset')
    step(1)
    act('under')
    p.wait_for_timeout(500)
    act('brush-add')
    box=p.locator('.pl-scene canvas').bounding_box()
    for dy in [0,.15,-.15,.25,-.25]:
        for dx in [0,.08,-.08,.14,-.14,.19,-.19]:
            p.mouse.click(box['x']+box['width']*(.5+dx),box['y']+box['height']*(.5+dy))
            p.wait_for_timeout(65)
            if '已标记 1 处' in inner('.pl-scroll'):
                break
        if '已标记 1 处' in inner('.pl-scroll'):
            break
    has('.pl-scroll','已标记 1 处')
    shot('加强支撑')
    act('brush-undo')
    has('.pl-scroll','已标记 0 处')
    step(0)
    val('material','petg')
    act('spec')
    val('surface','smooth')
    a=p.locator('dialog[open] [data-edit=temp]')
    d=p.locator('dialog[open] [data-edit=plate]')
    a.fill('242')
    d.click()
    assert d.evaluate('el=>el===document.activeElement')
    d.fill('62')
    a.click()
    act('dismiss')
    assert '242' in inner('.thermals') and '62' in inner('.thermals')
    val('material','pla')
    step(2)
    if options.slice:
        act('slice')
        p.locator('.insight').wait_for(timeout=45000)
        shot('本机切片')
        act('by-line')
        p.wait_for_timeout(300)
        act('play')
        act('layer-next')
        act('single')
    resize(390,844)
    shot('手机切片')
    step(0)
    act('temperatures')
    val('surface','textured')
    act('dismiss')
    step(2)
    assert not p.locator('.insight').count()


def fit():
    go('?mode=print&model=fit6')
    act('hole','[data-i="2"]')
    has('.fit-dock','Ø6.70')
    shot('配合试样')
    act('trial')
    p.locator('[data-test-axis]').fill('6.11')
    p.locator('[data-hole="0"]').fill('6.31')
    p.locator('[data-feel="0"]').select_option(label='偏紧')
    p.locator('[data-hole="1"]').fill('6.42')
    p.locator('[data-feel="1"]').select_option(label='顺滑')
    csv=capture('trial-save','synthetic.csv').read_text(encoding='utf-8-sig')
    assert '6.31' in csv and '顺滑' in csv
    act('fit-option','[data-gap="0.35"]')
    p.locator('dialog[open] .fit-config').wait_for()
    assert 'g35' in p.url and '6.70' in inner('.fit-config')
    shot('合页尺寸')
    act('dismiss')
    step(3)
    capture('3mf','gap35.3mf')
    q=json.loads(capture('json','gap35.json').read_text(encoding='utf-8-sig'))
    assert q['radialClearanceMm']==.35 and len(q['objects'])==3
    act('desk','[data-desk=assembly]')
    p.locator('.asm-card.active').wait_for()
    act('intro')
    act('fit-option','[data-gap="0.4"]')
    has('.fit-config','6.80')
    act('dismiss')
    act('mode','[data-mode=inspect]')
    shot('孔径联动')
    act('print-tray')
    p.locator('dialog[open] .fit-config').wait_for()
    assert 'g40' in p.url
    act('dismiss')
    resize(390,844)
    go('?mode=assembly&kit=pulley&gap=0.20')
    p.locator('.asm-card.active').wait_for()
    act('mode','[data-mode=inspect]')
    act('intro')
    shot('滑轮尺寸')
    act('dismiss')
    act('to-specimen')
    has('.fit-dock','8.40')


def exchange():
    go()
    path=Path('.cache/print-verification')
    for f in [path/'hinge.3mf',path/'fit8.3mf',path/'pulley-spin.3mf',path/'textbook51.stl',
              Path('.cache/print-public/parts/textbook51.step')]:
        p.locator('#pl-model-file').set_input_files(f)
        p.locator('dialog[open]').wait_for()
        assert '0 / 0' in inner('.dialog-main'), (f,inner('.dialog-main'))
        act('dismiss')
    shot('导入STEP')
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w',compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr('Metadata/plate_1.gcode','M83\nG1 Z0.2\n;TYPE:Perimeter\nG1 X22 E1\nG1 X22 Y30 E1\nG1 X0 Y30 E1\nG1 Y0 E1\nG1 Z0.4\n;TYPE:Internal infill\nG1 X22 Y30 E1\n')
        z.writestr('3D/3dmodel.model','<model/>')
    p.locator('#pl-path-file').set_input_files({'name':'readback.gcode.3mf','mimeType':'application/zip','buffer':buf.getvalue()})
    has('.insight','外部文件')
    p.locator('#pl-plan-file').set_input_files(out/'gap35.json')
    has('.subject','合页')
    step(3)
    names=zipfile.ZipFile(capture('next-step','restored.zip')).namelist()
    assert len([f for f in names if f.lower().endswith('.step')])==3
    assert not any('gcode' in f.lower() for f in names)


def examples():
    go('?mode=print&model=fit8')
    act('hole','[data-i="0"]')
    act('cases')
    shot('切片课例')
    act('case-tab','[data-i="1"]')
    shot('层高对照')
    act('watch-case','[data-id=layer12]')
    p.locator('.insight').wait_for()
    assert 'case=layer12' in p.url
    act('return-case')
    has('.subject','孔轴')
    has('.fit-dock','8.40')
    go('?mode=print&case=hinge-tree')
    p.locator('.insight').wait_for()
    assert '32.33' in inner('.insight') or '32.3' in inner('.insight')
    shot('预录路径')
    step(1)
    assert button('overlay','[data-value=read]').get_attribute('aria-pressed')=='true'
    shot('预录树状支撑')
    has('.recorded-settings','45°')
    assert not p.locator('[data-action=brush-add]').count()
    act('overlay','[data-value=demo]')
    assert not p.locator('.recorded-settings').count()
    assert button('brush-add').is_visible()
    has('.pl-status','粗估')
    assert 'PrusaSlicer' not in inner('.pl-status')
    has('.pl-scroll','不绘制底边')
    shot('切到几何示意')
    act('overlay','[data-value=read]')
    has('.pl-status','PrusaSlicer')
    has('.recorded-settings','45°')
    step(2)
    act('by-line')
    p.wait_for_timeout(480)
    act('play')
    shot('逐线')
    for x,y in [(390,844),(320,568)]:
        resize(x,y)
        shot('逐线'+str(x))
    resize(390,844)
    act('cases')
    act('watch-case','[data-id=pulley]')
    p.wait_for_url(re.compile('case=pulley'))
    shot('手机滑轮切片')
    step(0)
    val('material','petg')
    step(2)
    assert not p.locator('.insight').count() and 'case=' not in p.url


def course():
    def hop(i):
        p.locator('[data-course=next]').click()
        p.wait_for_url(re.compile(r'stage='+str(i)+r'(&|$)'))
        p.wait_for_timeout(200)

    go('?lesson=hinge')
    p.locator('.course-line').wait_for()
    shot('合页课1')
    for i in range(2,9):
        hop(i)
        shot('合页课'+str(i))
        if i==4:
            assert button('overlay','[data-value=read]').is_visible()
        if i==5:
            has('.insight','预录')
        if i==7:
            act('place')
            has('.asm-part-head','1 / 2')
            act('place')
            has('.asm-part-head','2 / 2')
            has('.course-copy','两件均已装入')
    act('op-more')
    has('.asm-dock','67 °')
    assert '折起' in button('op-more').inner_text()
    assert '展开' in button('op-less').inner_text()
    act('gap-map','.asm-clearance')
    act('fit-option','[data-gap="0.4"]')
    has('.asm-compare','6.80')
    has('.asm-fit-detail','0.40 mm')
    has('.asm-fit-detail','0.45 mm')
    has('.asm-dock','67 °')
    assert 'gap=0.40' in p.url
    shot('合页换孔')
    act('dismiss')
    act('op-less')
    has('.asm-dock','37 °')
    resize(390,844)
    act('gap-map','.asm-gap-link')
    shot('手机合页换孔')
    has('.asm-compare','37°')
    act('fit-option','[data-gap="0.3"]')
    has('.asm-compare','6.60')
    act('dismiss')
    resize(1440,900)
    p.locator('[data-course=exit]').click()
    assert p.locator('.asm-models').is_visible()
    assert 'kit=hinge' in p.url
    resize(390,844)
    go('?lesson=hinge&stage=2')
    shot('手机选孔')
    act('hole','[data-i="3"]')
    has('.course-copy','6.80')
    has('.fit-dock','6.80')
    hop(3)
    hop(4)
    assert p.locator('[data-action=overlay]').count()==0
    hop(5)
    assert p.locator('.insight').count()==0
    assert 'case=hinge' in p.locator('.course-task a').get_attribute('href')
    shot('非预录方案')
    p.locator('[data-course=menu]').click()
    has('.course-pop','已看示意')
    p.locator('[data-course="6"]').click()
    has('.course-copy','6.80')
    has('.asm-dock','0.40')
    shot('手机装配课')
    go('?mode=assembly&kit=pulley')
    act('mode','[data-mode=operate]')
    act('op-more')
    has('.asm-dock','90 °')
    act('gap-map','.asm-gap-link')
    act('fit-option','[data-gap="0.2"]')
    has('.asm-compare','8.40')
    has('.asm-fit-detail','1.50 mm')
    has('.asm-dock','90 °')
    shot('滑轮换孔')


def vice():
    go('?mode=assembly&kit=vice')
    p.locator('.asm-card.active').wait_for()
    def center(selector):
        box=p.locator(selector).first.bounding_box()
        return (box['x']+box['width']*.5,box['y']+box['height']*.5)
    def drop(ok):
        sx,sy=center('.asm-card.active .asm-piece')
        x,y=center('.asm-cue')
        p.mouse.move(sx,sy)
        p.mouse.down()
        p.mouse.move(sx-90,sy+55,steps=5)
        p.mouse.move(x if ok else x+130,y,steps=9)
        if ok:
            shot('虎钳拖入',80)
        p.mouse.up()
    shot('虎钳装配')
    drop(False)
    has('.asm-part-head','0 / 14')
    drop(True)
    has('.asm-part-head','1 / 14')
    act('auto')
    p.wait_for_timeout(1420)
    act('pause')
    shot('虎钳暂停')
    act('pause')
    has('.asm-instruction h3','装配完成',95000)
    has('.asm-part-head','14 / 14')
    shot('虎钳完成',520)
    act('mode','[data-mode=operate]')
    act('op-less')
    has('.asm-dock','35.34 mm')
    act('mode','[data-mode=take]')
    act('place')
    has('.asm-part-head','1 / 14')
    act('undo')
    has('.asm-part-head','0 / 14')


def transmission():
    go('?mode=assembly&kit=vice&cut=1')
    p.locator('.asm-section').wait_for()
    shot('虎钳剖视')
    wheel=p.locator('.asm-wheel')
    def turn(n, target):
        r=wheel.bounding_box()
        def pt(v):
            a=(v-.25)*2*math.pi
            return (r['x']+r['width']*(.5+.35*math.cos(a)),r['y']+r['height']*(.5+.35*math.sin(a)))
        p.mouse.move(*pt(0))
        p.mouse.down()
        for i in range(1,round(abs(n)*24)+1):
            p.mouse.move(*pt(i/24*(1 if n>0 else -1)))
        p.mouse.up()
        assert wheel.get_attribute('aria-valuenow')==target, wheel.get_attribute('aria-valuetext')

    turn(1,'35.34')
    assert '35.34 mm' in p.locator('.asm-callout text').text_content()
    has('.asm-dock','35.34 mm')
    shot('虎钳一圈')
    act('side')
    shot('正视剖面')
    turn(-1.25,'40.34')
    act('board')
    assert 'board=1' in p.url and p.locator('.asm-rail').is_hidden()
    has('.asm-callout','螺母平移')
    has('.asm-callout','丝杠转动')
    turn(1,'36.34')
    shot('放大讲解')
    for x,y in [(390,844),(320,568),(568,320),(1366,768)]:
        resize(x,y)
        shot('讲解'+str(x))
        assert wheel.is_visible() and button('board').is_visible()
        assert p.evaluate("""()=>{const q=s=>document.querySelector(s).getBoundingClientRect();
         const d=q('.asm-callout text'),a=q('.asm-lecture button'),b=q('.asm-wheel'),c=q('.asm-dock');
         return (d.bottom<a.top||d.right<=a.left||d.top>a.bottom)&&b.bottom<=innerHeight&&c.bottom<=innerHeight}""")
    turn(-1,'40.34')
    p.keyboard.press('Escape')
    assert 'board=' not in p.url and 'cut=1' in p.url and p.locator('.asm-rail').is_visible()
    act('section')
    assert 'cut=' not in p.url
    resize(390,844)
    act('section')
    turn(.25,'39.34')
    for x,y in [(390,844),(320,568),(844,390),(568,320),(1366,768)]:
        resize(x,y)
        shot('虎钳剖视'+str(x))
        assert button('section').is_visible()
    p.emulate_media(reduced_motion='reduce')
    for key,direction,value,msg,disabled in [('Home',.5,'0.00','已闭合','op-less'),
                                             ('End',-.5,'55.00','已达最大开度','op-more')]:
        wheel.press(key)
        has('.asm-crank',msg)
        assert button(disabled).is_disabled()
        turn(direction,value)
        shot('虎钳'+msg)
    act('section')
    act('mode','[data-mode=build]')
    assert p.locator('.asm-crank').is_hidden()


def source():
    go('?mode=lab')
    if not p.locator('#mechanical-workflow').is_visible():
        p.locator('#workflow-toggle').click()
    p.locator('[data-flow=prepare]').click()
    has('[data-flow=status]','起点已就绪',40000)
    p.locator('[data-flow=preview]').click()
    p.locator('[data-flow=apply]').click()
    has('[data-flow=status]','已核对：B3刀具长度30',40000)
    p.locator('#open-print').click()
    has('.subject','5-5')
    shot('改参带入')
    step(3)
    info=json.loads(capture('json','edited.json').read_text(encoding='utf-8-sig'))
    assert re.search(r"'slotLength': 30(?:,|})",str(info['sourceParameters'])) and info['health']['closed']
    act('desk','[data-desk=explore]')
    p.wait_for_timeout(1200)
    shot('三视图')
    p.locator('#open-print').click()
    has('.subject','5-5')
    step(3)
    again=json.loads(capture('json','edited-return.json').read_text(encoding='utf-8-sig'))
    assert again['sourceKey']==info['sourceKey']


def paper_positions():
    """Return the actual screen transform in each view, not its nominal dimensions."""
    drawing=p.locator('dialog[open] [data-paper-ink]:not([hidden]) svg')
    assert drawing.count()==3
    f,s,t=drawing.evaluate_all("""els=>els.map(el=>{
      const m=el.getScreenCTM();return [m.a,m.d,m.e,m.f];
    })""")
    assert all(abs(view[0]-f[0])<.003 and abs(view[1]-f[0])<.003 for view in (f,s,t)),(f,s,t)
    assert abs(f[2]-t[2])<.16 and abs(f[3]-s[3])<.16,(f,s,t)
    assert f[2]<s[2] and f[3]<t[3],(f,s,t)
    assert p.locator('dialog[open] .dialog-main').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    return f,s,t


def trial_copy():
    """Check the actual exported geometry and cut parameters across a round trip."""
    def highlights():
        # A surface viewed edge-on is a real line with zero box height.
        # Check its painted stroke and active layer, not :visible.
        return p.locator('dialog[open] [data-paper-ink]:not([hidden]) [data-paper-mark]').evaluate_all("""nodes=>
          nodes.filter(el=>getComputedStyle(el).display!=='none'&&el.getTotalLength()>0
            && parseFloat(getComputedStyle(el).strokeWidth)>0).length""")
    def rd(action):
        p.locator('[data-r="'+action+'"]').filter(visible=True).first.click()
    def record(name, caption):
        p.locator('#open-print').click()
        has('.subject',caption,40000)
        step(3)
        data=json.loads(capture('json',name+'.json').read_text(encoding='utf-8-sig'))
        assert data['health']['closed'] and data['sourceKey']
        shot(name)
        return data
    def resume():
        back=p.locator('.pl-nav [data-desk=compound]')
        assert back.inner_text()=='回组合体' and back.is_visible()
        back.click()
        p.locator('#read-desk').wait_for()

    go('?mode=compound&model=textbook56&stage=1&cut=1')
    p.locator('.rd-cut-handle').wait_for()
    center=p.locator('[data-cut-number=y]')
    center.fill('5.25')
    rd('cut-preview')
    p.locator('#read-desk.rd-cut-after').wait_for()
    after=record('切后试印','试切副本')
    assert after['sourceParameters']['appliedCutters']==['cut-v']
    assert after['sourceParameters']['cutterValues']['cut-v']['y']==.525
    act('drawings')
    has('.cut-evidence','81.1')
    assert [e.inner_text() for e in p.locator('td[data-area=footprint]').all()]==['415.3','415.3']
    assert [e.inner_text() for e in p.locator('td[data-area=area]').all()]==['0','81.1']
    original=paper_positions()
    has('.paper-key','底槽下表面')
    assert highlights()==3
    shot('试切对照_切后')
    act('paper-state','[data-value=before]')
    assert paper_positions()==original
    has('.paper-key','待切材料')
    shot('试切对照_切前')
    act('paper-mark')
    assert highlights()==0
    act('paper-state','[data-value=after]')
    assert highlights()==0
    act('paper-mark')
    assert highlights()==3
    act('paper-state','[data-value=before]')
    act('dismiss')
    assert json.loads(capture('json','图纸切前时导出.json').read_text(encoding='utf-8-sig'))['sourceKey']==after['sourceKey']
    for width,height in [(320,568),(390,844),(568,320),(844,390)]:
        p.set_viewport_size({'width':width,'height':height})
        shot('试切返回'+str(width))
        assert p.locator('.pl-header').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        act('drawings')
        paper_positions()
        shot('切前后对照'+str(width))
        act('dismiss')
        assert p.locator('.pl-nav [data-desk=compound]').evaluate("""el=>{
          const r=el.getBoundingClientRect();
          return r.width>=44 && r.height>=28 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }""")
    resume()
    p.locator('#read-desk.rd-cut-after').wait_for()
    rd('cut-back')
    assert center.input_value()=='5.25'
    p.set_viewport_size({'width':1536,'height':936})
    before=record('切前试印','切前原件')
    assert before['sourceParameters']['appliedCutters']==[]
    assert before['sourceKey']!=after['sourceKey']
    act('drawings')
    paper_positions()
    assert p.locator('dialog[open] .paper-switch').count()==0
    act('dismiss')
    resume()
    assert center.input_value()=='5.25'
    rd('cut-apply')
    p.wait_for_function("()=>new URL(location).searchParams.get('stage')==='2'")
    committed=record('确认底槽','当前步骤')
    assert committed['sourceKey']==after['sourceKey']
    assert committed['sourceParameters']==after['sourceParameters']

    go('?mode=compound&model=textbook51&stage=4&cut=1&holes=none&tool=base-hole-right')
    p.locator('.rd-cut-handle').wait_for()
    rd('cut-preview')
    p.locator('#read-desk.rd-cut-after').wait_for()
    right=record('右孔试印','试切副本')
    assert right['sourceParameters']['appliedCutters']==['base-hole-right']
    resume()
    rd('cut-stop')
    assert 'holes=none' in p.url

    go('?mode=compound&model=textbook51&stage=3&cut=1')
    p.locator('.rd-cut-handle').wait_for()
    p.locator('[data-cut-number=x]').fill('4')
    center.fill('23.5')
    rd('cut-preview')
    p.locator('#read-desk.rd-cut-after').wait_for()
    messages=[]
    def warning(dialog):
        messages.append(dialog.message)
        dialog.accept()
    p.once('dialog',warning)
    p.locator('#open-print').click()
    assert messages and '0 mm' in messages[0]
    rd('cut-back')
    rd('cut-reset')
    assert center.input_value()=='20.5'


def run():
    global p
    selected = set(options.only.split(',')) if options.only else set()
    suite=[machine, fit, exchange, examples, course, vice, transmission, source, trial_copy]
    with sync_playwright() as w:
        browser=w.chromium.launch(channel=options.channel,headless=True,
            args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
        for test in suite:
            if selected and test.__name__ not in selected:
                continue
            p=browser.new_page(viewport={'width':1536,'height':936},locale='zh-CN')
            p.set_default_timeout(20000)
            p.on('pageerror',lambda e:errors.append(e.stack))
            p.on('requestfailed',lambda r:print(r.failure,r.url[:120],flush=True) if 'ABORTED' not in r.failure else None)
            p.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>399 else None)
            p.on('console',lambda msg:errors.append(msg.text[:450]) if msg.type=='error' else None)
            try:
                test()
                assert not errors, errors
                print('PASS',test.__name__,flush=True)
            except Exception:
                print('FAIL',test.__name__,errors,flush=True)
                p.screenshot(path=out/('failure-'+test.__name__+'.png'))
                raise
            finally:
                p.close()
        browser.close()


if __name__=='__main__':
    run()
