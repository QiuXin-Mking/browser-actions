const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');

async function openInspectionReport(page, { job }) {
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: job.uid, exact: true }) });
  const pending = captureJson(page, response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' &&
      url.pathname === '/api/cloud/v1/app/backend/inspection-report' &&
      url.searchParams.get('mobi_id') === String(job.id);
  }, '读取检测报告');
  // 点击船名单元格，避免触发 UID 旁的复制图标。
  const [report] = await Promise.all([pending, row.getByRole('cell').nth(1).click()]);
  await page.waitForURL(url => url.pathname === '/operations/ops-settings' && url.searchParams.get('uid') === job.uid);
  assert.ok(Array.isArray(report?.reports) && report.reports.length > 0, '检测报告数据为空');
  const node = page.getByRole('button', { name: '检测报告', exact: true });
  await node.click();
  await page.getByText(job.uid, { exact: true }).waitFor({ state: 'visible' });
  await page.getByText('Fouling overview', { exact: true }).waitFor({ state: 'visible' });
  await page.getByText('Paint overview', { exact: true }).waitFor({ state: 'visible' });
  assert.ok((await node.getAttribute('class')).includes('radioBtnActive'), '检测报告节点未选中');
  console.log('检测报告已打开：' + job.uid);
  return { uid: job.uid, reportCount: report.reports.length, node: '检测报告', url: page.url() };
}
module.exports = { openInspectionReport };
