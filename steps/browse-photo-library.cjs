const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
async function browsePhotoLibrary(page, { job }) {
  const pending = captureJson(page, r => { const u = new URL(r.url()); return u.pathname === '/api/cloud/v1/app/backend/report-tools/mobilization-photo'; }, '照片库');
  const [data] = await Promise.all([pending, page.getByRole('button', { name: '照片库', exact: true }).click()]);
  assert.ok(data.photos?.length > 0, '照片库样本没有照片');
  const modal = page.getByRole('dialog');
  await modal.getByText('共 ' + data.photos.length + ' 张照片', { exact: true }).waitFor();
  const photos = modal.locator('img[alt^="Ship image"]');
  assert.equal(await photos.count(), data.photos.length, '照片张数与接口不一致');
  const sizes = await photos.evaluateAll(async images => { await Promise.all(images.map(image => image.decode())); return images.map(image => ({ width: image.naturalWidth, height: image.naturalHeight })); });
  assert.ok(sizes.every(size => size.width > 0 && size.height > 0), '照片未实际加载');
  await page.screenshot({ path: job.outputDir + '/photo-library.png' });
  await modal.getByRole('button', { name: '取消', exact: true }).click();
  await modal.waitFor({ state: 'hidden' });
  await page.getByText(job.uid, { exact: true }).waitFor();
  return { uid: job.uid, photos: data.photos.length, loadedImages: sizes.length, closedWith: '取消' };
}
module.exports = { browsePhotoLibrary };
