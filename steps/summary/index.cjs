const assert = require('node:assert/strict');
const { authorize, prefix, published } = require('../../lib/report.cjs');
const { captureJson } = require('../../lib/api.cjs');
const { group, overview, assertRatio } = require('../../assertions/overview.cjs');

async function editOverview(page, target, options) {
  const { value, previous } = options;
  const { part, category } = overview(options);
  assert.ok(Number.isInteger(value) && value > 0 && value <= 100 && value !== previous, '需要不同的有效百分比');
  await authorize(page, target);
  const source = await assertRatio(page, target, { ...options, kind: 'inspection', expected: previous });
  assert.ok(!published(source), '请先准备未发布报告');
  const panel = group(page, options);
  await page.getByText('编辑', { exact: true }).last().click();
  if (previous === null) {
    await panel.getByLabel('为' + part + '新增记录').click();
    await panel.getByPlaceholder('请输入比例').locator('xpath=ancestor::*[contains(@class,"gridRow")][1]')
      .getByRole('combobox').click();
    await page.locator('.arco-select-option:visible').filter({ hasText: new RegExp('^' + category + '$', 'i') }).click();
  }
  const input = panel.locator('[class*="gridRow"]').filter({ hasText: category }).getByPlaceholder('请输入比例');
  await input.fill(String(value));
  await input.press('Tab');
  assert.equal(await input.inputValue(), String(value), '比例输入被拒绝');
}

async function saveOverview(page, target, options) {
  await authorize(page, target);
  const { category } = overview(options);
  const input = group(page, options).locator('[class*="gridRow"]').filter({ hasText: category }).getByPlaceholder('请输入比例');
  assert.equal(await input.inputValue(), String(options.value), '待保存值不符');
  const button = page.getByText('确认', { exact: true }).last();
  await button.click();
  await group(page, options).getByPlaceholder('请输入比例').first().waitFor({ state: 'hidden' });
  const saved = await assertRatio(page, target, { ...options, kind: 'inspection', expected: options.value });
  assert.ok(!published(saved), '保存后不应发布');
  return saved;
}

// 三线结构化报告。同步后的业务值由调用方用独立预期核对。
async function syncSummary(page, target, { kind, parts, restore = false }) {
  assert.equal(target.lines, 3, '只适用于三线');
  await authorize(page, target, kind);
  const header = page.getByRole('heading', { name: /^检测结论/ }).locator('../..');
  const action = restore ? 'restore' : 'sync';
  if (!restore) {
    assert.ok(Array.isArray(parts) && parts.length && parts.every(id => ['2', '3'].includes(id)), '必须指定左右舷');
  }
  await header.getByRole('button', { name: restore ? /^恢复整表自动刷新$/ : /^按部位同步/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText(restore ? /以后照片变化时自动更新/ : /同步后仍为人工模式/).waitFor();
  if (!restore) {
    const boxes = dialog.locator('label').filter({ has: page.locator('input[type=checkbox]') });
    const selected = [];
    for (const box of await boxes.all()) {
      const name = (await box.locator('strong').innerText()).trim();
      const id = { '左舷': '2', 'Port Side': '2', '右舷': '3', 'Starboard Side': '3' }[name];
      const input = box.locator('input');
      const want = parts.includes(id);
      if (await input.isChecked() !== want) await box.locator('strong').click();
      assert.equal(await input.isChecked(), want);
      if (want) selected.push(id);
    }
    assert.deepEqual(selected.sort(), [...parts].sort(), '选择的部位不符');
  }
  await authorize(page, target, kind);
  const [data] = await Promise.all([
    captureJson(page, r => {
      const url = new URL(r.url());
      return url.origin === new URL(target.origin).origin && url.pathname === prefix + kind + '-report/summary-sync' &&
        r.request().method() === 'POST' && r.request().postDataJSON()?.action === action;
    }, '三线概览同步'),
    dialog.getByRole('button', { name: restore ? '恢复整表自动刷新' : '仅同步这一次' }).click(),
  ]);
  await dialog.waitFor({ state: 'hidden' });
  return data;
}
module.exports = { editOverview, saveOverview, syncSummary };
