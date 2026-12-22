"""Run against a built, local preview. Requires Playwright for Python and Chrome.
Checks only local state and rendering. Does not send requests to a printer or AI.
"""
import argparse
import json
import sys
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
args=argparse.ArgumentParser()
args.add_argument('--port',type=int,default=5187)
args.add_argument('--channel',default='chrome')
args.add_argument('--only',default='')
args.add_argument('--output',type=Path,default=Path('.cache/reading-ui'))
options=args.parse_args()
out=options.output
out.mkdir(parents=True,exist_ok=True)
base=f'http://127.0.0.1:{options.port}/'
failures=[]
log=[]


def size(w=1536,h=936):
    p.set_viewport_size({'width':w,'height':h})


def go(q):
    p.goto(base+q,wait_until='domcontentloaded')
    if '?mode=lab' in q:
        see('#lab-path').wait_for()
        p.wait_for_function("()=>document.querySelector('#lab-path').childElementCount>0")
    if ('?mode=explore' in q or '?mode=compound' in q) and 'view=free' not in q:
        ready()


def ev(script,arg=None):
    return p.evaluate(script,arg)


def see(css):
    return p.locator(css).filter(visible=True).first


def tap(css):
    see(css).click()


def rd(action,key=None):
    tap(f'[data-r="{action}"]'+(f'[data-v="{key}"]' if key is not None else ''))


def ready():
    see('#read-desk:not([aria-busy=true]) .rd-canvas canvas').wait_for()
    p.wait_for_function('''()=>document.querySelector('.rd-sheet .rd-outline')
        && !document.querySelector('.rd-wait').getClientRects().length''')


def setting(css,value):
    ev("""([selector,x])=>{
      const a=document.querySelector(selector); a.value=x;
      a.dispatchEvent(new Event('input',{bubbles:true}));
    }""",[css,value])


def query():
    return {k:a[0] for k,a in parse_qs(urlsplit(ev('location.href')).query).items()}


def shot(name,ms=200):
    p.wait_for_timeout(ms)
    p.screenshot(path=out/(name+'.png'))
    rects=ev("""()=>[...document.querySelectorAll('html,body,#appbar,#read-desk,.rd-lesson,.rd-study,#lab-shell,.lab-workspace,.lab-task-card,.bf-controls,.rd-nav,.rd-paper')]
     .filter(e=>e.offsetWidth&&e.checkVisibility({visibilityProperty:true})).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])""")
    log.append([name,p.url,rects])
    assert all(b>=c-2 for _,b,c,*rest in rects),(name,rects)
    assert not failures,failures


def picked():
    p.wait_for_function("""()=>document.querySelectorAll('.rd-sheet .rd-pin').length===3&&
      !document.querySelector('.rd-point').hidden""")
    assert see('.rd-selection b').inner_text() in ('棱上 P 点','表面取点 P','已锁定 P 点')
    coords=ev("""()=>[...document.querySelectorAll('.rd-sheet .rd-pin')].map(x=>{
        let v=x.transform.baseVal[0].matrix;return [v.e,v.f]})""")
    assert abs(coords[0][0]-coords[2][0])<.03 and abs(coords[0][1]-coords[1][1])<.03,coords


def hit_pin(view=0):
    ev("""(i)=>{const a=document.querySelectorAll('.rd-pin')[i].querySelector('circle');
        const r=a.getBoundingClientRect();a.dispatchEvent(new PointerEvent('click',
        {bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerType:'mouse'}))}""",view)


def basics():
    go('?mode=lab')
    assert query().get('case')=='orthographic'
    shot('01_投射方向')
    tap('[data-b=play]')
    p.wait_for_function('()=>+document.getElementById("bf-progress").value<95')
    p.wait_for_function('()=>+document.getElementById("bf-progress").value===100')
    for key in ['central','oblique','orthographic']:
        tap(f'[data-value="{key}"]')
        assert 'case' in query() and query()['case']==key
        tap('[data-answer=yes]')
        tap('#lab-primary-action')
        assert '判断' in see('#lab-feedback').inner_text()
    tap('[data-b=next]')
    assert query()['lesson']=='point'
    shot('02_共轴')
    def circles():
        return ev("""()=>Object.fromEntries([...document.querySelectorAll('.bf-book [data-lab-mark=A]')].map(g=>{
            const c=g.querySelector('circle');return [g.dataset.markView,[c.cx.baseVal.value,c.cy.baseVal.value]]}))""")
    before=circles()
    setting('#lab-point-z',1.75)
    after=circles()
    assert before['top']==after['top']
    for v in ['front','side']:
        assert before[v][0]==after[v][0] and after[v][1]<before[v][1]
    assert query()['point']=='1.35,0.85,1.75'
    p.reload(wait_until='domcontentloaded')
    see('#lab-path').wait_for()
    assert see('#lab-point-z').input_value()=='1.75'
    tap('[data-b=fold]')
    p.wait_for_function("""()=>+document.querySelector('.bf-fold input').value===90""")
    shot('03_展开',375)
    assert ev("""()=>document.querySelector('#lab-path').textContent.includes("a″")""")
    setting('.bf-fold input',45)
    shot('03_转动中')
    setting('.bf-fold input',0)
    for c in ['front','side']:
        tap(f'#lab-answer-options [data-answer="{c}"]')
    tap('#lab-primary-action')
    assert '正确' in see('#lab-feedback').inner_text()
    size(390,844)
    tap('[data-b=retry]') if see('[data-b=retry]').is_visible() else tap('#lab-primary-action')
    tap('[data-b=axis][data-key=x]')
    assert see('#lab-point-x').is_visible() and not see('#lab-point-y').is_visible()
    shot('04_手机拖动')
    size(1366,768)
    for lesson,variants in [('line',['front-parallel','front-perpendicular','general']),
                            ('plane',['horizontal','front-perpendicular','general']),
                            ('relation',['point-on-line','line-in-plane','skew-lines'])]:
        tap(f'[data-lab-lesson={lesson}]')
        for key in variants:
            tap(f'[data-value="{key}"]')
            assert query()['case']==key
            tap('[data-b=target][data-key=A]')
            tap('.bf-book [data-key=side]')
            see('.bf-views [data-key=side][aria-pressed=true]').wait_for()
            tap('.bf-views [data-key=iso]')
            assert ev("()=>document.querySelectorAll('.bf-book [data-lab-mark]').length")>=4
            if key=='line-in-plane':
                assert 'α' in p.locator('#lab-path').text_content()
                shot('05_线在面内')
            if key=='skew-lines':
                labels=ev("()=>document.querySelector('.bf-book svg').textContent")
                assert 'b″(a″)' in labels and 'd(c)' in labels,labels
                shot('05_两直线交叉')
                size(390,844)
                shot('06_重影点手机')
                size(1366,768)
            tap('[data-b=plate][data-key=cards]')
            assert see('#lab-view-side').is_visible()
            tap('[data-b=plate][data-key=book]')
            tap('#lab-answer-options button')
            tap('#lab-primary-action')
            assert see('#lab-feedback').is_visible()
    tap('[data-b=next]')
    ready()
    assert query()['mode']=='compound'


def compound():
    go('?mode=compound')
    ready()
    shot('07_底板')
    assert see('#study-toggle').inner_text()=='跟着做'
    tap('#study-toggle')
    assert see('#study-toggle').inner_text()=='读图引导'
    assert see('#compound-next-stage').inner_text()=='加上拱顶立板'
    tap('#compound-next-stage')
    tap('#study-toggle')
    ready()
    assert query()['model']=='textbook51' and query()['stage']=='2'
    tap('#study-toggle')
    assert see('#compound-next-stage').inner_text()=='加上圆筒和肋板'
    tap('#study-toggle')
    ready()
    for model,steps in [('textbook51',4),('textbook55',5),('textbook56',5)]:
        rd('model',model)
        ready()
        for i in range(steps):
            rd('stage',i)
            ready()
            assert query()['model']==model and int(query()['stage'])==i+1
            assert not see('[data-r=default]').is_visible()
            picked()
            if model=='textbook51' and i==3:
                shot('08_支座孔')
                rd('compare')
                picked()
                assert '看底板孔' in see('[data-r=compare]').inner_text()
                shot('08_圆筒孔')
                rd('compare')
                for key,n in [('length','by-length'),('height','by-height'),('width','by-width')]:
                    rd('law',key)
                    assert ev("()=>document.querySelectorAll('.rd-sheet .rd-guide').length")==1
                    assert p.locator('.rd-guide.'+n).evaluate("e=>e.getTotalLength()>25&&getComputedStyle(e).stroke!=='none'")
                    assert p.locator('.rd-arrow').first.evaluate('e=>e.getTotalLength()>0')
                    shot('09_'+key)
                rd('locate')
                assert ev("()=>document.querySelectorAll('.rd-guide').length")==3
            if model=='textbook55' and i==4:
                hit_pin()
                assert see('[data-r=variant]').is_visible()
                a=ev("()=>document.querySelectorAll('.rd-pin')[2].getAttribute('transform')")
                rd('variant')
                assert a!=ev("()=>document.querySelectorAll('.rd-pin')[2].getAttribute('transform')")
                shot('10_重合棱')
                rd('hide')
                assert not p.locator('#read-desk .rd-hidden').count()
                rd('hide')
                # A single horizontal SVG segment has height zero even when painted.
                assert p.locator('#read-desk .rd-hidden').first.evaluate("e=>e.getTotalLength()>0&&getComputedStyle(e).strokeDasharray!=='none'")
                rd('focus','side')
                assert see('.rd-sheet').get_attribute('data-single')=='side'
                shot('11_单幅放大')
                rd('focus','side')
                rd('clean')
                assert not see('.rd-pin').is_visible()
                see('.rd-canvas canvas').click()
                assert p.locator('[data-face-view]').count()==3
                rd('face-point')
                picked()
                shot('11_实体取点')
                size(390,844)
                rd('locate')
                shot('12_槽口手机')
                size()
            rd('test')
            rd('answer',0)
            if see('[data-r=reveal]').is_visible():
                assert not see('button.right').is_visible()
                rd('reveal')
            assert see('button.right').is_visible()
            rd('test')
    rd('model','textbook51')
    ready()
    tap('#study-toggle')
    tap('[data-compound-stage="0"]')
    assert not see('#compound-boolean-card').is_visible()
    assert not see('[data-boolean-action=toggle-tool]').is_visible()
    assert see('#compound-next-stage').inner_text()=='加上拱顶立板'
    size(390,844)
    shot('13_自由实验')
    size()
    tap('#study-toggle')
    ready()
    rd('help')
    assert see('.rd-help').is_visible()
    p.keyboard.press('Escape')
    tap('#doc-tabs [data-mode=lab]')
    assert see('#lab-shell').is_visible()



def construction():
    """One primary operation, fixed-scale drawing and reversible cuts."""
    size(1420,888)
    go('?mode=compound&model=textbook51&stage=1&view=free')
    next_step='#compound-next-stage'
    prev='#compound-prev-stage'
    detail='#compound-boolean-card summary'
    def projection():
        p.wait_for_function("""()=>document.querySelector('#compound-kernel-status').dataset.tone==='passed'&&
          document.querySelectorAll('[data-compound-image][data-projection-source="exact-brep"]').length===3&&
          [...document.querySelectorAll('[data-compound-image]')].every(e=>e.complete&&e.naturalWidth)""")
        p.wait_for_function("()=>document.querySelector('.sheet-scale').textContent==='三图同尺度'")
        return ev("()=>Array.from(document.querySelectorAll('[data-compound-image]'),i=>i.src)")
    def same_scale():
        scales=ev("""()=>[...document.querySelectorAll('[data-compound-image]')].map(img=>{
          let a=decodeURIComponent(img.src).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
          const r=img.getBoundingClientRect();
          return Math.min(r.width/a[2],r.height/a[3]);})""")
        assert min(scales)>0 and max(scales)-min(scales)<.01,scales
        assert ev("""()=>new Set(Array.from(document.querySelectorAll('.compound-stage'),b=>Math.round(b.getBoundingClientRect().top))).size""")==1
        assert ev("""()=>[...document.querySelectorAll('#compound-shell,.compound-workspace,.compound-step-card,#compound-sequence,.compound-projection-board')]
          .every(e=>e.scrollWidth-e.clientWidth<3)""")
    labels=['加上拱顶立板','加上圆筒和肋板','定位第一个孔','切出中心孔','切出左底板孔','切出右底板孔','对照三视图']
    states=[]
    for i,label in enumerate(labels):
        images=projection()
        assert see(next_step).inner_text()==label
        assert see(detail).is_visible()==(i>=3)
        assert see('.compound-question').is_visible()==(i==6)
        assert p.locator('.compound-stage-actions .compound-primary-action:visible').count()==1
        assert not see('[data-boolean-action=toggle-apply]').is_visible()
        same_scale()
        if i in [0,3,5,6]:
            shot(f'构形_{i}')
        if i==3:
            tap(detail)
            assert see('[data-compound-cutter=bore]').is_visible()
            assert not see('[data-boolean-action=toggle-apply]').is_visible()
            assert not see('.task-holes').is_visible()
            assert not see('.compound-equation').is_visible()
            shot('构形_可选微调')
            tap('[data-compound-cutter=base-hole-left]')
            assert see(next_step).inner_text()=='切出左底板孔'
            tap('[data-compound-cutter=bore]')
            tap(detail)
            assert see('.task-holes').is_visible()
        if i==4:
            tap('#compound-demo-button')
            p.wait_for_function("""()=>{const v=document.querySelector('#compound-demo video')
              return !v.paused && !v.error && v.readyState>=2 && v.currentTime>.1 && v.textTracks.length===2}""")
            ev("""()=>{const v=document.querySelector('#compound-demo video')
              v.pause();v.textTracks[0].mode='hidden';v.currentTime=36}""")
            p.wait_for_function("""()=>{const v=document.querySelector('#compound-demo video')
              return !v.seeking && v.readyState>=2 && v.textTracks[0].cues?.length===8 &&
              v.textTracks[0].activeCues?.[0]?.text.includes('左视图') &&
              document.querySelector('#compound-demo footer strong').textContent==='左视图'}""")
            shot('构形_看演示')
            p.keyboard.press('Escape')
            p.wait_for_function("()=>document.activeElement.id==='compound-demo-button'")
            tap('#compound-demo-button')
            p.wait_for_function("""()=>{const v=document.querySelector('#compound-demo video')
              return !v.paused && v.currentTime>36}""")
            tap('#compound-demo form button')
            p.wait_for_function("()=>document.querySelector('#compound-demo video').paused")
            assert projection()==images
            assert see(next_step).inner_text()==label
        if i>=3:
            assert p.locator('.task-holes .cut').count()==i-3
            if states:
                assert images!=states[-1]
            states.append(images)
        if i<6:
            tap(next_step)
    tap(prev)
    assert projection()==states[-2]
    tap(next_step)
    assert projection()==states[-1]
    tap('[data-sheet-action=guides]')
    see('.sheet-guides .turn-line').wait_for()
    assert p.locator('.sheet-guides polyline').count()==6
    assert p.locator('.sheet-guides circle').count()==2
    shot('构形_三等')
    for key in ['front','top','side']:
        tap('[data-zoom-view="'+key+'"]')
        assert p.locator('.compound-view-card:visible').count()==1
        assert not see('.sheet-guides .turn-line').is_visible()
        if key=='front':
            shot('构形_放大')
            tap('#compound-demo-button')
            see('#compound-demo[open]').wait_for()
            p.keyboard.press('Escape')
            p.locator('#compound-demo').wait_for(state='hidden')
            assert see('.compound-projection-board').get_attribute('data-focus')=='front'
            assert p.locator('.compound-view-card:visible').count()==1
            p.keyboard.press('Escape')
        else:
            tap('[data-zoom-view="'+key+'"]')
        see('.sheet-guides .turn-line').wait_for()
        same_scale()
    tap('[data-sheet-action=bold-edges]')
    heavy=projection()
    assert all('stroke-width="2.8"' in unquote(s) for s in heavy)
    assert heavy!=states[-1]
    tap('[data-sheet-action=hidden-lines]')
    assert projection()!=heavy
    tap('[data-sheet-action=hidden-lines]')
    tap('[data-sheet-action=bold-edges]')
    assert projection()==states[-1]
    for x,y in [(1920,1080),(1366,768),(1280,720),(1024,768),(851,680),(390,844),(320,568)]:
        size(x,y)
        p.wait_for_timeout(160)
        same_scale()
        if x<=390:
            tap('[data-scroll-view=model]')
            shot('构形_按钮_'+str(x))
            tap('[data-scroll-view=paper]')
        shot('构形_对齐_'+str(x))
    size()
    tap('[data-sheet-action=guides]')
    tap('.compound-question summary')
    tap('[data-compound-answer]')
    tap('#compound-submit')
    assert see('#compound-feedback').is_visible()
    for example in ['5-5','5-6']:
        tap(f'[data-compound-lesson="example-{example}"]')
        assert not see('#compound-demo-button').is_visible()
        for i in range(5):
            projection()
            same_scale()
            assert see('.compound-stage.active').get_attribute('data-compound-stage')==str(i)
            assert see(next_step).bounding_box()['y']>see('.task-heading').bounding_box()['y']>0
            if i<4:
                tap(next_step)
            else:
                assert see(next_step).inner_text()=='对照三视图'
                shot('构形_'+example)
    tap(next_step)
    ready()
    assert query()['model']=='textbook56'
    assert query()['stage']=='5'



def editing():
    """Operate a different hole, move it in mm, return to the saved task."""
    size(1366,768)
    go('?mode=compound&model=textbook51&stage=1&view=free')
    tap('[data-compound-stage="3"]')
    def exact():
        p.wait_for_function("""()=>document.querySelector('#compound-kernel-status').dataset.tone==='passed'&&
          document.querySelectorAll('[data-compound-image][data-projection-source="exact-brep"]').length===3""")
        return ev("()=>Array.from(document.querySelectorAll('[data-compound-image]'),i=>i.src)")
    opened='#compound-boolean-card summary'
    trigger='#compound-next-stage'
    left='[data-compound-cutter=base-hole-left]'
    right='[data-compound-cutter=base-hole-right]'
    slider='[data-cutter-axis=z]'
    original=exact()
    tap(opened)
    tap(right)
    assert see(trigger).inner_text()=='切出右底板孔'
    assert see(slider).input_value()=='1.05' and see(slider).get_attribute('aria-valuetext')=='10.5 mm'
    tap(trigger)
    right_only=exact()
    assert right_only!=original
    tap(opened)
    tap(right)
    assert see(trigger).inner_text()=='定位中心孔'
    assert not see('[data-boolean-action=toggle-apply]').is_visible()
    setting(slider,1.0)
    moved=exact()
    assert moved[1]!=right_only[1] and moved[2]!=right_only[2]
    assert see(slider).get_attribute('aria-valuetext')=='10.0 mm'
    tap(trigger)
    assert see(trigger).inner_text()=='切出中心孔'
    assert not see(left).is_visible()
    tap(trigger)
    exact()
    assert see(trigger).inner_text()=='切出左底板孔'
    tap(trigger)
    exact()
    assert '错开' in see('#compound-stage-note').inner_text()
    shot('构形_错位两孔')
    tap(opened)
    tap('[data-boolean-action=reset-cutters]')
    exact()
    assert '错开' not in see('#compound-stage-note').inner_text()
    tap(opened)
    tap('#compound-prev-stage')
    assert see(trigger).inner_text()=='切出左底板孔'
    tap('#compound-prev-stage')
    assert exact()==right_only
    tap('#compound-prev-stage')
    assert exact()==original
    tap('#compound-prev-stage')
    assert see('.compound-stage.active').get_attribute('data-compound-stage')=='2'
    for width,height in [(320,568),(375,667),(390,844),(768,1024)]:
        size(width,height)
        tap('[data-compound-stage="0"]')
        tap('[data-scroll-view=model]')
        for stage in [0,3]:
            if stage:
                tap('[data-compound-stage="3"]')
            exact()
            bounds=see(trigger).bounding_box()
            assert bounds['y']+bounds['height']<=height+1,(width,bounds)
            assert ev("()=>document.querySelector('.compound-workspace').scrollWidth<=innerWidth")
            if stage==0:
                shot('构形_开场_'+str(width))
                tap('[data-open-sheet]')
                assert see('.compound-projection-panel').is_visible()
                assert not see('.compound-model-panel').is_visible()
                tap('[data-scroll-view=model]')
        tap('[data-scroll-view=paper]')
        p.wait_for_timeout(180)
        assert see('[data-scroll-view=paper]').get_attribute('aria-pressed')=='true'
        rect=see('.compound-projection-panel').bounding_box()
        assert rect['y']+rect['height']<=height+1 and rect['y']>0,(width,rect)
        assert abs(rect['y']-see('.compound-workspace').bounding_box()['y']-7)<1
        assert not see('.compound-model-panel').is_visible()
        cta=see(trigger).bounding_box()
        assert cta['y']+cta['height']<=height+1,(width,cta)
        shot('构形_手机图_'+str(width))
        tap('[data-scroll-view=model]')
        assert see(trigger).inner_text()=='切出中心孔'
        assert see('.compound-workspace').evaluate('e=>e.scrollTop<2')
    go('?mode=compound&model=textbook51&stage=4&view=free&guides=1')
    see('.sheet-guides .turn-line').wait_for()
    assert see('[data-scroll-view=paper]').get_attribute('aria-pressed')=='true'


def catalog():
    go('?mode=explore&model=textbookFlange')
    ready()
    shot('14_轮盘')
    rd('test')
    rd('answer',0)
    assert not see('.rd-exercise button.right').is_visible()
    assert see('.rd-hint').is_visible()
    shot('15_第一次尝试')
    rd('answer',1)
    assert see('.rd-exercise button.right').is_visible()
    rd('test')
    for chapter,keys in [(4,['ObliqueCylinder','SlotCylinder']),(5,['51','55','56']),
                         (7,['KeyedShaft','Flange']),(10,['ValveAdapter'])]:
        rd('chapter',chapter)
        ready()
        for suffix in keys:
            model='textbook'+suffix
            rd('model',model)
            ready()
            for i in range(2):
                rd('stage',i)
                picked()
                assert query()['model']==model
                shot('16_'+suffix+'_'+str(i+1),70)
                rd('test')
                rd('answer',0)
                rd('test')
            rd('match','front')
            p.wait_for_function("""()=>document.querySelector('.rd-canvas').dataset.aligned==='front'""")
            rd('match','iso')
    size(390,844)
    see('.rd-mobile-chapter').select_option('7')
    ready()
    shot('17_手机章节')
    assert query()['model']=='textbookKeyedShaft'
    tap('#open-print')
    see('.subject').wait_for()
    assert '键槽' in see('.subject').inner_text()
    if not see('[data-desk=explore]').is_visible():
        tap('[data-action=navigation]')
    tap('[data-desk=explore]')
    ready()
    assert query()['model']=='textbookKeyedShaft'


def quiz():
    go('?mode=quiz')
    see('.rd-exam').wait_for()
    assert not see('.rd-view-label').is_visible()
    assert not see('.rd-sheet').is_visible() and see('[data-slot=below]').is_visible()
    shot('18_空间预测')
    size(390,844)
    tap('#quiz-hint')
    assert '向下' not in see('#quiz-feedback').inner_text()
    assert not see('.rd-sheet').is_visible()
    shot('18_空间提示')
    for i in range(10):
        see('.quiz-option:enabled' if i else '[data-slot=above]').wait_for()
        assert str(i+1)+' / 10' in see('.rd-nav').inner_text()
        if not i:
            tap('[data-slot=above]')
            assert see('[data-slot=above]').get_attribute('aria-pressed')=='true'
        else:
            tap('.quiz-option')
        tap('#quiz-submit')
        assert see('#quiz-evidence').is_visible() and see('.rd-view-label').is_visible()
        if i==0:
            shot('19_核对手机')
        if i==5:
            size(1366,768)
        if i==6:
            shot('19_阶梯孔')
        tap('#quiz-next-view')
    assert '7 / 10' in see('#quiz-summary').inner_text()
    assert p.locator('#quiz-summary a').count()==3
    assert not see('.rd-study').is_visible()
    shot('20_复习入口')
    tap('.rd-retry')
    for i in range(3):
        see('[data-slot=below]' if not i else '.quiz-option:enabled').wait_for()
        assert str(i+1)+' / 3' in see('.rd-nav').inner_text()
        tap('[data-slot=below]' if not i else '.quiz-option')
        tap('#quiz-submit')
        tap('#quiz-next-view')
    assert '1 / 3' in see('#quiz-summary').inner_text()
    size(390,844)
    shot('20_仅重练错题')
    tap('#quiz-next-view')
    see('[data-slot=below]').wait_for()
    size()
    assert '1 / 10' in see('.rd-nav').inner_text()
    tap('#open-print')
    see('.subject').wait_for()
    assert '轮盘' in see('.subject').inner_text()
    tap('[data-desk=explore]')
    ready()
    assert query()['model']=='textbookFlange' and not see('#quiz-overlay').is_visible()


def drilling():
    go('?mode=compound&model=textbook51&stage=4&task=side')
    see('#read-desk.rd-placing').wait_for()
    assert query()['task']=='side'
    assert p.locator('.rd-pin').count()==2
    assert p.locator('.rd-guide').count()==0
    shot('24_读两图补一点')
    size(390,844)
    see('.rd-sheet svg').focus()
    p.keyboard.press('ArrowDown')
    g=see('.rd-guess').get_attribute('transform')
    p.keyboard.press('Shift+ArrowRight')
    assert g!=see('.rd-guess').get_attribute('transform')
    p.keyboard.press('Enter')
    assert not see('[data-r=worked]').is_visible()
    assert see('.rd-placed').is_visible()
    assert p.locator('.rd-correct-dir').count()==p.locator('.rd-guide').count()==0
    assert '核对上下位置' in see('.rd-explain').inner_text()
    pin=see('.rd-guess').get_attribute('transform')
    shot('25_首次错因')
    rd('verify')
    assert pin==see('.rd-guess').get_attribute('transform')
    assert see('.rd-correct-dir').is_visible()
    assert p.locator('.rd-guide').count()==1
    assert '紫色横线' in see('.rd-explain').inner_text()
    assert see('[data-r=worked]').is_visible()
    shot('25_错因')
    before=see('.rd-sheet').bounding_box()['height']
    rd('enlarge')
    shot('25_收起实体')
    assert see('.rd-sheet').bounding_box()['height']>before
    assert not see('.rd-canvas').is_visible()
    rd('enlarge')
    rd('worked')
    assert p.locator('.rd-guide').count()==3
    shot('26_求解')
    rd('stop-drill')
    assert 'task' not in query()
    assert '比较' in see('.rd-instruction').inner_text()
    shot('27_入口')
    def solve(repeat):
        for i,target in enumerate(['front','side','top']):
            # Work in the source model frame, then switch the viewport. This
            # also catches using CSS pixels as answer coordinates.
            coords=ev("""([i,target])=>{
                const a=document.querySelectorAll('.rd-pin')[i].getScreenCTM();
                const g=document.querySelector('[data-drawing="'+target+'"]').getScreenCTM();
                const p=new DOMPoint(a.e,a.f).matrixTransform(g.inverse());
                return [p.x,p.y];
            }""",[i,target])
            rd('drill')
            if target!='side':
                tap('.rd-tools [data-r=drill][data-v='+target+']')
            assert p.locator('.rd-pin').count()==2
            assert see('[data-target]').get_attribute('data-target')==target
            assert p.locator('.rd-guide').count()==0
            for j in range(2):
                p.locator('.rd-navline [data-r=line]').nth(j).click()
                assert p.locator('.rd-guide').count()==1
            p.wait_for_timeout(200)
            x,y=ev("""([target,[x,y]])=>{
                const g=document.querySelector('[data-drawing="'+target+'"]').getScreenCTM();
                const p=new DOMPoint(x,y).matrixTransform(g);
                return [p.x,p.y];
            }""",[target,coords])
            p.mouse.click(x,y)
            assert see('.rd-guess').is_visible()
            size() if (i+repeat)%2==0 else size(390,844)
            rd('verify')
            assert '找对了' in see('.rd-instruction').inner_text(),(target,x,y,coords)
            picked()
            shot(f'28_补点{repeat}_{target}')
            rd('stop-drill')
            p.wait_for_timeout(200)
    solve(0)
    rd('clean')
    see('.rd-canvas canvas').click(modifiers=['Shift'])
    assert '表面取点' in see('.rd-selection').inner_text()
    solve(1)
    rd('drill')
    p.keyboard.press('Escape')
    assert not see('.rd-placing').is_visible()
    rd('drill')
    rd('model','textbook55')
    ready()
    picked()
    assert not see('.rd-placing').is_visible()


def chapters():
    go('?mode=compound&model=textbook55&stage=3&chapter=3')
    book='#chapter-book'
    def cmd(k):
        tap(f'{book} [data-cmd="{k}"]')
    def pick(k):
        tap(f'{book} [data-pick="{k}"]')
    def change(k,delta):
        for _ in range(abs(delta)):
            tap(f'{book} [data-field="{k}"] button[data-d="{1 if delta>0 else -1}"]')
    def point(x,y):
        a,b=ev("""([x,y])=>{const w=document.querySelector('.cb-drawing').getScreenCTM();
         const p=new DOMPoint(x,y).matrixTransform(w);return [p.x,p.y]}""",[x,y])
        p.mouse.click(a,b)
    def choose(n):
        if see(book+' select').is_visible():
            see(book+' select').select_option(str(n))
        else:
            tap(f'{book} [data-n="{n}"]')
        assert int(query()['chapter'])==n
    def verify(n,b=False):
        p.wait_for_timeout(65)
        bad=ev("""()=>{
          const selectors=['#chapter-book','#chapter-book header','#chapter-book .cb-layout',
                            '#chapter-book article','.cb-controller','.cb-fields','#chapter-book footer'];
          return selectors.filter(s=>{const a=document.querySelector(s);return a&&a.scrollWidth>a.clientWidth+2})
        }""")
        assert not bad,(n,bad)
        assert ev('''()=>document.querySelector('#chapter-book footer')
          .getBoundingClientRect().bottom<=innerHeight+1'''),n
        assert see('.cb-drawing').evaluate('s=>s.getBoundingClientRect().height>155')
        assert bool(query().get('variant'))==b
    see(book).wait_for()
    assert query()['chapter']=='3'
    shot('21_补点')
    point(330,92)
    assert see('.cb-fields output').inner_text()=='2'
    cmd('undo')
    assert see('.cb-fields output').inner_text()=='1'
    cmd('check')
    assert '提示' in see(book+' aside').inner_text()
    cmd('check')
    assert '依据' in see(book+' aside').inner_text()
    cmd('demo')
    assert '0 / 13' in see('.cb-count').inner_text()
    cmd('retry')
    for b in [False,True]:
        size(390,844) if b else size(1366,768)
        for n in range(1,14):
            choose(n)
            if b:
                cmd('alt')
            verify(n,b)
            if n==1:pick('center' if b else 'hidden')
            if n==2:change('rise',3 if b else 5)
            if n==3:point(330 if b else 374,70 if b else 114)
            if n==4:point(164 if b else 336,248)
            if n==5:pick('low' if b else 'high')
            if n==6:
                point(350,153)
                point(492,168)
            if n==7:
                change('count',3 if b else 1)
                assert '? °' in see('.cb-drawing').text_content()
            if n==8:change('total',8 if b else 6)
            if n==9:
                pick('70' if b else '60')
                assert '?' in see('.cb-drawing').text_content()
                assert ('fit8' if b else 'fit6') in see('.cb-deep a').get_attribute('href')
            if n==10:
                cmd('check')
                assert see('.cb-alert').is_visible()
                shot('22_未同轴'+str(int(b)),520)
                change('offset',2 if b else -3)
            if n==11:
                change('x',2 if b else 4)
                change('y',4 if b else 2)
                change('z',3)
            if n==12:point(298,86 if b else 130)
            if n==13:change('answer',-4 if b else 4)
            cmd('check')
            assert see(book).get_attribute('data-stage')=='ok',(n,b,see(book+' article').inner_text())
            verify(n,b)
            shot(f'23_第{n:02d}章'+('B' if b else 'A'),950 if n==10 else 140)
    assert '13 / 13' in see('.cb-count').inner_text()
    cmd('review')
    assert not p.locator('#chapter-review .cr-next').count()
    assert see('[data-record="3A"]').inner_text()=='演示后通过'
    assert see('[data-record="3B"]').inner_text()=='首次通过'
    assert see('[data-record="10B"]').inner_text()=='再试通过'
    shot('23_两组练习记录')
    p.keyboard.press('Escape')
    assert see(book).is_visible()
    cmd('advance')
    assert 'chapter' not in query() and query()['model']=='textbook55' and query()['stage']=='3'
    tap('#appbar .open-book')
    assert query()['chapter']=='13' and query()['variant']=='b'
    for width,height in [(320,568),(375,667),(375,740),(768,1024),(980,660)]:
        size(width,height)
        for n in range(1,14):
            choose(n)
            verify(n,True)
    choose(3)
    p.keyboard.press('Escape')
    see('#read-desk').wait_for()
    assert not see(book).is_visible()
    size()
    for path,chapter in [('?mode=lab&lesson=point',3),('?mode=print&model=fit6',9),
                         ('?mode=assembly&kit=hinge',10),('?mode=explore&model=textbookFlange',7)]:
        go(path+f'&chapter={chapter}&variant=b')
        see(book).wait_for()
        p.wait_for_timeout(850)
        assert query()['chapter']==str(chapter) and query()['variant']=='b',query()
        cmd('close')
        p.wait_for_timeout(110)
        assert 'chapter' not in query()
        tap('.open-book')
        assert query()['chapter']==str(chapter)
        cmd('close')


def records():
    go('?mode=lab&lesson=point&chapter=7')
    b='#chapter-book '
    def cmd(c):
        tap(b+'[data-cmd="'+c+'"]')
    def record(c):
        return see('#chapter-review td [data-record="'+c+'"]').inner_text()
    def add():
        tap(b+'[data-d="1"]')
    add()
    assert '? °' in see(b+'svg.cb-drawing').text_content()
    cmd('hint')
    assert '360' in see(b+'aside').inner_text()
    cmd('check')
    cmd('review')
    assert record('7A')=='提示后通过' and record('7B')=='未练'
    assert see('.cr-next').get_attribute('data-record')=='7B'
    shot('42_换题')
    tap('.cr-next')
    assert query()['variant']=='b'
    add()
    cmd('alt')
    assert see('#chapter-book').get_attribute('data-stage')=='ok'
    cmd('alt')
    assert '4' in see('.cb-fields output').inner_text()
    for _ in range(2):add()
    cmd('check')
    cmd('review')
    tap('#chapter-review td [data-record="7B"]')
    cmd('hint')
    cmd('review')
    assert record('7B')=='首次通过'
    tap('#chapter-review td [data-record="10A"]')
    cmd('hint')
    cmd('hint')
    cmd('demo')
    assert '再按' not in see('#cb-task').inner_text()
    cmd('review')
    assert record('10A')=='看过演示'
    for x,y in [(390,844),(320,568),(568,320),(1366,768)]:
        size(x,y)
        shot('42_练习记录'+str(x))
        assert ev("""()=>{const d=document.querySelector('#chapter-review'),
         c=d.querySelector('.cr-list'),b=c.getBoundingClientRect(),
         t=d.querySelector('[aria-current]').getBoundingClientRect();
         return d.scrollWidth<=d.clientWidth+2&&c.scrollWidth<=c.clientWidth+2&&t.top>=b.top&&t.bottom<=b.bottom+1}""")
    p.keyboard.press('Escape')
    assert see('#chapter-book').is_visible()
    p.reload(wait_until='networkidle')
    cmd('review')
    assert record('7B')=='首次通过' and record('10A')=='看过演示'
    assert '1 / 13' in see('.cb-count').inner_text()
    tap('#chapter-review [data-dismiss]')
    cmd('close')


def bracket():
    import hashlib
    go('?mode=explore&model=textbook13A')
    picked()
    rd('match','front')
    see('.rd-canvas[data-aligned=front]').wait_for()
    older=None
    for code in 'ABC':
        rd('model','textbook13'+code)
        ready()
        assert query()['model']=='textbook13'+code
        p.wait_for_timeout(180)
        assert see('.rd-canvas').get_attribute('data-aligned')=='front'
        assert '对照' in see('#study-toggle').inner_text()
        rd('stage',0)
        picked()
        pin=see('.rd-sheet .rd-pin circle').bounding_box()
        if older:
            assert abs(pin['x']-older[0]['x'])<.35
            assert (pin['y']<older[-1]['y']-10 if code=='B' else abs(pin['y']-older[0]['y'])<.35)
        older=(older or [])+[pin]
        shot('31_方案'+code)
        rd('stage',1)
        picked()
        rd('stage',0)
    rd('test')
    assert not see('.rd-pin').is_visible()
    rd('answer',1)
    assert not see('.rd-pin').is_visible() and not see('[data-r=detail]').is_visible()
    rd('answer',0)
    picked()
    rd('detail')
    see('.br-detail .br-cut').wait_for()
    assert see('.br-detail .br-cut').text_content().count('1 mm')==2
    shot('31_两处余厚')
    p.keyboard.press('Escape')
    rd('test')
    tap('#study-toggle')
    see('.br-comparison').wait_for()
    for code,grams in [('C','116.63'),('A','141.61'),('B','180.05')]:
        tap('[data-br-plan='+code+']')
        assert grams in see('.br-formula').inner_text()
        assert '方案 '+code in p.locator('.br-comparison textarea').input_value()
        with p.expect_download() as download:
            tap('.br-comparison a[download]')
        f=download.value
        assert code in f.suggested_filename
        source=Path(__file__).resolve().parents[1]/'assets'/'chapter13'/('ear-'+code+'.step')
        assert hashlib.sha256(f.path().read_bytes()).digest()==hashlib.sha256(source.read_bytes()).digest()
    tap('[data-br-plan=C]')
    tap('[data-metal=al]')
    assert '40.11' in see('.br-formula').inner_text()
    for w,h in [(1536,936),(920,610),(390,844),(320,568)]:
        size(w,h)
        shot(f'32_对照{w}')
        assert ev('''()=>[...document.querySelectorAll('.br-comparison,.br-main,.br-comparison footer,.br-row,.br-head')]
          .every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+2)''')
        assert see('[data-br=print]').bounding_box()['y']<h-20
    tap('[data-br=read]')
    ready()
    shot('33_核对手机')
    size()
    rd('model','textbook13B')
    ready()
    tap('#study-toggle')
    tap('[data-br-plan=C]')
    tap('[data-br=print]')
    see('.subject').wait_for()
    assert query()['model']=='textbook13C'
    assert '1.00 mm' in see('.note.warn').inner_text()
    tap('.pl-scroll details summary')
    control=see('.pl-scroll [data-edit=scale]')
    control.fill('75')
    control.press('Enter')
    p.wait_for_function('()=>document.querySelector(".note.warn").innerText.includes("0.75 mm")')
    shot('34_C缩放')
    tap('[data-action=source]')
    assert see('.br-cut').text_content().count('0.75 mm')==2
    shot('34_C打印副本')
    tap('.source-confirm button')
    tap('[data-desk=explore]')
    ready()
    assert query()['model']=='textbook13C'
    assert '方案 C' in see('.rd-info').inner_text()
    rd('chapter',7)
    ready()
    tap('#open-print')
    see('.subject').wait_for()
    assert '键槽' in see('.subject').inner_text()


def tour():
    def seek_ready():
        p.wait_for_function('''()=>{let f=document.querySelector('#film');return f&&
         f.readyState>=2&&!f.seeking&&f.videoWidth===1600&&f.videoHeight===1000&&!f.error}''')
    def at(value):
        setting('#seek',str(value))
        seek_ready()
    go('?mode=lab&lesson=point&chapter=3')
    link=see('.cb-film')
    link.wait_for()
    assert '02' in link.get_attribute('aria-label')
    href=link.evaluate('a=>a.href')
    assert href.endswith('/course/index.html?part=2')
    shot('35_分段入口')
    size(320,568)
    shot('35_手机入口')
    size(1536,936)
    p.goto(href)
    seek_ready()
    assert query()['part']=='2'
    assert '3' in see('#related').get_attribute('href')
    assert abs(ev('film.duration')-150.12)<.05
    assert ev('film.paused')
    for j,yes in enumerate([2,0,2,1,0,2,0,1,2,1,0,2,1]):
        tap('[data-row="'+str(j)+'"]')
        seek_ready()
        assert int(query()['part'])==j+1
        assert see('#build51').is_visible()==(j==2)
        if j==2:
            assert see('#build51').evaluate('e=>e.href').endswith('/course/build51.mp4')
            assert 'view=free' in see('#try').get_attribute('href')
        assert ev('film.paused')
        assert see('#try').get_attribute('href').startswith(base+'?')
        assert not see('#feedback').is_visible()
        at(425)
        if j==3:
            at(0)
            shot('36_补点开场')
        tap('[data-choice="'+str((yes+1)%3)+'"]')
        assert not see('#choices .yes').is_visible()
        assert see('#feedback.no').is_visible()
        if j in [3,8]:
            shot('36_提示'+str(j))
        tap('[data-choice="'+str(yes)+'"]')
        assert see('#feedback.yes').is_visible()
        assert '判断正确' in see('#feedback.yes').inner_text()
        if j in [0,3,12]:
            shot('37_作答'+str(j))
    assert p.locator('#contents .done').count()==13
    tap('#sound')
    assert ev('film.muted')
    at(935)
    tap('#play')
    p.wait_for_function("document.querySelector('#play').title==='重播本段'")
    assert ev('film.paused')
    tap('#forward')
    seek_ready()
    assert query()['part']=='1'
    see('#rate').select_option('1.5')
    assert ev('film.playbackRate')==1.5
    at(910)
    tap('#play')
    p.wait_for_function("document.querySelector('#play').title==='重播本段'")
    assert ev('film.paused') and query()['part']=='1'
    tap('fieldset label:last-of-type')
    tap('#play')
    p.wait_for_function('film.currentTime<2 && !film.paused')
    at(945)
    p.wait_for_function("location.search.includes('part=2')&&!film.paused")
    tap('#play')
    assert ev('film.paused')
    tap('fieldset label:first-of-type')
    tap('#full')
    p.wait_for_function('!!document.fullscreenElement')
    shot('38_全屏')
    tap('#full')
    p.wait_for_function('!document.fullscreenElement')
    tap('[data-row="3"]')
    seek_ready()
    with p.expect_popup() as popup:
        tap('#try')
    tab=popup.value
    tab.locator('#read-desk.rd-placing').wait_for(timeout=40000)
    assert tab.locator('.rd-pin').count()==2
    tab.close()
    assert query()['part']=='4'
    for w,h in [(1920,1080),(1536,936),(1440,900),(1366,768),(1280,720),(920,610),(768,1024),(390,844),(375,667),(320,568)]:
        size(w,h)
        opt='3' if w>=880 else '12'
        if w>=880:
            tap('[data-row="'+opt+'"]')
        else:
            see('#chooser').select_option(opt)
        seek_ready()
        at(440)
        ev('window.scrollTo(0,0)')
        shot('39_导览'+str(w))
        bounds=ev("""()=>['.player','.question','#feedback','#try','#contents','article','#choices'].map(c=>{
         const el=document.querySelector(c);return [c,el.scrollWidth-el.clientWidth,el.getBoundingClientRect().bottom]})""")
        assert all(row[1]<=2 for row in bounds),(w,bounds)
        if h>=720 and w>=1000:
            assert bounds[2][2]<=h+3 and bounds[3][2]<=h+3,(w,bounds)
        if w==375:
            assert bounds[3][2]<=h+4,(w,bounds)
        if w==390:
            tap('#zoom')
            assert see('#cue').is_visible()
            shot('40_局部放大')
            before=ev('film.style.transform')
            box=see('#frame').bounding_box()
            x=box['x']+box['width']*.5
            y=box['y']+box['height']*.5
            p.mouse.move(x,y)
            p.mouse.down()
            p.mouse.move(x-42,y+36,steps=10)
            p.mouse.up()
            assert ev('film.style.transform')!=before and ev('film.paused')
            shot('40_拖动局部')
            tap('#zoom')
            assert not ev('film.style.transform')
            tap('.transcript summary')
            assert see('#notes').is_visible()
            tap('.transcript summary')


def screens():
    for w,h in [(320,568),(360,780),(390,844),(768,1024),(920,610),(1024,768),(1280,720),(1920,1080)]:
        size(w,h)
        for name,q in [('point','lab&lesson=point'),('line','lab&lesson=line'),
                       ('slot','compound&model=textbook55&stage=4'),('valve','explore&model=textbookValveAdapter')]:
            go('?mode='+q)
            if name in ('slot','valve'):
                ready()
            shot(f'{w}_{name}',120)



def face_compare():
    for model,stage,face,label in [(51,3,1,'肋板'),(51,4,1,'圆筒'),(51,4,4,'立板'),(56,3,1,'筒身'),(56,2,1,'底板')]:
        go(f'?mode=compound&model=textbook{model}&stage={stage}&face={face}')
        see('#read-desk.rd-has-face').wait_for()
        assert len(see('#read-desk .rd-sheet').locator('[data-face-view]').all())==3
        original=see('.rd-selected-name b').inner_text()
        rd('part')
        assert label in see('.rd-selected-name b').inner_text()
        assert query().get('part')=='1'
        assert p.locator('#read-desk [data-image=part]').count()==3
        shot('30_整块_'+label)
        rd('part')
        assert see('.rd-selected-name b').inner_text()==original
        assert 'part' not in query()
        rd('face-point')
        picked()
    go('?mode=compound&model=textbook51&stage=3&face=1&part=1')
    see('.rd-sheet [data-image=part]').wait_for()
    for x,y in [(320,568),(390,844),(768,1024),(1440,900)]:
        size(x,y)
        shot(f'31_{x}_肋板')
        assert see('.rd-lesson').evaluate('el=>el.getBoundingClientRect().bottom<=innerHeight+2')
    rd('part')
    rd('face-next')
    rd('focus','top')
    assert p.locator('#read-desk [data-face-view]').count()==1
    rd('focus','top')
    assert p.locator('#read-desk [data-face-view]').count()==3
    rd('face-exit')
    picked()
    go('?mode=compound&model=textbook56&stage=1&view=free')
    p.wait_for_function("()=>document.querySelector('#compound-kernel-status').dataset.tone==='passed'")
    see('#viewport canvas').click()
    p.wait_for_function("""()=>[...document.querySelectorAll('[data-compound-selection]')]
      .filter(el=>el.getClientRects().length&&decodeURIComponent(el.src).includes('data-face-view')).length===3""")
    shot('32_跟着做选面')
    tap('[data-study-open=cut]')
    see('#read-desk.rd-cutting').wait_for()
    rd('cut-stop')
    assert query().get('view')=='free' and query().get('stage')=='1' and 'cut' not in query()
    assert ev('document.activeElement.dataset.studyOpen')=='cut'
    tap('[data-study-open=face]')
    see('#read-desk.rd-has-face').wait_for()
    rd('part')
    rd('face-exit')
    assert query().get('view')=='free' and 'face' not in query() and 'part' not in query()
    assert ev('document.activeElement.dataset.studyOpen')=='face'
    tap('[data-study-open=cut]')
    rd('cut-preview')
    see('#read-desk.rd-cut-after').wait_for()
    p.keyboard.press('Escape')
    assert query().get('view')=='free' and query().get('stage')=='1'
    tap('[data-study-open=cut]')
    rd('cut-apply')
    see('#read-desk.rd-has-face').wait_for()
    assert query()['stage']=='2' and 'view' not in query()
    rd('prev')
    ready()
    assert query()['stage']=='1' and 'view' not in query()


def touch_drag(x,y,dx,dy):
    # Dispatch a real Chromium touch sequence. Do not move a slider with JS.
    client=p.context.new_cdp_session(p)
    try:
        for i in range(8):
            kind='touchStart' if i==0 else 'touchEnd' if i==7 else 'touchMove'
            points=[] if i==7 else [dict(x=x+dx*i/6,y=y+dy*i/6,id=0,radiusX=2,radiusY=2)]
            client.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    finally:
        client.detach()


def mouse_drag(x,y,dx,dy):
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+dx,y+dy,steps=7)
    p.mouse.up()


def cutter_workshop():
    def values():
        return ev("""()=>Object.fromEntries([...document.querySelectorAll('[data-cut-axis]')]
              .map(n=>[n.dataset.cutAxis,Number(n.value)]))""")
    def slide(view,dx,dy,point=None,touch=False):
        x,y,seen=see('[data-tool-drag='+view+']').evaluate("""(el,pos)=>{
          const r=el.getBBox();
          const a=pos?new DOMPoint(...pos):new DOMPoint(r.x+r.width/2,r.y+r.height/2);
          const {x,y}=a.matrixTransform(el.getScreenCTM());
          return [x,y,document.elementFromPoint(x,y)?.getAttribute('data-tool-drag')];
        }""",point)
        assert view==seen,(view,x,y,seen)
        (touch_drag if touch else mouse_drag)(x,y,dx,dy)
        p.wait_for_timeout(140)
        assert not p.locator('svg[data-dragging]').count()
    def apply():
        rd('cut-apply')
        see('#read-desk:not([aria-busy=true]):not(.rd-cutting).rd-has-face').wait_for()
        assert p.locator('#read-desk [data-face-view]').count()==3
    def enter():
        rd('cut')
        see('button.rd-cut-handle').wait_for()
    size(1440,900)
    go('?mode=compound&model=textbook56&stage=1&cut=1')
    see('[data-tool-drag=front]').wait_for()
    initial=values()
    assert initial=={'x':-1.4,'y':.475,'height':.36}
    shot('33_拖刀前')
    for view,dx,dy,key in [('front',12,0,'x'),('top',12,-25,'x'),('side',-25,-6,'y')]:
        rd('cut-reset')
        slide(view,dx,dy)
        assert [k for k,v in values().items() if v!=initial[k]]==[key],values()
    rd('cut-reset')
    rd('focus','top')
    assert p.locator('[data-tool-drag]').count()==1
    slide('top',18,0)
    assert values()['x']>initial['x']
    rd('focus','top')
    rd('cut-reset')
    size(390,844)
    p.wait_for_timeout(220)
    slide('top',8,-7,touch=True)
    assert values()['x']>initial['x'] and values()['y']==initial['y']
    shot('33_触控拖刀')
    rd('cut-preview')
    see('.rd-cut-after').wait_for()
    assert not p.locator('[data-tool-drag]').count()
    rd('cut-stop')
    ready()
    assert query()['stage']=='1' and 'cut' not in query()
    enter()
    assert values()==initial
    size(1366,820)
    p.wait_for_timeout(300)
    tab=see('button.rd-cut-handle')
    tab.focus()
    p.keyboard.press('ArrowRight')
    assert values()['x']>initial['x']
    rd('cut-reset')
    r=tab.bounding_box()
    mouse_drag(r['x']+r['width']/2,r['y']+r['height']/2,25,1)
    assert values()['x']>initial['x'] and values()['y']==initial['y']
    shot('34_手柄拖刀')
    rd('cut-preview')
    see('.rd-cut-after').wait_for()
    rd('cut-back')
    assert values()['x']>initial['x']
    rd('cut-stop')
    seq={56:['cut-v','cut-iii','cut-iv'],55:['cut-p','cut-q','cut-slot'],51:['bore','base-hole-left','base-hole-right']}
    for model,tools in seq.items():
        if model==51:
            size(320,568)
        go(f'?mode=compound&model=textbook{model}&stage={3 if model==51 else 1}')
        for i,tool in enumerate(tools):
            enter()
            assert see('#read-desk').get_attribute('data-cut')==tool
            assert p.locator('.rd-sheet [data-material]').count()==3
            assert ev("""()=>[...document.querySelectorAll('[data-material]')].every(el=>el.getAttribute('d').length>4)""")
            if tool=='cut-q':
                for side in [-1,1]:
                    slide('side',8,-4,[12*side,-22])
                    assert values()['z']*side>0 and values()['y']>0
                    rd('cut-reset')
            if tool=='base-hole-left':
                assert values()['z']==1.05
            shot('35_移刀_'+tool)
            rd('cut-preview')
            see('#read-desk.rd-cut-after').wait_for()
            assert p.locator('.rd-sheet [data-face-view]').count()==3
            shot('36_预览_'+tool)
            apply()
            assert query()['stage']==str(4 if model==51 else i+2)
            if model==51:
                assert see('[data-r=prev]').is_visible()
                assert query().get('holes')==(','.join(tools[:i+1]) if i<2 else None)
        if model==51:
            rd('prev')
            ready()
            p.wait_for_function("()=>location.search.includes('base-hole-left')")
            p.reload(wait_until='networkidle')
            ready()
            assert query()['holes']=='bore,base-hole-left'
            rd('prev')
            p.wait_for_function("()=>!location.search.includes('base-hole-left')")
            assert query()['holes']=='bore'
            ready()
            rd('prev')
            p.wait_for_function("()=>location.search.includes('stage=3')")
            assert 'holes' not in query()



def chapter_gestures():
    size(1366,830)
    go('?mode=lab&lesson=point&chapter=2')
    book='#chapter-book '
    def button(action):
        tap(book+f'[data-cmd="{action}"]')
    def xy(x,y):
        return ev("""([x,y])=>{
          const a=new DOMPoint(x,y).matrixTransform(document.querySelector('.cb-drawing').getScreenCTM());
          return [a.x,a.y];
        }""",[x,y])
    def outputs():
        return p.locator(book+'.cb-fields output').all_text_contents()
    for n,coords in [(2,(426,167,426,107)),(3,(308,158,374,114)),(8,(378,57,420,57)),
                     (10,(401,190,356,190)),(12,(166,218,298,130)),(13,(354.2,137.4,354.2,111.8)),
                     (13,(437.4,234,411.8,234))]:
        if n==13 and see(book+'article').locator('[data-field=answer]').count():
            button('alt')
        else:
            tap(book+f'[data-n="{n}"]')
        initial=outputs()
        a,b=xy(*coords[:2]),xy(*coords[2:])
        for trial in range(2):
            (mouse_drag if trial==0 else touch_drag)(a[0],a[1],b[0]-a[0],b[1]-a[1])
            assert initial!=outputs(),(n,trial)
            if trial==0:
                button('undo')
                assert outputs()==initial,(n,outputs())
        button('check')
        assert see('#chapter-book').get_attribute('data-stage')=='ok',(n,outputs())
        shot('37_直接拖动_'+str(n)+('B' if query().get('variant') else 'A'),920 if n==10 else 130)
    tap(book+'[data-n="11"]')
    for point in [(183,218),(328.5,190),(280,78)]:
        p.mouse.click(*xy(*point))
    button('check')
    assert see('#chapter-book').get_attribute('data-stage')=='ok'
    assert not failures


def same_case():
    size(1366,840)
    go('?mode=lab&lesson=point&chapter=1')
    root=see('#chapter-book')
    viewer='#case-view '
    def button(action):
        tap(f'#chapter-book [data-cmd="{action}"]')
    def cv(r,v=None):
        tap(viewer+f'[data-r="{r}"]'+(f'[data-v="{v}"]' if v else ''))
    def check_labels():
        p.wait_for_timeout(95)
        check=ev("""()=>{
           const list=[...document.querySelectorAll('#case-view .rd-view-label')];
           const [f,s]=list.map(l=>l.getBoundingClientRect());
           const view=document.querySelector('#case-view');
           return [list.length,f.right-s.left,Math.max(...list.map(l=>l.scrollWidth-l.clientWidth)),
             view.scrollWidth-view.clientWidth,view.querySelector('footer').getBoundingClientRect().bottom-innerHeight];
        }""")
        assert check[0]==3 and check[1]<0 and max(check[2:])<=2,(query(),check)
    for n in range(1,14):
        tap(f'#chapter-book [data-cmd="chapter"][data-n="{n}"]')
        for alt in (False,True):
            if alt:
                button('alt')
            name=str(n)+('B' if alt else 'A')
            assert not see('#chapter-book [data-cmd=compare]').is_visible()
            button('hint')
            button('hint')
            button('demo')
            assert root.get_attribute('data-stage')=='demo'
            assert not see('.cb-controller').is_visible()
            if n in [3,11]:
                p.emulate_media(reduced_motion='reduce')
                button('fold')
                assert see('.cb-fold output').inner_text()==('0°' if n==3 else '90°')
                for angle in [0,45,90]:
                    setting('#chapter-book .cb-fold input',angle)
                    assert p.locator('.cb-drawing [data-plane]').count()==3
                    assert p.locator('.cb-drawing [data-projection]').count()>=3
                    shot(f'38_展开{name}_{angle}')
                p.emulate_media(reduced_motion='no-preference')
                button('fold')
                p.wait_for_function("()=>document.querySelector('.cb-fold output').textContent==='0°'")
            elif n in [9,10]:
                link=see('.cb-related a')
                assert ('model=fit' if n==9 else 'kit=hinge') in link.get_attribute('href')
            elif n==12:
                assert '@' in see('.cb-drawing').text_content()
                end=see('.cb-drawing .cb-ring').get_attribute('cx')
                button('basis')
                assert '原点' in see('.cb-drawing').text_content()
                assert see('.cb-drawing .cb-ring').get_attribute('cx')==end
                button('basis')
            else:
                button('compare')
                see(viewer+'.rd-view-label').wait_for()
                assert not see(viewer+'[data-r=all]').is_visible()
                assert not see(viewer+'.rd-cut-handle').is_visible()
                assert p.locator(viewer+'[data-face-view]').count()==3
                if n in [4,5,7]:
                    cv('focus','side' if n==7 else 'top')
                    if n==4:
                        circle=see(viewer+'.rd-outline')
                        assert circle.get_attribute('d').count(' A ')==2
                        assert abs(circle.evaluate('e=>e.getTotalLength()')-2*3.141593*8.6)<.08
                    elif n==5:
                        assert p.locator(viewer+'.rd-hidden').count()==(2 if alt else 0)
                    elif n==7:
                        assert p.locator(viewer+'.rd-hidden').count()==(10 if alt else 8)
                    shot('39_轮廓和虚线'+name)
                    cv('all')
                original=see(viewer+'footer b').inner_text()
                check_labels()
                shot('39_本题三视图'+name)
                for width,height in [(320,568),(390,844)]:
                    size(width,height)
                    check_labels()
                cv('another')
                assert original!=see(viewer+'footer b').inner_text()
                check_labels()
                shot('40_换面'+name)
                cv('match','front')
                see(viewer+'.rd-canvas[data-aligned=front]').wait_for()
                cv('focus','front')
                assert p.locator(viewer+'[data-face-view]').count()==1
                cv('all')
                check_labels()
                if alt:
                    p.keyboard.press('Escape')
                else:
                    cv('back')
                assert root.get_attribute('data-stage')=='demo'
                assert root.is_visible() and not see(viewer.strip()).is_visible()
                size(1366,840)
                p.wait_for_timeout(75)
                assert query()['chapter']==str(n)
            assert '0 / 13' in see('.cb-count').inner_text()
    assert not failures




def drawing_details():
    """Distinguish co-linear hidden strokes, new material and pending views."""
    size(1366,768)
    go('?mode=compound&model=textbook55&stage=4')
    rd('clean')
    rd('focus','top')
    assert p.locator('#read-desk .rd-hidden').count()==2
    assert all(el.get_attribute('d').count(' L ')==1 for el in p.locator('#read-desk .rd-hidden').all())
    shot('45_底槽两条虚线')
    rd('thick')
    assert p.locator('#read-desk .rd-hidden').first.evaluate("e=>e.getTotalLength()>0&&parseFloat(getComputedStyle(e).strokeWidth)>1")
    shot('45_底槽加粗')
    rd('hide')
    assert not p.locator('#read-desk .rd-hidden').count()
    size(390,844)
    for model in [55,56]:
        go(f'?mode=compound&model=textbook{model}&stage=1&view=free')
        tap('[data-open-sheet]')
        assert see('[data-compound-image=front]').is_visible()
        shot('45_手机先看图'+str(model))
    size(1366,768)
    go('?mode=compound&model=textbook56&stage=2&view=free')
    def exact():
        p.wait_for_function("""()=>document.querySelector('#compound-kernel-status').dataset.tone==='passed'
            &&document.querySelectorAll('[data-compound-image][data-projection-source="exact-brep"]').length===3""")
        return ev("()=>Array.from(document.querySelectorAll('[data-compound-image]'),i=>i.src)")
    first=exact()
    tap('#compound-boolean-card summary')
    tap('[data-compound-cutter=cut-iii]')
    ev("""()=>{const imgs=[...document.querySelectorAll('[data-compound-image]')];window.historyInk=[];
      const watch=new MutationObserver(()=>historyInk.push(imgs.map(i=>i.dataset.projectionSource)));
      imgs.forEach(i=>watch.observe(i,{attributeFilter:['data-projection-source']}))}""")
    y=see('input[data-cutter-axis=y]')
    y.press('End')
    assert y.input_value()=='2.55' and y.get_attribute('aria-valuetext')=='20.25 mm'
    p.wait_for_function("()=>historyInk.flat().includes('unchanged-brep')")
    shot('46_移刀未切图样不变',70)
    assert exact()==first
    assert 'interactive-preview' not in ev('historyInk.flat()')
    tap('[data-compound-cutter=cut-v]')
    assert see('[data-cutter-axis=y]').get_attribute('aria-valuetext')=='4.75 mm'
    see('[data-cutter-axis=y]').press('ArrowUp')
    assert see('[data-cutter-axis=y]').get_attribute('aria-valuetext')=='4.8 mm'
    assert '下方 3 mm' in see('.compound-drag-note').inner_text()
    p.wait_for_function("()=>historyInk.flat().includes('pending')")
    assert exact()!=first
    assert 'interactive-preview' not in ev('historyInk.flat()')
    go('?mode=compound&model=textbook56&stage=2&cut=1')
    axis=see('[data-cut-axis=y]')
    axis.press('End')
    assert axis.input_value()=='2.55' and axis.get_attribute('aria-valuetext')=='20.25 mm'
    rd('cut-reset')
    target=see('[data-tool-drag=front]').bounding_box()
    mouse_drag(target['x']+target['width']/2,target['y']+target['height']/2,0,-65)
    assert axis.input_value()=='2.55' and axis.get_attribute('aria-valuetext')=='20.25 mm'
    go('?mode=compound&model=textbook51&stage=3&cut=1')
    assert see('[data-cut-advice]').get_attribute('data-wall-mm')=='5'
    for el in p.locator('[data-cut-axis]').all():
        el.press('End')
    assert see('.thin-wall').get_attribute('data-wall-mm')=='0'
    rd('cut-apply')
    see('#read-desk.rd-cut-after').wait_for()
    assert '相切' in see('[data-cut-advice]').inner_text()
    assert query()['stage']=='3'
    size(360,640)
    shot('46_相切先预览')
    rd('cut-back')
    rd('cut-reset')
    assert see('[data-cut-advice]').get_attribute('data-wall-mm')=='5'
    assert not see('.thin-wall').is_visible()
    rd('cut-stop')
    assert 'cut' not in query()


def repeat_step():
    """The old complete URL and a new blank drilling stage must be distinct."""
    size(1366,768)
    trigger='#compound-next-stage'
    def passed():
        p.wait_for_function("()=>document.querySelector('#compound-kernel-status').dataset.tone==='passed'")
    def reload_stage(expected):
        passed()
        before=p.url
        assert see(trigger).inner_text()==expected,(p.url,see(trigger).inner_text())
        p.reload(wait_until='domcontentloaded')
        passed()
        assert p.url==before,(p.url,before)
        assert see(trigger).inner_text()==expected
    for model,expected in [(55,'沿 Q 面切两侧'),(56,'切出前方槽')]:
        go(f'?mode=compound&model=textbook{model}&stage=1&view=free')
        passed()
        tap(trigger)
        reload_stage(expected)
        assert query()['stage']=='2'
    go('?mode=compound&model=textbook51&stage=3&view=free')
    passed()
    tap(trigger)
    for i,(tool,caption) in enumerate([('bore','切出中心孔'),('base-hole-left','切出左底板孔'),('base-hole-right','切出右底板孔')]):
        holes=['none','bore','bore,base-hole-left'][i]
        reload_stage(caption)
        assert query()['holes']==holes
        tap('[data-study-open=cut]')
        see('.rd-cut-handle').wait_for()
        for replay in range(2):
            if replay:
                p.reload(wait_until='domcontentloaded')
                see('.rd-cut-handle').wait_for()
            assert see('#read-desk').get_attribute('data-cut')==tool
            assert query()['stage']=='4' and query()['holes']==holes
            assert query()['cut']=='1' and query()['from']=='free'
        rd('cut-stop')
        assert query()['view']=='free' and 'cut' not in query()
        assert query()['holes']==holes
        assert p.locator('.task-holes .cut').count()==i
        assert see(trigger).inner_text()==caption
        shot('48_关刀后保留'+str(i)+'孔')
        tap(trigger)
    reload_stage('对照三视图')
    assert 'holes' not in query()
    go('?mode=compound&model=textbook51&stage=4&view=free&guides=1')
    passed()
    assert query()['guides']=='1' and p.locator('.task-holes .cut').count()==3
    # Opt out of the suggested order and keep that choice on both sides.
    go('?mode=compound&model=textbook51&stage=4&view=free&holes=none')
    passed()
    tap('#compound-boolean-card summary')
    tap('[data-compound-cutter=base-hole-right]')
    reload_stage('切出右底板孔')
    for i in range(2):
        tap('[data-study-open=cut]')
        see('.rd-cut-handle').wait_for()
        assert query()['tool']=='base-hole-right'
        p.reload(wait_until='domcontentloaded')
        see('.rd-cut-handle').wait_for()
        assert see('#read-desk').get_attribute('data-cut')=='base-hole-right'
        assert '右侧竖直钻孔' in see('[data-cut-advice]').inner_text()
        if i==0:
            rd('cut-stop')
            reload_stage('切出右底板孔')
    rd('cut-preview')
    see('#read-desk.rd-cut-after').wait_for()
    rd('cut-apply')
    p.wait_for_function("()=>new URL(location).searchParams.get('holes')==='base-hole-right'")
    assert 'tool' not in query()
    rd('cut')
    see('.rd-cut-handle').wait_for()
    assert see('#read-desk').get_attribute('data-cut')=='bore'
    rd('cut-apply')
    p.wait_for_function("()=>new URL(location).searchParams.get('holes')==='base-hole-right,bore'")
    rd('cut')
    see('.rd-cut-handle').wait_for()
    assert see('#read-desk').get_attribute('data-cut')=='base-hole-left'
    assert '同一条水平线' in see('[data-cut-advice]').inner_text()
    see('[data-cut-number=z]').fill('9')
    assert '相差 1.5 mm' in see('[data-cut-advice]').inner_text()
    see('[data-tool-layer=top] [data-hole-guide=offset]').wait_for()
    assert p.locator('[data-hole-guide]').count()==1
    shot('50_第二孔对齐')
    x,y,dy=see('[data-tool-drag=top]').evaluate("""el=>{
      const r=el.getBBox(),m=el.getScreenCTM();
      const pt=new DOMPoint(r.x+r.width/2,r.y+r.height/2).matrixTransform(m);
      return [pt.x,pt.y,1.5*m.d];
    }""")
    mouse_drag(x,y,0,dy)
    see('[data-hole-guide=aligned]').wait_for()
    assert see('[data-cut-number=z]').input_value()=='10.5'
    assert see('[data-cut-axis=z]').input_value()=='1.05'
    rd('cut-preview')
    see('#read-desk.rd-cut-after').wait_for()
    assert not p.locator('[data-hole-guide]').count()
    rd('cut-back')
    assert see('[data-cut-number=z]').input_value()=='10.5'


def precise_entry():
    size(1366,768)
    go('?mode=compound&model=textbook56&stage=1&cut=1')
    see('.rd-cut-handle').wait_for()
    num=see('[data-cut-number=y]')
    slider=see('[data-cut-axis=y]')
    num.click()
    num.press_sequentially('5.25')
    num.press('Enter')
    assert num.input_value()=='5.25' and slider.input_value()=='0.525'
    assert '下方 3.45 mm' in see('[data-cut-advice]').inner_text()
    num.fill('800')
    assert num.get_attribute('aria-invalid')=='true'
    rd('cut-apply')
    assert '范围' in see('[data-cut-advice]').inner_text()
    num.press('Escape')
    assert num.input_value()=='5.25' and not num.get_attribute('aria-invalid')
    num.fill('5,35')
    num.press('Tab')
    assert num.input_value()=='5.35' and slider.get_attribute('aria-valuetext')=='5.35 mm'
    num.press('ArrowDown')
    assert num.input_value()=='5.3'
    num.press('Escape')
    assert num.input_value()=='5.35'
    rd('cut-reset')
    assert num.input_value()=='4.75'
    num.fill('5.25')
    num.press('Enter')
    shot('49_按毫米定位')
    rd('cut-preview')
    see('#read-desk.rd-cut-after').wait_for()
    assert '2.45 mm' in see('.cut-note').inner_text() and '3.45 mm' in see('.cut-note').inner_text()
    rd('cut-back')
    assert num.input_value()=='5.25'
    for mode in ['切刀','整件','初始']:
        if mode=='整件':
            go('?mode=compound&model=textbook51&stage=3&face=1&part=1')
            see('#read-desk.rd-has-face').wait_for()
        if mode=='初始':
            go('?mode=compound&model=textbook56&stage=1')
        for width,height in [(320,568),(390,844),(568,320),(667,375),(844,390),(1024,480)]:
            size(width,height)
            shot('50_同屏'+mode+str(width),235)
            assert see('.rd-lesson').evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight+1")
            assert see('.rd-study').evaluate("e=>e.offsetHeight>145")
            assert ev("""()=>[...document.querySelectorAll('#read-desk .rd-examples button')].every(b=>b.innerText.trim())
                &&[...document.querySelectorAll('#read-desk .rd-steps button')].filter(e=>e.offsetWidth)
                .every(b=>b.getBoundingClientRect().right<=innerWidth+1&&b.scrollWidth<=b.clientWidth+3)""")
            if mode=='切刀':
                assert ev("""()=>[...document.querySelectorAll('[data-cut-axis]')].every((el,i,a)=>
                    Math.abs(el.getBoundingClientRect().top-a[0].getBoundingClientRect().top)<1.1)""")
                if width in (568,667,844):
                    assert p.locator('.rd-side-label').count()==3
                    assert ev("""()=>[...document.querySelectorAll('.rd-side-label button')].every(b=>{
                      const r=b.getBoundingClientRect();
                      const shape=document.querySelector('[data-drawing='+b.dataset.v+']').getBoundingClientRect();
                      return r.width>20 && (r.right<=shape.left || r.left>=shape.right)
                        && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                    })""")


def handout():
    size(1440,900)
    go('course/index.html?film=projection')
    assert see('#paper').get_attribute('href')=='./projection-sheet.html'
    for teacher in [False,True]:
        go('course/projection-sheet.html'+('?teacher=1' if teacher else ''))
        assert p.locator('svg [data-view]').count()==9
        assert see('.question').is_visible()!=teacher
        assert see('svg .solution').is_visible()==teacher
        assert see('svg .waste').is_visible()==teacher
        assert see('svg .knife').is_visible()
        assert p.locator('h2 a').count()==3
        size(360,640)
        shot('47_任务单'+('教师' if teacher else '学生'))
        size(900,1150)
        p.emulate_media(media='print')
        shot('47_A4'+('教师' if teacher else '学生'))
        assert ev("document.querySelector('footer').getBoundingClientRect().bottom<1085")
        assert not see('nav').is_visible()
        p.emulate_media(media='screen')
    tap('section:nth-of-type(2) h2 a')
    assert query().get('film')=='projection' and query().get('part')=='6'
    go('course/index.html')
    assert see('#paper').get_attribute('href')=='./worksheet.html'


def projection_tour():
    def seek_ready():
        p.wait_for_function('''()=>{const f=document.querySelector('#film');return f&&
         f.readyState>=2&&!f.seeking&&f.videoWidth===1600&&f.videoHeight===1000&&!f.error}''')
    go('?mode=compound&model=textbook56&stage=1&cut=1')
    rd('help')
    assert see('.rd-help details[open]').get_attribute('data-topic')=='cut'
    shot('41_移刀帮助')
    size(375,667)
    shot('41_移刀帮助小')
    href=see('.rd-instruction-film').evaluate('a=>a.href')
    assert href.endswith('course/index.html?film=projection&part=4')
    tap('[data-topic=face] summary')
    p.wait_for_function("()=>document.querySelector('.rd-instruction-film').href.endsWith('part=1')")
    size(1440,900)
    p.goto(href)
    seek_ready()
    assert query()['part']=='4'
    assert abs(ev('film.duration')-119.08)<.05
    assert ev('film.paused')
    for j,correct in enumerate([1,0,1,2,0,1,2,0,2,1,0,2,1]):
        tap('[data-row="'+str(j)+'"]')
        seek_ready()
        assert query()['film']=='projection' and int(query()['part'])==j+1
        assert see('#try').get_attribute('href').startswith(base+'?')
        setting('#seek','520')
        seek_ready()
        tap('[data-choice="'+str((correct+1)%3)+'"]')
        assert see('#feedback.no').is_visible()
        tap('[data-choice="'+str(correct)+'"]')
        assert see('#feedback.yes').is_visible()
        if j in [0,5,8,10,12]:
            shot(f'42_导读{j+1:02d}')
    for width,height in [(1280,720),(768,1024),(390,844),(320,568)]:
        size(width,height)
        if width<880:
            see('#chooser').select_option('5')
        else:
            tap('[data-row="5"]')
        setting('#seek','625')
        seek_ready()
        ev("window.scrollTo(0,0)")
        shot('43_练习连播'+str(width))
        assert ev("""()=>['html','.question','#feedback','#try','.player'].every(s=>{
            const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+2})""")
        if width>=375:
            assert see('#try').evaluate('a=>a.getBoundingClientRect().bottom<=innerHeight+4')
    size(1440,900)
    setting('#seek','890')
    tap('#play')
    p.wait_for_function("document.querySelector('#play').title==='重播本段'")
    with p.expect_popup() as popup:
        tap('#try')
    tab=popup.value
    tab.locator('#read-desk [data-tool-drag=front]').wait_for()
    tab.close()
    tap('#other-film')
    seek_ready()
    assert 'film' not in query() and 'walkthrough.mp4' in ev('film.currentSrc')
    assert abs(ev('film.duration')-150.12)<.05


def run():
    global p
    selected=options.only.split(',') if options.only else []
    with sync_playwright() as w:
        browser=w.chromium.launch(channel=options.channel,headless=True,
            args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
        for test in [basics,compound,construction,editing,catalog,quiz,drilling,chapters,records,bracket,face_compare,cutter_workshop,chapter_gestures,same_case,drawing_details,repeat_step,precise_entry,tour,projection_tour,handout,screens]:
            if selected and test.__name__ not in selected:
                continue
            p=browser.new_page(viewport={'width':1536,'height':936},locale='zh-CN')
            p.set_default_timeout(22000)
            p.on('pageerror',lambda ex:failures.append(ex.stack[:550]))
            p.on('response',lambda r:failures.append(str(r.status)+' '+r.url) if r.status>=400 else None)
            try:
                test()
                assert not failures,failures
                print('PASS',test.__name__,flush=True)
            except Exception:
                p.screenshot(path=out/('failed-'+test.__name__+'.png'))
                print(p.url,failures,flush=True)
                raise
            finally:
                (out/'screens.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),encoding='utf-8')
                p.close()
        browser.close()


if __name__=='__main__':
    run()
