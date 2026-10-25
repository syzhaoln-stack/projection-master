async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator('#loadingPanel.is-hidden').waitFor();
  await page.locator('[data-mode-button=inspect]').click();
  await page.locator('#mobilePartStrip [data-instance-id=retaining_screw_01]').click();
  await page.locator('#takeSelectedButton').click();
  const canvas = await page.locator('canvas').boundingBox();
  const x = canvas.x + canvas.width / 2;
  const y = canvas.y + canvas.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 70, { steps: 20 });
  await page.mouse.up();
  const partial = await page.locator('#selectedState').innerText();
  if (!/已取出 \d+%/.test(partial)) throw Error('partial take drag failed: ' + partial);
  await page.locator('#returnSelectedButton').click();
  if (!(await page.locator('#returnSelectedButton').isDisabled())) throw Error('partial return failed');
  await page.screenshot({ path: 'qa/vice-recovered-mobile.png' });
  await page.locator('#undoTakeButton').click();
  const restored = await page.locator('#selectedState').innerText();
  if (restored !== partial) throw Error('undo did not recover partial progress');
  await page.locator('#resetFreeTakeButton').click();
  await page.screenshot({ path: 'qa/vice-all-returned-mobile.png' });
  return { partial, restored, returnVisible: await page.locator('#returnSelectedButton').isVisible() };
}
