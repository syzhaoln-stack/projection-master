const SLOT_KEY = 'parameter:slotLength';
export const MECHANICAL_DEMO_PROMPT = '当前是例5-5最终切除体。把B3刀具长度从5格（50 mm）改为3格（30 mm），槽宽、槽高、刀具位置以及P、Q切除保持不变。先说明三个视图可能怎样变化，再给出待核对的参数方案。';

export function createMechanicalWorkflow({ getMode, enterCompound, controller, workbench, onResize }) {
  const root = document.getElementById('mechanical-workflow');
  const toggle = document.getElementById('workflow-toggle');
  root.innerHTML = `
    <div class="workflow-heading"><strong>例 5-5 · 从读图到验证</strong><span>B3刀具长度 50 → 30 mm</span><button type="button" data-flow="close" aria-label="收起演示工作流">收起 ×</button></div>
    <ol class="workflow-steps" aria-label="演示顺序">
      <li data-flow-step="0"><b>1</b><span>读图与预测<small>先看原始槽口</small></span></li>
      <li data-flow-step="1"><b>2</b><span>明确修改<small>B3刀具长度变化，其余保持</small></span></li>
      <li data-flow-step="2"><b>3</b><span>应用并核对<small>实体与三视图同步检查</small></span></li>
      <li data-flow-step="3"><b>4</b><span>撤销复核<small>恢复后再对照</small></span></li>
    </ol>
    <div class="workflow-actions">
      <button type="button" data-flow="prepare">载入例题起点</button>
      <button type="button" data-flow="preview" disabled>预览 30 mm 方案</button>
      <button type="button" data-flow="apply" disabled>应用并核对</button>
      <button type="button" data-flow="undo" disabled>撤销并复核</button>
      <button type="button" data-flow="ai" disabled>用 AI 讨论这次修改 ↗</button>
    </div>
    <div class="workflow-evidence"><p data-flow="status" role="status" aria-live="polite">载入例题后，先预测：切除范围缩短，哪些轮廓线会变化？</p><span data-flow="values"></span></div>
    <p class="workflow-note">此处按预设参数演示，AI问答需另行发送。50 mm为切除用刀具长度；本例1格 = 10 mm。</p>`;
  const el = key => root.querySelector(`[data-flow="${key}"]`);
  let busy = false, baseline = null, plan = null, undo = null, expectedTarget = null, phase = 0;
  let lastMessage = el('status').textContent, lastError = false;
  const renderStatus = (message, error = false) => {
    el('status').textContent = message;
    el('status').dataset.tone = error ? 'error' : 'info';
  };
  const notify = (message, error = false) => {
    lastMessage = message; lastError = error; renderStatus(message, error);
  };
  function evidenceReady(result = controller.getVerification()) {
    const images = [...document.querySelectorAll('[data-compound-image]')];
    return result.ready && result.facts?.visualInstalled && images.length === 3 && images.every(img =>
      img.dataset.projectionSource === 'exact-brep' && img.complete && img.naturalWidth > 0);
  }
  function show(open) {
    root.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    requestAnimationFrame(onResize);
  }
  toggle.addEventListener('click', () => show(root.hidden));
  el('close').addEventListener('click', () => show(false));
  function context() {
    const c = workbench.getContext();
    return getMode() === 'compound' && c?.lesson?.id === 'example-5-5' && c.stage.index === 4 ? c : null;
  }
  function sync() {
    const c = context();
    const current = c && c.targetId === expectedTarget;
    const verified = current && evidenceReady();
    const slot = c?.parameters.find(p => p.key === SLOT_KEY)?.value;
    el('values').textContent = Number.isFinite(slot) ? `当前B3刀具长度 ${slot * 10} mm（${slot}格）` : '';
    el('prepare').disabled = busy;
    el('preview').disabled = busy || !baseline || !verified || !!undo;
    el('apply').disabled = busy || !plan || !verified || plan.targetId !== c?.targetId;
    el('undo').disabled = busy || !undo || !current;
    el('ai').disabled = busy || !baseline || !verified || !!undo;
    root.querySelectorAll('[data-flow-step]').forEach((item, i) => {
      item.dataset.state = i === phase ? 'current' : i < phase ? 'done' : 'pending';
      if (i === phase) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    });
    if (expectedTarget && !current && !busy) {
      renderStatus('当前模型、步骤或参数已变化。请载入例题起点，重新开始这条演示。');
    } else if (expectedTarget && current && !verified && !busy && !lastError) {
      renderStatus('当前为独立观察或交互预览。请恢复完整实体与精确三视图，再进行核对。');
    } else renderStatus(lastMessage, lastError);
  }
  async function waitForEvidence(targetId) {
    const until = Date.now() + 45000;
    while (Date.now() < until) {
      if (context()?.targetId !== targetId) throw new Error('模型或参数已变化，请重新载入例题起点。');
      const result = controller.getVerification();
      if (result.status === 'failed' || result.status === 'error') throw new Error(result.error || '精确实体核验未通过，请重新载入例题。');
      if (evidenceReady(result)) return result;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    throw new Error('精确实体与投影尚未就绪，请稍后重新载入例题起点。');
  }
  const values = c => Object.fromEntries(c.parameters.map(p => [p.key, p.value]));
  function keptParameters(c) {
    return Object.entries(baseline).every(([key, value]) => key === SLOT_KEY || values(c)[key] === value);
  }
  async function run(action) {
    if (busy) return;
    busy = true; sync();
    try { await action(); } catch (error) { notify(error.message, true); }
    finally { busy = false; sync(); }
  }
  el('prepare').addEventListener('click', () => run(async () => {
    baseline = plan = undo = expectedTarget = null; phase = 0;
    await enterCompound();
    controller.selectLesson('example-5-5');
    controller.reset();
    controller.selectStage(4);
    const c = context();
    expectedTarget = c.targetId;
    notify('正在生成默认实体与三视图…');
    await waitForEvidence(expectedTarget);
    baseline = values(context());
    notify('起点已就绪：B3刀具长度50 mm，跨出实体两端切成贯穿槽。先预测缩短后的图线变化。');
  }));
  el('preview').addEventListener('click', () => {
    const c = context();
    if (!c || c.targetId !== expectedTarget || !keptParameters(c)) return;
    plan = { targetId: c.targetId, summary: '仅把B3刀具长度从5格改为3格，其余参数保持。', changes: [{ key: SLOT_KEY, value: 3 }] };
    phase = 1;
    notify('待应用：B3刀具长度50 → 30 mm；槽宽、槽高、刀具位置及P、Q切除保持。模型此时尚未修改。');
    sync();
  });
  el('apply').addEventListener('click', () => run(async () => {
    undo = workbench.applyPlan(plan); plan = null;
    expectedTarget = context().targetId;
    notify('参数已提交，正在核对当前精确实体与三视图…');
    const result = await waitForEvidence(expectedTarget);
    if (!keptParameters(context()) || values(context())[SLOT_KEY] !== 3) throw new Error('参数对照未通过，请撤销后重新检查。');
    phase = 2;
    notify(`已核对：B3刀具长度30 mm，其余参数未变；${result.facts.solidCount}个有效实体与三张精确投影已更新。旋转模型，检查局部槽的端壁。`);
  }));
  el('undo').addEventListener('click', () => run(async () => {
    undo.restore(); undo = null; plan = null;
    expectedTarget = context().targetId;
    notify('正在恢复50 mm并重新核对投影…');
    await waitForEvidence(expectedTarget);
    if (JSON.stringify(values(context())) !== JSON.stringify(baseline)) throw new Error('恢复后的参数与起点不一致，请重新载入例题。');
    phase = 3;
    notify('复核完成：B3刀具长度恢复50 mm，全部参数回到起点，实体与三视图已重新生成。');
  }));
  el('ai').addEventListener('click', () => {
    const opener = document.getElementById('ai-edit-launcher');
    opener?.click();
    const input = document.getElementById('ai-edit-instruction');
    if (input) { input.value = MECHANICAL_DEMO_PROMPT; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); }
  });
  const timer = setInterval(() => { if (!root.hidden) sync(); }, 500);
  sync();
  if (new URLSearchParams(location.search).get('workflow') === 'mechanical') show(true);
  return { destroy() { clearInterval(timer); } };
}
