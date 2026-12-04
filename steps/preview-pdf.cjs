const assert = require('node:assert/strict');
async function previewPdf(page, { job }) {
  await page.getByRole('button', { name: '预览PDF', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByText('预览PDF', { exact: true }).waitFor();
  const element = await modal.locator('iframe').elementHandle();
  const frame = await element.contentFrame();
  assert.ok(frame, 'PDF 预览 iframe 不存在');
  await frame.waitForURL(url => url.pathname.includes('/report/v1/preview'));
  assert.equal(new URL(frame.url()).searchParams.get('mobi_id'), String(job.id), '预览绑定了其他作业');
  await frame.getByText(job.vesselName, { exact: true }).first().waitFor({ timeout: 45000 });
  const body = await frame.locator('body').innerText();
  assert.match(body, /FOULING\s+OVERVIEW/i, 'PDF 缺少海生物概览');
  assert.match(body, /PAINT\s+OVERVIEW/i, 'PDF 缺少油漆概览');
  const images = await frame.locator('img').evaluateAll(async elements => { await Promise.all(elements.map(image => image.decode())); return elements.map(image => ({ width: image.naturalWidth, height: image.naturalHeight })); });
  assert.ok(images.length > 0 && images.every(image => image.width > 0), '预览存在未加载的图片');
  await frame.evaluate(async () => { await document.fonts.ready; });
  const grid = frame.getByTitle('网格视图', { exact: true });
  await grid.click();
  assert.ok((await grid.getAttribute('class')).includes('bg-blue-500'), '网格视图未选中');
  const list = frame.getByTitle('单列视图', { exact: true });
  await list.click();
  assert.ok((await list.getAttribute('class')).includes('bg-blue-500'), '单列视图未选中');
  await page.screenshot({ path: job.outputDir + '/pdf-preview.png' });
  return { uid: job.uid, vesselName: job.vesselName, mode: 'real-template-preview-iframe', loadedImages: images.length, views: ['grid', 'list'], previewPath: new URL(frame.url()).pathname };
}
module.exports = { previewPdf };
