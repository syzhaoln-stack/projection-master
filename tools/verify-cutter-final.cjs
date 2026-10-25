async page => {
  const root = 'D:/claude_work/20260721现代机械制图/projection-master-mechanical/qa/';
  await page.reload();
  await page.locator('[data-compound-lesson="example-5-5"]').click();
  await page.locator('[data-compound-stage="1"]').click();
  await page.locator('[data-cutter-axis="angleDeg"]').fill('30');
  await page.locator('[data-boolean-action="toggle-dimensions"]').click();
  if (await page.locator('[data-boolean-action="toggle-dimensions"]').getAttribute('aria-pressed') !== 'true') throw new Error('angle blur swallowed the dimension click');
  await page.waitForFunction(() => document.querySelector('#compound-kernel-status')?.textContent.includes('精确 BRep'), null, { timeout: 60000 });
  await page.screenshot({ path: root + 'angle30-dimension-full.png' });
  await page.locator('[data-compound-image="front"]').screenshot({ path: root + 'angle30-dimension-front.png' });
  await page.locator('[data-compound-stage="4"]').click();
  await page.getByText('参数与爆炸', { exact: true }).click();
  return { angle: await page.locator('[data-compound-image="front"]').getAttribute('data-projection-source') };
}
