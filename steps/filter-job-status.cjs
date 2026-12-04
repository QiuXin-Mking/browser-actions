const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
const { verifyJobTable } = require('../lib/job-table.cjs');
async function filterJobStatus(page, { label = '检测中', status = 5 } = {}) {
  const pending = captureJson(page, r => new URL(r.url()).pathname === '/api/cloud/v1/app/backend/mobilization', '作业状态筛选');
  const [data] = await Promise.all([pending, page.getByRole('button', { name: label, exact: true }).click()]);
  await verifyJobTable(page, data);
  assert.ok(data.list.length > 0, '状态样本为空，无法验证筛选结果');
  assert.ok(data.list.every(row => row.status === status), '接口返回了其他状态的作业');
  for (const row of data.list) {
    const rendered = page.getByRole('row').filter({ has: page.getByRole('cell', { name: row.uid, exact: true }) });
    await rendered.getByRole('cell', { name: label, exact: true }).waitFor();
  }
  return data;
}
module.exports = { filterJobStatus };
