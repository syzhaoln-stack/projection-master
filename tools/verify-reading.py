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
                assert not see('.rd-hidden').is_visible()
                rd('hide')
                assert see('.rd-hidden').is_visible()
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


def run():
    global p
    selected=options.only.split(',') if options.only else []
    with sync_playwright() as w:
        browser=w.chromium.launch(channel=options.channel,headless=True,
            args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
        for test in [basics,compound,construction,editing,catalog,quiz,drilling,chapters,records,bracket,tour,screens]:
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
