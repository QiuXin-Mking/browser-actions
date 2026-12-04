const assert = require('node:assert/strict');
const { captureJson } = require('../lib/api.cjs');
const { verifyJobTable } = require('../lib/job-table.cjs');
async function changeJobPage(page, { number }) {
  const pending = captureJson(page, r => { const u = new URL(r.url()); return u.pathname === '/api/cloud/v1/app/backend/mobilization' && u.searchParams.get('current') === String(number); }, '作业分页');
  const control = page.getByLabel('page ' + number, { exact: true });
  const [data] = await Promise.all([pending, control.click()]);
  await verifyJobTable(page, data);
  assert.equal(await control.getAttribute('aria-current'), 'true', '分页选中状态错误');
  return data;
}
module.exports = { changeJobPage };
