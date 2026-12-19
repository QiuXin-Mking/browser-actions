const assert = require('node:assert/strict');
const { authorize, readReport, requestReport, published, prefix, reportPath } = require('../../lib/report.cjs');
const { captureJson } = require('../../lib/api.cjs');

function approved(report, lines, board) {
  const part = String(board);
  assert.ok(['2', '3'].includes(part), '仅支持左右舷');
  const audit = lines === 3 ? report.boards[part].region_group_audits?.front
    : report.config[part].five_line[0].audit;
  const passed = audit?.is_audit_passed;
  return (passed?.value ?? passed) === true;
}

async function auditReport(page, target, { board }, note = () => {}) {
  await authorize(page, target);
  const before = await readReport(page, target);
  assert.ok(!published(before) && !approved(before, target.lines, board), '不是待审核状态');
  await page.getByText(String(board) === '2' ? '左侧板' : '右侧板', { exact: true }).first().click();
  await page.locator('button:visible').filter({ hasText: '审核通过' }).last().click();
  const dialog = page.locator('.arco-popconfirm:visible');
  await dialog.waitFor();
  const choice = dialog.locator('label.arco-checkbox:not(.arco-checkbox-disabled)');
  if (await choice.count()) {
    assert.equal(await choice.count(), 1, '存在多个可审核区域');
    if (!await choice.locator('input').isChecked()) await choice.click();
  }
  await note('AM · 二次确认审核');
  await authorize(page, target);
  await dialog.locator('button').last().click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '发布完整报告', exact: true }).waitFor();
  const after = await readReport(page, target);
  assert.ok(approved(after, target.lines, board) && !published(after), '审核结果不符');
  return after;
}

async function publishReport(page, target, note = () => {}) {
  await authorize(page, target);
  assert.ok(!published(await readReport(page, target)), '报告已经发布');
  const button = page.getByRole('button', { name: '发布完整报告', exact: true });
  await button.click();
  const confirm = page.locator('.arco-popconfirm:visible button').last();
  await confirm.waitFor();
  await note('AM · 二次确认发布完整报告');
  await authorize(page, target);
  await Promise.all([
    captureJson(page, r => {
      const url = new URL(r.url());
      return r.request().method() === 'PUT' && url.origin === new URL(target.origin).origin &&
        url.pathname === reportPath('inspection', target.lines);
    }, '发布完整报告'),
    confirm.click(),
  ]);
  const after = await readReport(page, target);
  assert.ok(published(after), '发布状态未更新');
  return after;
}

// 仅用于录制前的隔离样本准备，不代表完成页面驳回。
async function rejectForSetup(page, target, { board }) {
  await authorize(page, target);
  const source = await readReport(page, target);
  const { lines, id } = target;
  assert.ok(published(source) && approved(source, lines, board), '仅允许驳回已发布、已审核的样本');
  if (lines === 3) {
    assert.ok(source.revision != null, '缺少版本');
    await requestReport(page, target, 'inspection', reportPath('inspection', lines), {
      method: 'PUT', data: { action: 'reject', board_id: String(board), region: 'front',
        mobi_id: id, mode: 'diver_three_line', expected_revision: source.revision },
    });
  } else {
    await requestReport(page, target, 'inspection', prefix + 'inspection-report-rejections/' + id, {
      method: 'POST', data: { audit_items: [{ vessel_part_id: String(board), line: 0 }] },
    });
  }
  const after = await readReport(page, target);
  assert.ok(!published(after) && !approved(after, lines, board), '驳回结果不符');
  return after;
}
module.exports = { auditReport, publishReport, rejectForSetup };
