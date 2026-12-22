async page => {
  const root = 'D:/claude_work/20260721现代机械制图/projection-master-mechanical/qa/';
  const ready = async () => { await page.waitForFunction(() => document.querySelector('#compound-kernel-status')?.dataset.tone==='passed', null, { timeout: 60000 }); };
  await page.goto(page.url().split('/').slice(0,3).join('/')+'/?mode=compound&model=textbook55&view=free&stage=5');
  await page.getByText('参数与爆炸', { exact: true }).click();
  const length = page.locator('[data-compound-parameter="slotLength"]');
  await length.press('Home');
  for (let i = 0; i < 16; i++) await length.press('ArrowRight');
  await page.getByText('参数与爆炸', { exact: true }).click();
  await ready();
  await page.locator('#compound-boolean-card summary').click();
  await page.locator('[data-compound-cutter="cut-slot"]').click();
  await page.locator('[data-boolean-action="toggle-dimensions"]').scrollIntoViewIfNeeded();
  if ((await page.locator('[data-boolean-action="toggle-dimensions"]').getAttribute('aria-pressed')) !== 'true') await page.locator('[data-boolean-action="toggle-dimensions"]').click();
  await page.screenshot({ path: root + 'b3-dimensions-centered.png' });
  await page.locator('[data-compound-image="front"]').screenshot({ path: root + 'b3-dimensions-centered-front.png' });
  const centered = await page.locator('[data-dimension-readout]').innerText();
  const x = page.locator('[data-cutter-id="cut-slot"][data-cutter-axis="x"]');
  for (let i = 0; i < 25; i++) await x.press('ArrowRight');
  await ready();
  await page.screenshot({ path: root + 'b3-dimensions-shifted.png' });
  await page.locator('[data-compound-image="front"]').screenshot({ path: root + 'b3-dimensions-shifted-front.png' });
  return { centered, shifted: await page.locator('[data-dimension-readout]').innerText(), status: await page.locator('#compound-kernel-status').innerText() };
}
