const assert = require('node:assert/strict');
const { authorize, readReport } = require('../../lib/report.cjs');
const { sourceAt, photoId } = require('../../assertions/photos.cjs');

async function changePhoto(page, target, { board, oldId, newId, emptySlot }) {
  await authorize(page, target);
  const three = target.lines === 3;
  const side = String(board);
  assert.ok(['2', '3'].includes(side), '仅支持左右舷');
  const before = await readReport(page, target);
  const photos = sourceAt(before, three, side);
  const expected = photos.map(photoId);
  assert.ok(oldId != null || newId != null, '缺少目标照片');
  let actions;
  if (oldId != null) {
    assert.ok(Number.isSafeInteger(oldId) && oldId > 0 && expected.filter(id => id === oldId).length === 1);
    const original = photos.find(x => photoId(x) === oldId);
    const name = new URL(original.image_url, page.url()).pathname.split('/').pop();
    assert.ok(name, '缺少目标图片名');
    const image = page.locator('[class*="lineImageWrapper"] img[src*=' + JSON.stringify(name) + ']:visible');
    await image.waitFor();
    assert.equal(new URL(await image.getAttribute('src'), page.url()).pathname.split('/').pop(), name);
    const wrapper = image.locator('..');
    await wrapper.hover();
    actions = wrapper.locator('[class*="replaceOverlay"] [class*="buttonGroup"] > span');
    assert.ok(await actions.count() >= (newId == null ? 3 : 2), '照片未开放操作');
    expected.splice(expected.indexOf(oldId), 1);
  } else {
    assert.ok(emptySlot && emptySlot.page() === page, '请指定目标部位的唯一空槽');
    assert.ok(await emptySlot.evaluate(el => el.className.includes('lineImageEmpty')));
    actions = emptySlot.locator('[class*="buttonGroup"] > span');
  }
  if (newId != null) {
    assert.ok(Number.isSafeInteger(newId) && newId > 0 && !photos.some(x => photoId(x) === newId), '候选照片无效或已选');
    await actions.first().click();
    const dialog = page.locator('.arco-modal:visible').filter({ hasText: '当前照片库' });
    const card = dialog.locator('[data-download-photo-id="' + newId + '"]:visible');
    await card.waitFor();
    assert.equal(await card.locator('[class*="usedOverlay"]').count(), 0, '候选照片已使用');
    await card.click({ position: { x: 45, y: 58 } });
    await authorize(page, target);
    await dialog.getByRole('button', { name: /^确\s*定$/ }).click();
    await dialog.waitFor({ state: 'hidden' });
    expected.push(newId);
  } else {
    assert.ok(expected.length > 0, '不移除组内最后一张照片');
    await actions.nth(-2).click();
    const dialog = page.locator('.arco-popconfirm:visible').filter({ hasText: '确认删除照片' });
    await dialog.waitFor();
    await authorize(page, target);
    await dialog.locator('button').last().click();
    await dialog.waitFor({ state: 'hidden' });
  }
  const current = await readReport(page, target);
  assert.deepEqual(sourceAt(current, three, side).map(photoId).sort(), expected.sort(), '报告选片变化不符');
  return current;
}

module.exports = { ...require('../browse-photo-library.cjs'), changePhoto };
